import { partTopicId } from './partReference.js';
import { baudMenu } from './baud.js';
import { controllerOf, sketchOf } from './controller.js';
import { BLINK } from './blink.js';
import { receiveNames } from './sketch.js';
import { h } from '../workbench/ui.js';
import { comboOf } from '../workbench/shortcuts.js';
import { icon } from '../workbench/icons.js';
import { showMenu } from '../workbench/menu.js';
import { askText } from '../workbench/dialog.js';
import { boardsOf } from '../process/boards.js';
import { freePlacement } from './sim/partGeometry.js';
import { CircuitCanvas } from './sim/CircuitCanvas.js';
import { CircuitAudio } from './sim/circuitAudio.js';
import { ElementPicker } from './sim/ElementPicker.js';
import { ServoAttachments } from './sim/servoAttachments.js';
import { createSerialActivity } from './sim/serialActivity.js';
import { elementByType } from './sim/elements.js';
import { syncSeating, terminalContacts } from './sim/terminalContacts.js';
import { isAVRBoard, resolveCircuit, validateDiagram } from './sim/circuit.js';
import { CircuitSession } from './session.js';
import { blankProject, splitProject, targetOf } from './project.js';
import { breadboardSVG, isBreadboard } from './sim/breadboard.js';
import { applyAttrs, inputDefault, inputRow, mountPart, paintParts, reading, setInput } from './parts.js';
import { InputLinks } from './inputs.js';
import { assetItems } from './assets.js';
import { CircuitLessons } from './lessons.js';
import { Mechanisms } from './mechanisms.js';
import { inspector, fileItems, exportItems, linkItems, SerialPanel } from './panels.js';
import './board.css';

const svg = () => document.createElementNS('http://www.w3.org/2000/svg', 'svg');
const button = (name, title, click, glyph) => h('button', { type: 'button', class: 'pc-button', title, 'aria-label': title, onclick: click },
  glyph ? h('span', { html: icon(glyph) }) : null, name);
const menu = (e, items) => showMenu(items, e.clientX, e.clientY);
const copy = data => structuredClone(data);
const defaultCircuit = () => splitProject(blankProject()).circuit;

