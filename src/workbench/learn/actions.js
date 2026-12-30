import { findBoard } from '../../process/boards.js';
import { applyDiff } from '../../process/take.js';
import { normalizeElement } from '../../process/document.js';
import { buildCommands } from '../palette.js';
import { controls, disabled, reference, resolve, gesture, operate, sketchEvent, sketchControl } from './input.js';
import { ACTIONS, CHECKS, actionProblem } from './program.js';

export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
export const tools = ['select','direct','erase','hand','laser','board','point','line','plane','guide','gesture','brush','sculpt','note','play','manipulate','rect','circle'];
export const targets = app => [...new Set(['canvas','menu', ...tools.map(id => 'tool:' + id),
  ...[...app.docks.panels.keys()].map(id => 'panel:' + id), ...app.store.doc.boards.map(b => 'board:' + b.id),
  ...[...document.querySelectorAll('[data-guide]')].map(e => e.dataset.guide)])];

export function coverage(app) {
  const pool = controls(), entries = pool.map(reference);
  const keys = new Map();
  for (const ref of entries) { const key = JSON.stringify(ref); keys.set(key, (keys.get(key) || 0) + 1); }
  const counts = { named: 0, ambiguous: 0, unnamed: 0, disabled: 0 };
  const gaps = [];
  entries.forEach((ref, i) => {
    const reason = disabled(pool[i]) ? 'disabled' : !ref.guide && !ref.label ? 'unnamed' : keys.get(JSON.stringify(ref)) > 1 ? 'ambiguous' : 'named';
    counts[reason]++;
    if (reason !== 'named') gaps.push({ reason, ...ref });
  });
  return { scope: 'Current visible controls. Named means uniquely addressable, not tested.',
    visible: pool.length, ...counts, gaps, commands: buildCommands(app).length, studioTools: window.ams.listTools().length,
    actions: Object.keys(ACTIONS), checks: Object.keys(CHECKS), targets: targets(app),
    manual: ['Browser permission prompts', 'Native file and device pickers', 'Unregistered or ambiguous interactions'] };
}

/** No unconstrained click or tool execution from a downloaded lesson. */
export function needsApproval(a) {
  if (a.kind === 'control' || a.kind === 'change') return true;
  if (a.kind === 'command') return !/^(view\.(fit|frameSelection|frameBoard|zoomIn|zoomOut)|edit\.(group|ungroup|selectAll|duplicate)|tool\.[a-z]+)$/.test(a.id);
  if (a.kind === 'call') return !['ams_add','ams_transform','ams_grid','ams_snap','ams_shape','ams_view','ams_path'].includes(a.name);
  return false;
}

export function cueRect(app, id) {
  if (id === 'canvas' || id === 'view') return app.canvas.canvas.getBoundingClientRect();
  if (id?.startsWith('board:')) {
    const b = findBoard(app.store.doc, id.slice(6));
    if (!b) return null;
    const cv = app.canvas, r = cv.canvas.getBoundingClientRect(), [x,y] = cv.toScreen(b.x,b.y);
    return { left: r.left + x, top: r.top + y, width: b.width * cv.cam.z, height: b.height * cv.cam.z };
  }
  if (id?.startsWith('panel:')) {
    const panel = id.slice(6);
    if (!app.docks.panels.has(panel) && !Object.hasOwn(app.docks.aliases, panel)) return null;
    app.docks.open(panel);
  }
  return app.guide.rect(id);
}

export async function focus(app, target, { click = false, required = true } = {}) {
  const r = typeof target === 'string' ? cueRect(app, target) : target;
  if (!r) { if (required) throw Error('Target not visible: ' + target); return; }
  const g = app.guide;
  if (target === 'canvas' || target === 'view') return;
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  await g.moveTo({ x, y }, { click });
  if (!g.sticky) return;
  const width = Math.max(38, Math.min(r.width + 16, 200)), height = Math.max(34, Math.min(r.height + 14, 100));
  g.spot ||= document.createElement('div');
  g.spot.className = 'learn-spot';
  Object.assign(g.spot.style, { width: width + 'px', height: height + 'px', left: (x - width / 2) + 'px', top: (y - height / 2) + 'px' });
  g.layer.append(g.spot);
}

const mapIds = (v, ids) => Array.isArray(v) ? v.map(x => mapIds(x, ids))
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, item]) => [k, mapIds(item, ids)]))
    : typeof v === 'string' && Object.hasOwn(ids, v) ? ids[v] : v;
