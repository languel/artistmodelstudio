import { available, reference, selector } from './input.js';
import { findBoard } from '../../process/boards.js';
import { fromTake } from './program.js';

const rounded = x => Math.round(x * 1000) / 1000;
const skip = '[data-learn],.wb-guide-card,.wb-chat,.wb-dialog,.wb-palette-overlay,[data-agent-private],[data-panel="settings"],.cm-editor,.wb-tl,[id^="ams-ui-"]';
const safeTools = new Set(['ams_add','ams_select','ams_toolbar','ams_panel','ams_transform','ams_update','ams_path','ams_grid','ams_snap','ams_active_brush','ams_view','ams_shape','ams_modular','ams_patch','ams_body','ams_physics','ams_layout','ams_board','ams_keys']);
const mods = e => ({ shift: e.shiftKey, alt: e.altKey, meta: e.metaKey, ctrl: e.ctrlKey });

/** Capture intent on the same clock as the actual draw clips. This is opt-in and never logs arbitrary typing. */
export class Demonstration {
  constructor(app) {
    this.app = app;
    this.frames = new Map();
    window.addEventListener('pointerdown', e => this.down(e), true);
    window.addEventListener('pointermove', e => this.move(e), true);
    window.addEventListener('pointerup', e => {
      const d = this.drag;
      if (!d || d.pointer !== e.pointerId) return;
      this.move(e);
      // Trusted input can drain microtasks between capture and the canvas's window listener.
      // Read the finished edit after dispatch, including pointerup handlers registered during the drag.
      const finish = () => { if (this.drag === d) this.up(d); };
      window.addEventListener('pointerup', finish, { once:true });
      setTimeout(finish, 0);
    }, true);
    window.addEventListener('pointercancel', () => { this.drag = null; }, true);
    window.addEventListener('dragstart',e=>{
      const el=e.target.closest('[draggable="true"]');
      if(!this.active || !el || el.closest(skip) || !available(el))return;
      this.drag=null;
      this.dnd={ref:reference(el),mods:mods(e),index:this.take.clips.length,t:this.app.recorder.now()};
    },true);
    window.addEventListener('dragend',()=>{this.dnd=null;},true);
    window.addEventListener('drop',e=>{
      const start=this.dnd, target=e.target.closest(selector);
      this.dnd=null;
      if(!this.active || !start || !target || !available(target) || target.closest(skip))return;
      const r=target.getBoundingClientRect();
      const to=reference(target);
      const x=rounded((e.clientX-r.left)/r.width),y=rounded((e.clientY-r.top)/r.height);
      const op={kind:'control',ref:start.ref,to,action:'drop',x,y,...start.mods};
      setTimeout(()=>{
        if(!this.active || !e.defaultPrevented)return;
        this.link(start.index,this.record(op,'Move '+(start.ref.label||start.ref.guide),undefined,undefined,start.t));
      },0);
    },true);
    window.addEventListener('change', e => {
      const el = e.target;
      if (!this.active || el.closest(skip) || !el.matches('select,input[type=range],input[type=number],input[type=color]') || !available(el)) return;
      const ref = reference(el);
      if (ref.guide || ref.label) this.record({ kind: 'control', ref, action: 'set', value: el.value }, 'Set ' + (ref.label || ref.guide) + ' to ' + el.value);
    }, true);
    window.addEventListener('wheel', e => {
      if (!this.active || e.target !== app.canvas.canvas) return;
      clearTimeout(this.wheel);
      this.wheel = setTimeout(() => this.camera(), 180);
    }, { capture: true, passive: true });
    app.on('tool', () => {
      if (!this.active || this.tool === app.tool) return;
      this.tool = app.tool;
      this.record({ kind: 'tool', id: app.tool }, 'Choose ' + app.tool, { kind: 'tool', value: app.tool }, 'tool:' + app.tool);
    });
    app.on('command', id => {
      if (!this.active || !/^(view\.(fit|zoom|frame)|edit\.(group|ungroup|duplicate|selectAll|delete|undo|redo)|panel\.)/.test(id)) return;
      const index = this.take.clips.length;
      const c = this.record({ kind: 'command', id }, 'Run ' + id, { kind: 'command', value: id });
      queueMicrotask(() => this.link(index, c));
    });
    app.on('tool-result', (name, args, result, from) => {
      if (!this.active || result?.error || result?.ok === false || from?.take !== this.take) return;
      if(name==='ams_sketch' && args.action==='set' && !args.save) {
        this.control(result.id,args.name,args.value,from.index,false);
        return;
      }
      if(!safeTools.has(name) || ['get','list','inspect','state'].includes(args.action))return;
      const c = this.record({ kind: 'call', name, args }, name.slice(4).replaceAll('_',' '));
      if (c) {
        c.operation.addedBoards=this.app.store.doc.boards.filter(b=>!from.boards.includes(b.id)).map(b=>b.id);
        this.link(from.index, c);
      }
    });
  }
  get active() { return Boolean(this.take && this.app.recorder.take === this.take); }
  forward() { for (const f of this.app.frames.frames.values()) this.app.frames.sendForward(f); }
  start(title) {
    if (this.app.recorder.recording || this.app.recorder.overdubbing) throw Error('Finish the current recording first.');
    if (this.app.player.take) throw Error('Close the playing take before starting a demonstration.');
    this.tool = this.app.tool;
    this.take = this.app.recorder.start({ title: title || 'My demonstration', source: 'lesson' });
    this.forward();
  }
  snapshot() { return {take:structuredClone(this.take), elapsed:this.app.recorder.now()}; }
  restore(snapshot) {
    this.start(snapshot.take.title);
    Object.assign(this.take,structuredClone(snapshot.take));
    this.app.recorder.t0=performance.now()-snapshot.elapsed;
  }
  async stop({ save = true } = {}) {
    if (!this.active) throw Error('There is no demonstration in progress.');
    if (this.wheel) this.camera();
    this.drag = this.dnd = null;
    this.frames.clear();
    this.take = null;
    this.forward();
    const take = await this.app.recorder.stop({ save });
    if (!take) throw Error('No steps recorded. Try drawing a mark.');
    return { take, program: fromTake(take) };
  }
  record(operation, label, check, target, t) {
    if (!this.active) return;
    return this.app.recorder.push({ track: 'action', start: t ?? this.app.recorder.now(), dur: operation.ms || 400,
      name: 'demonstration', label, operation: structuredClone(operation), check, target });
  }
  camera() {
    clearTimeout(this.wheel); this.wheel = null;
    const c = this.app.canvas;
    this.record({ kind: 'view', x: (c.w / 2 - c.cam.x) / c.cam.z, y: (c.h / 2 - c.cam.y) / c.cam.z, z: c.cam.z }, 'Frame the drawing');
  }
  link(index, action) {
    if (!action || !this.active) return;
    const edits = this.take.clips.slice(index).filter(c => c.track === 'draw' && !c.performed);
    for (const c of edits) c.performed = action.id;
    action.operation.addedIds = edits.flatMap(c => (c.diff.add || []).map(e => e.id));
  }
  down(e) {
    if (!this.active || e.target.closest(skip)) return;
    const app = this.app, cv = app.canvas;
    const canvas = e.target === cv.canvas;
    const el = canvas ? e.target : e.target.closest(selector);
    if (!el || !canvas && (!available(el) || el.matches('input,textarea,select,[contenteditable]'))) return;
    const b = findBoard(app.store.doc, app.activeBoard || 'main');
    const rect = el.getBoundingClientRect();
    const ref = !canvas && reference(el);
    if (!canvas && !ref.guide && !ref.label) return;
    this.drag = { canvas, pointer: e.pointerId, x: e.clientX, y: e.clientY, mods: mods(e), ref, button: e.button, rect,
      tool: app.tool, type: e.pointerType, board: b?.id, bx: b?.x || 0, by: b?.y || 0, cam: { ...cv.cam },
      selected: app.store.doc.elements.flatMap((m,i) => cv.selected.has(m.id) ? [i] : []),
      points: [], index: this.take.clips.length, t: app.recorder.now(), start: performance.now() };
    this.move(e);
  }
  move(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointer || d.points.length >= 2048) return;
    const x = e.clientX - d.rect.left, y = e.clientY - d.rect.top;
    const p = d.canvas ? [(x - d.cam.x) / d.cam.z - d.bx, (y - d.cam.y) / d.cam.z - d.by] : [x / d.rect.width, y / d.rect.height];
    if (!p.every(Number.isFinite)) return;
    if (d.type === 'pen') p.push(Math.round(performance.now() - d.start), e.pressure);
    d.points.push(p.map(rounded));
  }
  up(d) {
    this.drag = null;
    if (!this.active || !d.points.length) return;
    const { tool, points, board, ref, button } = d;
    const ms = Math.min(60000, Math.round(performance.now() - d.start));
    const edits = this.take.clips.slice(d.index).filter(c => c.track === 'draw');
    if (!d.canvas) {
      if (ref.guide?.startsWith('tab:')) {
        const id = ref.guide.slice(4);
        this.record({ kind: 'panel', id }, 'Open ' + (this.app.docks.panels.get(id)?.title || id), { kind: 'panel', value: id }, ref.guide, d.t);
      } else if (!ref.guide?.startsWith('tool:') && !edits.length && !this.take.clips.slice(d.index).some(c => c.operation)) {
        const action = button === 2 ? 'context' : points.length > 3 ? 'drag' : 'click';
        this.record({ kind: 'control', ref, action, ...(action === 'drag' ? { points, ms } : {}), ...d.mods }, action + ' ' + (ref.label || ref.guide), undefined, ref.guide, d.t);
      }
      return;
    }
    if (tool === 'hand' || button === 1) return this.camera();
    const adds = edits.flatMap(c => c.diff.add || []);
    const role = adds[0]?.role;
    const op = { kind: 'gesture', tool, points, board, ms, button, pointerType: d.type, selected: d.selected, ...d.mods };
    if (adds.length === 1 && ['line','plane','point'].includes(role)) {
      const { color, fill, realize, path, opacity } = adds[0];
      op.style = { role, color, fill, realize, path, opacity };
    }
    const test = role ? { kind: 'added', value: adds.length, role } : edits.length ? { kind: 'changed' } : undefined;
    this.link(d.index, this.record(op, role ? 'Draw a ' + role : 'Use ' + tool + ' on the canvas', test, 'tool:' + tool, d.t));
  }
  control(id,name,value,index,save=true) {
    const last=this.take.clips.slice(0,index).findLast(c=>c.operation);
    const op=last?.operation;
    const check=Array.isArray(value)?undefined:{kind:'control',board:id,name,value:String(value)};
    if(op?.kind==='set' && op.on===id && op.name===name && op.save===save && this.app.recorder.now()-last.start<850) {
      op.value=structuredClone(value);
      last.check=check;
      this.link(index,last);
    } else {
      const c=this.record({kind:'set',on:id,name,value,save},'Set '+name,check,'board:'+id);
      this.link(index,c);
    }
  }
  frame(id, ev) {
    if (!this.active || !Number.isFinite(ev?.x) || !Number.isFinite(ev?.y)) return;
    const board=findBoard(this.app.store.doc,id);
    if(!board)return;
    const common={kind:'sketch',board:id,shift:ev.shift,alt:ev.alt,ctrl:ev.ctrl,meta:ev.meta};
    if(ev.t==='keydown' && ev.key && (ev.key.length>1 || ev.code==='Space')) {
      this.record({...common,input:'key',key:ev.key,code:ev.code,keyCode:ev.keyCode},'Press '+ev.code+' in '+board.title);
      return;
    }
    if(ev.t==='wheel'){
      this.record({...common,input:'wheel',dx:ev.dx,dy:ev.dy,points:[[ev.x,ev.y]]},'Scroll '+board.title);
      return;
    }
    if(!ev.t?.startsWith('pointer'))return;
    if (ev.t === 'pointerdown') this.frames.set(id, { t: this.app.recorder.now(), points: [],button:ev.button });
    const d = this.frames.get(id);
    if (!d) return;
    if (d.points.length < 2048) d.points.push([rounded(ev.x), rounded(ev.y)]);
    if (ev.t === 'pointerup') {
      this.frames.delete(id);
      const click=d.points.every(([x,y])=>Math.hypot(x-d.points[0][0],y-d.points[0][1])<.005);
      this.record({ ...common, click,button:d.button,points:d.points, ms:Math.min(60000,this.app.recorder.now()-d.t) },
        (click?'Click ':'Drag on ')+board.title, undefined, 'board:' + id, d.t);
    }
  }
}