export class CircuitBoard {
  constructor(studio, el, b) {
    this.app = studio.app;
    this.studio = studio;
    this.id = b.id;
    this.el = el;
    this.source = b.circuit;
    this.data = copy(b.circuit || defaultCircuit());
    const controller = controllerOf(this.data);
    if (controller) controller.sketch ??= sketchOf(b);
    validateDiagram(this.diagram);
    this.compilerMode = 'browser';
    this.signals = Object.create(null); this.signalFrame = 0;
    this.activity = createSerialActivity();
    this.elements = new Map();
    this.session = new CircuitSession(this);
    this.audio = new CircuitAudio({ onError: msg => this.status(msg, true), onInput: value => {
      for (const p of this.diagram.parts.filter(p => p.type.includes('sound-sensor'))) this.setControl(p.id, value, false);
    } });
    this.picker = new ElementPicker((type, attrs, point, pointer) => {
      if (pointer) this.placePart(type, attrs, pointer);
      else this.addPart(type, attrs, point);
    });
    this.stage = h('div', { class: 'pc-stage', tabindex: '0', 'aria-label': 'Circuit canvas' });
    this.world = h('div', { class: 'pc-world' });
    this.parts = h('div', { class: 'pc-parts' });
    this.wires = svg(); this.wires.setAttribute('class', 'pc-wires');
    this.world.append(this.parts, this.wires);
    this.stage.append(this.world);
    this.attachments = new ServoAttachments(this.world);
    this.mechanisms = new Mechanisms(this);
    this.monitor = new SerialPanel(this);
    this.links = new InputLinks(this);
    this.side = h('div', { class: 'pc-properties pc-board', hidden: true });
    this.body = h('div', { class: 'pc-body' }, this.stage);
    this.audioPanel = h('div');
    this.audio.mount(this.audioPanel);
    this.buildCommands();
    this.message = h('button', { class: 'pc-message', onclick: () => this.monitor.show('Build') }, 'Ready');
    el.classList.add('pc-board');
    el.classList.toggle('pc-layer', !!this.data.layer);
    el.dataset.board = this.id;
    el.append(this.body);
    this.lessons = new CircuitLessons(this);
    this.canvas = new CircuitCanvas({
      stage: this.stage, world: this.world, wires: this.wires, saved: this.data.canvas,
      onChange: ({ nets }) => this.changed(nets),
      onViewChange: () => this.attachments.update(),
      onRestore: diagram => {
        validateDiagram(diagram);
        targetOf(diagram);
        this.data.diagram = diagram;
        this.canvas.clearSelection();
        for (const id of Object.keys(this.controls)) {
          if (diagram.parts.some(p => p.id === id)) continue;
          delete this.controls[id];
          if (this.workbench.inputLinks) this.workbench.inputLinks = this.links.links.filter(link => link.part !== id);
          for (const s of this.workbench.physics?.sensors || []) if (s.bindControl === id) delete s.bindControl;
        }
        this.render(); this.changed(true);
      },
      onSelectPart: id => {
        if (id) this.inspect(id);
        // Switching from a part to a wire must preserve the new selection.
        else if (this.panel === 'Part' && this.canvas.selectedWire < 0) this.closePanel();
      },
      onSelectWire: index => {
        if (index >= 0 && !this.canvas.selectedPart) {
          this.panel = null;
          this.studio.select(this);
        } else if (index < 0 && this.studio.selection?.host === this && !this.panel) {
          this.studio.select(null);
        } else this.syncTools();
      },
      onDocs: id => this.openPartDocs(id),
      onEditValue: wrapper => this.inspect(wrapper.dataset.id),
      onRename: wrapper => this.rename(wrapper.dataset.id),
      onAdd: point => this.openParts(point)
    });
    this.canvas.app = this.app;
    let initial = true;
    this.fitOnResize = new ResizeObserver(() => {
      if (initial) { initial = false; if (this.data.canvas?.camera) return; }
      if (!this.data.layer && !this.disposed && this.stage.clientWidth && this.stage.clientHeight) this.canvas.fit();
    });
    this.fitOnResize.observe(this.stage);
    this.canvas.extraBounds = () => this.mechanisms.bounds();
    this.canvas.syncTools = () => this.syncTools();
    el.addEventListener('pointerdown', () => {
      this.studio.focusCircuit(this.id);
    }, true);
    el.addEventListener('keydown', e => {
      // Keep Studio's tool shortcuts active while the circuit has focus.
      const command = this.app.shortcuts?.find(comboOf(e))?.id;
      if (!e.defaultPrevented && (command?.startsWith('tool.') || command === 'view.fit')) return;
      e.stopPropagation();
      if (e.key === 'Escape') this.closePanel();
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); this.run(); }
      if (e.ctrlKey && e.key === '.') { e.preventDefault(); this.stop(); }
    });
    el.addEventListener('contextmenu', e => e.stopPropagation());
    this.stage.addEventListener('copy', e => {
      const fragment = this.canvas.copySelection();
      if (!fragment.parts.length && !fragment.connections.length) return;
      e.clipboardData.setData('text/plain', JSON.stringify({ format: 'p5comp-selection-v1', circuit: fragment }));
      e.preventDefault(); e.stopPropagation();
    });
    this.stage.addEventListener('paste', e => {
      try {
        const data = JSON.parse(e.clipboardData.getData('text/plain'));
        if (data.format !== 'p5comp-selection-v1' || !data.circuit) return;
        e.preventDefault(); e.stopPropagation();
        this.canvas.pasteSelection(data.circuit);
      } catch (e) { if (!(e instanceof SyntaxError)) this.status(e.message, true); }
    });
    this.render();
    this.publish();
    if (!this.source) this.commit(true);
  }

  get diagram() { return this.data.diagram; }
  get controls() { return this.data.controls; }
  get workbench() { return this.data.workbench; }
  get baud() { return this.data.baud || 9600; }
  get connected() { return this.session.connected; }
  get running() { return this.session.running; }
  get mode() { return this.session.mode; }
  board() { return this.studio.circuitBoard(this.id); }

  buildCommands() {
    this.playButton = button('', 'Run circuit and linked p5 sketches', () => this.session.paused ? this.session.pause() : this.run(), 'play');
    this.pauseButton = button('', 'Pause simulation', () => this.session.pause(), 'pause');
    this.stopButton = button('', 'Stop simulation or disconnect USB', () => this.stop(), 'stop');
    this.checkButton = button('', 'Verify', () => { this.flush(); this.session.compile(); }, 'check');
    this.uploadButton = button('', 'Upload', () => { this.flush(); this.session.upload(); }, 'upload');
  }

  files() { return fileItems(this); }

  optionItems() {
    const c = this.canvas;
    const toggle = (label, field) => ({ label, active: c[field], run: () => { c[field] = !c[field]; c.render(); this.commit(); } });
    const rate = baudMenu(this.baud, value => this.setBaud(value), this.session.busy);
    const project = [
      { label: 'Circuit takes', items: this.lessons.items() },
      ...(this.data.materials?.length ? [{ label: 'Drawings and notes', items: this.data.materials.flatMap(link => {
        const board = this.studio.board(link.id);
        return board ? [{ label: board.title, run: () => this.app.goToBoard(board.id) }] : [];
      }) }] : []),
      { label: 'Project assets', items: assetItems(this) },
      { label: 'Sketch files', items: fileItems(this) },
      ...(!this.data.layer ? [{ label: 'p5 serial library', items: [
        ...[['native', 'Web Serial'], ['webserial', 'p5.webserial'], ['firmata', 'Firmata'], ['none', 'None']].map(([api, label]) => ({
          label, active: this.data.api === api, run: () => this.changeApi(api)
        })), '-',
        ...[1, 2].map(version => ({
          label: 'p5.js ' + version, active: Number(this.workbench.settings?.p5Major || 2) === version,
          run: () => {
            (this.workbench.settings ||= {}).p5Major = version;
            this.commit();
            for (const b of boardsOf(this.app.store.doc)) if (b.arduinoId === this.id) this.app.frames.restart(b.id);
          }
        }))
      ] }] : []),
      { label: 'Export', items: exportItems(this) },
    ];
    return [
      rate,
      { label: 'Compiler', items: [
        { label: 'Browser · AVR GCC', active: this.compilerMode === 'browser', run: () => { this.compilerMode = 'browser'; } },
        { label: 'Local · Arduino CLI', hint: 'Available on the local Studio development server', disabled: !import.meta.env.DEV, active: this.compilerMode === 'local', run: () => { this.compilerMode = 'local'; } }
      ] },
      { label: 'Project', items: project }, '-',
      { label: 'Input links', run: () => this.links.show() },
      { label: 'Speaker and sound sensors', run: () => { this.audioPanel.querySelector('details').open = true; this.show('Audio', this.audioPanel); } },
      { label: 'Properties', disabled: !c.selectedPart, run: () => this.inspect(c.selectedPart) }, '-',
      { label: 'Labels', active: c.labels, run: () => { c.setLabels(!c.labels); this.commit(); } },
      toggle('Snap', 'snap'), toggle('Orthogonal wires', 'orthogonal'),
      { label: 'Grid', items: ['breadboard', 'arduino', 'none'].map(gridReference => ({
        label: gridReference, active: c.gridReference === gridReference, run: () => { c.gridReference = gridReference; c.view(); this.commit(); }
      })) }
    ];
  }

  async changeApi(api) {
    const { adapter } = await import('./comms.js');
    if (this.disposed) return;
    this.flush();
    const sketch = boardsOf(this.app.store.doc).find(b => b.kind === 'p5' && this.studio.linkedId(b) === this.id);
    if (!sketch) { this.status('Link a p5 board first.'); return; }
    const code = this.data.p5[api] ?? adapter(sketch.code || '', api);
    if (this.data.api !== api) this.data.p5[this.data.api] = sketch.code || '';
    delete this.data.p5[api];
    this.data.api = api;
    this.app.store.beginStep();
    try {
      this.app.store.updateBoard(sketch.id, { code });
      this.commit();
    } finally { this.app.store.endStep(); }
    this.status(api === 'firmata' ? 'Firmata needs StandardFirmata at 57600 baud.' : 'Serial library · ' + api);
  }
  syncTools() { this.app.pcompToolbar?.render(); }

  sync(board) {
    if (this.disposed) return;
    if (board.circuit !== this.source) {
      const next = board.circuit || defaultCircuit();
      // A load, undo or redo can replace the backing document. Never carry a USB
      // session or a running worker over to a different circuit with the same ID.
      if (JSON.stringify(next) !== JSON.stringify(this.source)) {
        this.links.disconnect();
        this.lessons.end();
        clearTimeout(this.controlTimer);
        this.stop();
        this.closePanel();
        this.data = copy(next);
        const controller = controllerOf(this.data);
        if (controller) controller.sketch ??= sketchOf(board);
        this.canvas.clearSelection();
        this.canvas.draft = null;
        this.render();
      }
      this.source = board.circuit;
    }
    if (board.paused && this.running) this.session.pause();
  }
  commit(transient = false) {
    const board = this.board();
    if (this.lessons?.original || this.disposed || board?.kind !== 'arduino' || board.circuit !== this.source) return;
    this.data.canvas = this.canvas.getState();
    this.source = copy(this.data);
    const patch = { circuit: this.source };
    // Older circuit code boxes still read board.code. Keep the compatibility copy in sync.
    if (!this.data.layer) patch.code = controllerOf(this.source)?.sketch ?? '';
    this.app.store.updateBoard(this.id, patch, { transient });
  }
  cache(artifact) { this.data.artifact = artifact; this.commit(true); }
  changed(nets) {
    const selected = this.studio.selection;
    if (selected?.host === this && (
      (selected.partId && !this.diagram.parts.some(p => p.id === selected.partId)) ||
      (selected.wireIndex >= 0 && this.canvas.selectedWire < 0 && !selected.partId)
    )) this.closePanel();
    this.canvas.refreshPins();
    const before = JSON.stringify(this.diagram.attachments);
    syncSeating(this.diagram, this.canvas.pins);
    if (before !== JSON.stringify(this.diagram.attachments)) nets = true;
    const moved = this.mechanisms.syncPivots();
    if ((nets || moved) && (this.session.worker || this.session.busy) && !this.session.flashing) this.stop();
    this.commit();
    this.canvas.render();
    this.attachments.update();
    this.publish();
    if (this.panel === 'Inputs') this.inputs(true);
  }
  flush() {
    for (const f of this.app.frames.frames.values()) {
      if (f.of !== this.id && this.studio.board(f.of)?.arduinoId !== this.id) continue;
      if (f.dirty) { clearTimeout(f.timer); this.app.frames.pushCode(f); }
    }
    this.app.boardCode?.flushArduino?.(this.id);
  }
  run() {
    if (this.lessons.original) return;
    this.lessons.recorder.push({ track: 'action', name: 'run', label: 'Run circuit', dur: 600 });
    this.flush();
    if (this.board()?.paused) this.app.store.updateBoard(this.id, { paused: false });
    return this.session.run();
  }
  stop() { return this.session.stop(); }
  topology() {
    this.canvas.refreshPins();
    return resolveCircuit(this.diagram, terminalContacts(this.diagram.parts, this.canvas.pins, this.diagram.detachedContacts));
  }
  prepare() { this.links.start(); return this.mechanisms.prepare(); }
  setBaud(rate) {
    this.data.baud = rate;
    this.commit(); this.monitor.baud.value = String(rate);
    this.session.setBaud();
    if (this.panel === 'Part' && this.canvas.selectedPart) this.inspect(this.canvas.selectedPart);
  }
  write(bytes) { return this.session.write(bytes); }
  signalNames() {
    const source = boardsOf(this.app.store.doc).find(b => b.kind === 'p5' && this.studio.linkedId(b) === this.id)?.code || '';
    if (source !== this.lastSketch) {
      this.lastSketch = source;
      this.names = receiveNames(source);
    }
    return this.names || [];
  }
  send(type, data) { this.studio.send(this.id, type, data); }
  publish(restart = false) {
    if (this.disposed) return;
    const { session } = this;
    const hasBoard = this.diagram.parts.some(p => isAVRBoard(p.type));
    this.playButton.disabled = session.busy;
    this.pauseButton.disabled = !this.running;
    this.stopButton.disabled = session.flashing || (!session.busy && !this.connected);
    this.checkButton.disabled = session.busy || !hasBoard;
    this.uploadButton.disabled = session.busy || !hasBoard;
    this.playButton.classList.toggle('on', this.running);
    this.monitor.sync();
    if (this.panel === 'Part') this.side.firstElementChild?.refresh?.();
    this.app.emit('pcomp-state', this);
    this.app.pcompToolbar?.render();
    if (this.avr) this.avr.ledPower = this.connected;
    this.send('serial-state', { connected: this.connected, mode: this.mode });
    if (restart) for (const b of boardsOf(this.app.store.doc)) if (b.arduinoId === this.id) this.app.frames.restart(b.id);
    this.app.canvas.invalidate();
  }
  mark(error) {
    const file = error?.file && Object.hasOwn(this.workbench.files || {}, error.file) ? error.file : undefined;
    this.app.emit('pcomp-error', this.id, error, file);
    this.studio.mark(this.id, error?.message, error?.line, error?.file);
  }
  log(text) { this.monitor.append('Build', text); }
  status(message, error) {
    this.message.textContent = this.message.title = message;
    this.message.classList.toggle('error', !!error);
    if (error) { this.app.log(message, 'error'); this.monitor.display('Build'); }
  }
  line(direction, text, values) {
    if (values && this.lessons.recorder.take) {
      for (const [name, value] of Object.entries(values)) this.lessons.recorder.signal(name, value);
    }
    if (direction === 'rx' && values) {
      const fields = text.split(/[,\s]+/);
      fields.forEach((field, i) => { if (Number.isFinite(Number(field))) this.signals['ch' + i] = Number(field); });
      Object.assign(this.signals, values);
      this.signalFrame++;
      if (!this.signalTick) this.signalTick = requestAnimationFrame(() => {
        this.signalTick = null;
        if (!this.disposed) this.app.sources?.emit('pcomp_' + this.id);
      });
    }
    this.activity.pulse(this.avr, direction === 'rx' ? 'TX' : 'RX');
    const packet = (direction === 'rx' ? '← ' : '→ ') + text.slice(0, 100);
    this.monitor.append('Serial', packet, values);
  }
  paint(state) {
    this.latest = state;
    paintParts(this, state);
    this.attachments.update(state.parts, true);
    if (state.physics) this.mechanisms.paint(state.physics);
    this.audio.consume(state.analogFrames || [], this.diagram.parts);
    if (state.seconds - (this.lastTime || 0) > .075) {
      this.lastTime = state.seconds;
      for (const [id, output] of this.readings || []) output.textContent = reading(state.parts[id]);
    }
  }
  reset() {
    this.signals = Object.create(null);
    this.signalFrame++;
    if (!this.disposed) this.app.sources?.emit('pcomp_' + this.id);
    this.links.reset();
    this.activity.clear(); this.audio.silence(); this.attachments.clearTrails();
    this.mechanisms.reset();
    this.lastTime = 0;
    if (this.latest && !this.disposed) this.render();
    this.latest = null;
  }

  render() {
    validateDiagram(this.diagram);
    this.parts.replaceChildren();
    this.elements.clear(); this.avr = null;
    for (const p of this.diagram.parts) {
      const element = mountPart(this, p);
      this.elements.set(p.id, element);
      if (isAVRBoard(p.type)) this.avr = element;
    }
    this.attachments.render(this.diagram.parts, this.elements, this.workbench.assets);
    this.mechanisms.render();
    this.canvas.setData(this.diagram, this.elements, this.canvas);
    const count = this.renderCount = (this.renderCount || 0) + 1;
    Promise.all([...this.elements.values()].map(el => el.updateComplete)).then(() => {
      if (this.disposed || count !== this.renderCount) return;
      this.canvas.render();
      this.attachments.update();
    });
  }
  placePart(type, attrs, pointer) {
    this.placement?.abort();
    const drag = this.placement = new AbortController();
    const { signal } = drag;
    const host = this.app.canvas.host;
    const { pointerId } = pointer;
    // Preview in circuit coordinates so the device keeps the same size on release.
    const preview = h('div', { class: 'part-body pc-placement', inert: true });
    if (isBreadboard(type)) preview.innerHTML = breadboardSVG({ type, attrs });
    else {
      const part = document.createElement(type);
      applyAttrs(part, { type, attrs });
      preview.append(part);
    }
    this.world.append(preview);
    const move = e => {
      if (e.pointerId !== pointerId) return;
      const { x, y } = this.canvas.toWorld(e);
      preview.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    };
    move(pointer);
    host.classList.add('pc-placing');
    host.setPointerCapture(pointerId);
    signal.addEventListener('abort', () => {
      host.classList.remove('pc-placing');
      preview.remove();
      if (host.hasPointerCapture(pointerId)) host.releasePointerCapture(pointerId);
    });
    const options = { capture: true, signal };
    window.addEventListener('blur', () => drag.abort(), options);
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') { drag.abort(); e.stopPropagation(); }
    }, options);
    host.addEventListener('lostpointercapture', e => {
      if (e.pointerId === pointerId) drag.abort();
    }, options);
    window.addEventListener('pointercancel', e => {
      if (e.pointerId === pointerId) drag.abort();
    }, options);
    window.addEventListener('pointermove', move, options);
    window.addEventListener('pointerup', e => {
      if (e.pointerId !== pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      drag.abort();
      const target = document.elementFromPoint(e.clientX, e.clientY);
      if (!host.contains(target) || target.closest('.wb-island,.wb-topbar')) return;
      if (!this.data.layer && !this.stage.contains(target)) return;
      this.addPart(type, attrs, this.canvas.toWorld(e));
    }, options);
  }
  openParts(point) {
    const presets = (this.workbench.components || []).flatMap(p => {
      const base = elementByType.get(p.base);
      return base ? [{ ...base, group: 'Custom', name: p.name, attrs: { ...base.attrs, ...p.attrs } }] : [];
    });
    this.picker.open(point, presets);
  }
  addPart(type, attrs, point) {
    if (this.diagram.parts.length >= 40) return this.status('Maximum 40 parts per circuit.', true);
    if (isAVRBoard(type) && targetOf(this.diagram)) return this.app.canvas.flash('One Arduino per circuit · choose another drawing in PComp');
    // Never silently reconnect an old monitor or receiver to a replacement Arduino.
    let n = this.data.nextPart || 1;
    while (this.diagram.parts.some(p => p.id === 'part' + n)) n++;
    this.data.nextPart = n + 1;
    const id = 'part' + n, { camera } = this.canvas;
    const x = point?.x ?? (this.stage.clientWidth / 2 - camera.x) / camera.zoom;
    const y = point?.y ?? (this.stage.clientHeight / 2 - camera.y) / camera.zoom;
    const part = { id, type, left: x, top: y, attrs: copy(attrs) };
    if (isAVRBoard(type)) part.sketch = BLINK.replace('Serial.begin(9600)', 'Serial.begin(' + this.baud + ')');
    const before = this.canvas.checkpoint();
    this.diagram.parts.push(part);
    this.render();
    const el = this.elements.get(id);
    Promise.resolve(el.updateComplete).then(() => {
      if (this.disposed || this.elements.get(id) !== el) return;
      const size = this.canvas.size(part);
      const spot = point ? { left: x - size.w / 2, top: y - size.h / 2 }
        : freePlacement({ x, y }, size, [...this.canvas.rectangles(true).filter(r => r.id !== id), ...this.mechanisms.bounds()], {
          x: -camera.x / camera.zoom, y: -camera.y / camera.zoom,
          w: this.stage.clientWidth / camera.zoom, h: this.stage.clientHeight / camera.zoom
        });
      part.left = spot.left;
      part.top = spot.top;
      const wrapper = el.closest('.part');
      wrapper.style.left = part.left + 'px'; wrapper.style.top = part.top + 'px';
      this.canvas.commit(before, true);
      if (spot.fit) this.canvas.fit();
      this.canvas.selectPart(id); this.stage.focus();
    });
  }
  setControl(id, value, persist = true) {
    if (JSON.stringify(this.controls[id]) === JSON.stringify(value)) return;
    this.controls[id] = value;
    setInput(this.elements.get(id), value);
    this.inputRows?.get(id)?.update(value);
    this.session.controlsChanged();
    if (persist) {
      clearTimeout(this.controlTimer);
      this.controlTimer = setTimeout(() => this.commit(), 150);
    }
  }
  async rename(id) {
    const part = this.diagram.parts.find(p => p.id === id);
    const title = await askText('Part label', part.label || id);
    if (title == null || !this.diagram.parts.includes(part)) return;
    this.setPartLabel(part, title);
    this.inspect(id);
  }
  setPartLabel(part, title) {
    const { id } = part;
    part.label = title.trim().slice(0, 100);
    this.elements.get(id).closest('.part').querySelector('.part-handle').textContent = part.label || id;
    this.commit();
  }
  editAttrs(p, patch) {
    const old = p.attrs;
    p.attrs = { ...old, ...patch };
    for (const key in patch) if (patch[key] == null) delete p.attrs[key];
    try { validateDiagram(this.diagram); }
    catch (err) { p.attrs = old; this.status(err.message, true); return; }
    this.render();
    this.changed(true);
    this.inspect(p.id);
  }
  editSketch(file) {
    const part = controllerOf(this.data);
    if (!part) return this.app.log('Add an Arduino to edit its sketch.');
    this.studio.focusCircuit(this.id);
    this.canvas.selectPart(part.id);
    this.app.openCode('board', this.id);
    if (file) this.app.boardCode.openFile(this.id, file);
  }
  connectionMenu(e) {
    const r = e.currentTarget.getBoundingClientRect();
    menu({ clientX: r.left, clientY: r.bottom + 4 }, [
      { label: this.mode === 'usb' ? 'Disconnect USB' : 'Connect USB…', disabled: this.session.busy, run: () => this.session.serial.connected ? this.stop() : this.session.connect() },
      baudMenu(this.baud, rate => this.setBaud(rate), this.session.busy),
      { label: 'Serial monitor', run: () => this.monitor.show('Serial') },
      '-', ...linkItems(this)
    ]);
  }
  show(name, content, partId) {
    this.panel = name;
    this.side.classList.toggle('pc-board', name !== 'Part');
    this.side.hidden = false;
    this.side.replaceChildren(content);
    this.studio.select(this, partId, this.side);
    this.app.docks.open('properties');
  }
  closePanel() {
    this.side.hidden = true;
    this.panel = null;
    this.side.replaceChildren();
    if (this.studio.selection?.host === this) this.studio.select(null);
  }
  openPartDocs(id) {
    const part = this.diagram.parts.find(p => p.id === id);
    if (part) this.app.openDocs(partTopicId(part.type));
  }
  inspect(id) {
    const part = this.diagram.parts.find(p => p.id === id);
    if (!part) return this.closePanel();
    const input = inputDefault(part) !== undefined ? inputRow(this, part, true) : null;
    if (input) (this.inputRows ||= new Map()).set(id, input);
    const props = inspector(this, part, input);
    if (this.panel === 'Part' && this.studio.selection?.partId === id) {
      const old = this.side.querySelectorAll('.wb-section');
      for (const group of props.querySelectorAll('.wb-section')) {
        const previous = Array.from(old).find(g => g.firstChild.textContent === group.firstChild.textContent);
        if (previous) group.open = previous.open;
      }
    }
    this.show('Part', props, id);
  }
  inputs(refresh = false) {
    if (!refresh && this.panel === 'Inputs') return this.closePanel();
    this.inputRows = new Map(); this.readings = new Map();
    const body = h('div', { class: 'pc-rows' });
    for (const p of this.diagram.parts) {
      if (inputDefault(p) !== undefined) {
        const row = inputRow(this, p);
        body.append(row); this.inputRows.set(p.id, row);
      } else if (!isAVRBoard(p.type)) {
        const value = h('output', {}, reading(this.latest?.parts?.[p.id]));
        this.readings.set(p.id, value);
        body.append(h('div', { class: 'pc-input' }, h('button', { class: 'pc-link', onclick: () => this.inspect(p.id) }, p.label || p.id), value));
      }
    }
    if (!body.childElementCount) body.append(button('Add a part', 'Add a circuit part', () => this.openParts(), 'plus'));
    body.append(button('Input links…', 'Map Studio sources or telemetry to parts', () => this.links.show()));
    this.show('Inputs', body);
  }
  destroy() {
    this.placement?.abort();
    this.disposed = true;
    cancelAnimationFrame(this.signalTick);
    clearTimeout(this.controlTimer);
    this.links.destroy();
    this.lessons.destroy();
    this.fitOnResize.disconnect();
    this.picker.dialog.remove(); this.canvas.destroy(); this.session.destroy();
    this.audio.stopInput().finally(() => this.audio.context?.close());
  }
}