export async function perform(app, a, runtime) {
  const problem = actionProblem(a);
  if (problem) throw Error(problem);
  const r = runtime.run, cv = app.canvas, g = app.guide;
  const opts = { guide: g, signal: r.controller.signal, gate: () => runtime.gate(r) };
  await runtime.gate(r);
  if (needsApproval(a) && !r.trusted && !(a.kind==='change' && r.wt.local)) await runtime.authorize(a);
  const before = new Set(app.store.doc.elements.map(e => e.id));
  const boards = new Set(app.store.doc.boards.map(b => b.id));
  if(a.board && Object.hasOwn(r.state.ids,a.board)) a={...a,board:r.state.ids[a.board]};
  const select = indices => app.selectIds(indices.map(i => {
    const mark = app.store.doc.elements[i];
    if (!mark) throw Error('Missing mark ' + (i + 1));
    return mark.id;
  }));
  switch (a.kind) {
    case 'tool':
      if (!tools.includes(a.id)) throw Error('Unknown tool ' + a.id);
      app.setTool(a.id); await focus(app, 'tool:' + a.id, { click: true, required: false }); break;
    case 'panel': await focus(app, 'panel:' + a.id); break;
    case 'goto': {
      const b = findBoard(app.store.doc, a.id);
      if (!b) throw Error('Unknown board ' + a.id);
      app.goToBoard(b.id, { animate: g.active });
      if (g.active) await wait(575);
      break;
    }
    case 'gesture':
      if (a.tool) {
        if (!tools.includes(a.tool)) throw Error('Unknown tool ' + a.tool);
        app.setTool(a.tool);
      }
      if (a.selected) select(a.selected);
      if (a.style && ['line','plane','point','gesture','guide'].includes(a.style.role)) {
        const { role, color, fill, realize, path, opacity } = a.style;
        Object.assign(app.paint, { stroke: color || null, fill: fill || null });
        app.toolDefaults[role] = { realize, path, opacity };
        if (a.tool === 'brush' && realize?.brush) app.setBrush({ id: realize.brush, params: realize.params });
        app.syncInk(); app.renderChrome();
      }
      await gesture(app, a, opts); break;
    case 'sketch': {
      const b = findBoard(app.store.doc, a.board);
      for (let i = 0; b && i < 60 && !app.frames.frames.get(b.id)?.running; i++) { await wait(50); opts.signal.throwIfAborted(); }
      if(a.input) sketchEvent(app.frames.frames.get(b?.id),a);
      else await gesture(app, a, opts);
      break;
    }
    case 'set': {
      const b = findBoard(app.store.doc, mapIds(a.on,r.state.ids));
      for (let i=0;b && i<60 && !app.frames.frames.get(b.id)?.running;i++) { await wait(50); opts.signal.throwIfAborted(); }
      sketchControl(app,{action:'set',board:b?.id,name:a.name,value:a.value,save:a.save!==false});
      break;
    }
    case 'select': select(a.indices); break;
    case 'view': {
      const cam = { z: a.z, x: cv.w / 2 - a.x * a.z, y: cv.h / 2 - a.y * a.z };
      if (g.active) { cv.animateTo(cam, 420); await wait(440); }
      else { cv.cam = cam; cv.invalidate(); }
      break;
    }
    case 'command': {
      const c = buildCommands(app).find(c => c.id === a.id || c.sc === a.id);
      if (!c || /^(Learn|Record|Walkthrough|Script|File|Agent)$/.test(c.category) || a.id.startsWith('scene.')) throw Error('Unavailable lesson command ' + a.id);
      app.emit('command', c.sc || c.id);
      await c.run(); break;
    }
    case 'call': {
      const out = await window.ams.callTool(a.name, mapIds(a.args, r.state.ids), { quiet: true, replay: true });
      if (out?.error || out?.ok === false) throw Error(out.error || a.name + ' failed.');
      break;
    }
    case 'control': {
      const el = resolve(a.ref);
      if (!el || el.closest('[data-learn],.wb-guide-card,.wb-dialog')) throw Error('Control missing or ambiguous. Open its panel and retry.');
      el.scrollIntoView({ block: 'nearest' });
      await focus(app, el.getBoundingClientRect());
      opts.signal.throwIfAborted();
      await operate(app, el, a, opts); break;
    }
    case 'point': await focus(app, a.id); break;
    case 'wait': await runtime.delay(a.ms, r); break;
    case 'change': {
      const diff = mapIds(a.diff, r.state.ids), e = diff.add?.length === 1 && diff.add[0];
      if (e?.points?.length > 1 && g.active) {
        try { await g.trace(e.points, n => { cv.draft = normalizeElement({ ...e, id: 'draft', stage:'draft', points: e.points.slice(0,n) }, 'draft'); cv.invalidate(); }); }
        finally { cv.draft = null; cv.invalidate(); }
      }
      opts.signal.throwIfAborted();
      app.store.change('Replay edit', doc => Object.assign(doc, applyDiff(doc, diff)));
      break;
    }
  }
  if(a.addedBoards?.length){
    const added=app.store.doc.boards.filter(b=>!boards.has(b.id));
    if(added.length!==a.addedBoards.length) throw Error('The board count differed from the recording.');
    a.addedBoards.forEach((id,i)=>{r.state.ids[id]=added[i].id;});
  }
  const added = app.store.doc.elements.filter(e => !before.has(e.id));
  if (a.addedIds?.length) {
    if (a.addedIds.length !== added.length) throw Error('Recorded ' + a.addedIds.length + ' new marks, replay produced ' + added.length + '.');
    a.addedIds.forEach((id, i) => { r.state.ids[id] = added[i].id; });
  }
  runtime.note('action', { kind: a.kind, marks: app.store.doc.elements.length });
}
