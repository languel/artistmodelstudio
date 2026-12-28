import { controllerOf, controllerName, sketchOf } from './controller.js';
import { boardById, boardsOf, boardKind } from '../process/boards.js';
import { basePath } from './shared/basePath.js';
import { fetchJSON } from './shared/loadJSON.js';
import { showMenu } from '../workbench/menu.js';
import examples from './examples.json' with { type: 'json' };
export class PhysicalStudio {
  constructor(app) {
    this.app = app;
    this.mounted = new Map();
    app.on('board', () => {
      if (this.selection && (app.canvas.selectedBoard || app.activeBoard !== this.selection.host.id)) this.select(null);
    });
    app.on('selection', () => { if (this.selection && app.canvas.selected.size) this.select(null); });
    app.canvas.host.addEventListener('pointerdown', e => {
      if (this.selection && !e.target.closest('.pc-board,.wb-island,.wb-menu')) this.select(null);
    }, true);
  }

  // A component needs its drawing active for Code and Physics, but the drawing
  // must never join the selection. This also covers placement without a click.
  focusCircuit(id) {
    const { app } = this;
    if (app.canvas.selectedBoard || app.canvas.boardSet.size) app.canvas.selectBoard(null);
    if (app.canvas.selected.size) app.canvas.select([]);
    if (app.activeBoard !== id) app.activateDrawing(id);
  }

  select(host, partId, panel) {
    if (host) this.focusCircuit(host.id);
    const previous = this.selection;
    if (previous && previous.host !== host && !previous.host.disposed) {
      previous.host.panel = null;
      previous.host.canvas.clearSelection();
      previous.host.canvas.render();
    }
    // Wires have no Properties panel but participate in canvas deselection.
    const wireIndex = host?.canvas.selectedWire ?? -1;
    this.selection = host && (partId || panel || wireIndex >= 0) ? { host, partId, panel, wireIndex } : null;
    this.app.emit('component', this.selection);
    this.app.pcompToolbar?.render();
    this.app.physicsToolbar?.render();
  }

  controller(id) { return id ? controllerOf(this.board(id)?.circuit) : undefined; }
  label(id) {
    const b = this.board(id);
    return b && this.controller(id) ? controllerName(this.controller(id)) + ' / ' + b.title : 'No Arduino';
  }
  linkedId(b) {
    const id = b?.arduinoId;
    return id && (!b.arduinoPart || this.controller(id)?.id === b.arduinoPart) ? id : null;
  }
  link(board, id) {
    const { store } = this.app;
    store.beginStep();
    try {
      store.updateBoard(board, { arduinoId: id, arduinoPart: this.controller(id)?.id });
      if (id) this.app.setBoardLive(board, true);
    } finally { store.endStep(); }
    this.app.frames.restart(board);
  }
  saveSketch(id, partId, source) {
    const b = this.board(id);
    if (!b?.circuit || sketchOf(b) === source) return;
    const view = this.mounted.get(id);
    const circuit = view?.data || structuredClone(b.circuit);
    const part = controllerOf(circuit);
    if (!part || part.id !== partId) return;
    part.sketch = source;
    delete circuit.sketch;
    if (view) view.commit();
    else this.app.store.updateBoard(id, { circuit, ...(b.kind === 'arduino' ? { code: source } : {}) });
  }

  openMonitor(host, tab = 'Serial', focus = true) {
    const { app } = this;
    const part = controllerOf(host.data);
    let monitor = boardsOf(app.store.doc).find(b => b.kind === 'serial' && b.of === host.id && b.arduinoPart === part?.id);
    const b = host.board(), cam = host.canvas.camera;
    const bounds = p => {
      const size = host.canvas.size(p);
      return { x: b.x + cam.x + p.left * cam.zoom, y: b.y + cam.y + p.top * cam.zoom,
        width: size.w * cam.zoom, height: size.h * cam.zoom };
    };
    const device = part ? bounds(part) : b;
    if (!monitor) {
      const position = { x: device.x + device.width + 60, y: device.y };
      const blocked = [...boardsOf(app.store.doc).filter(x => x.id !== b.id && x.kind !== 'frame'),
        ...host.diagram.parts.map(bounds)].some(x => x.x < position.x + 530 && x.y < position.y + 280 &&
          x.x + x.width > position.x - 20 && x.y + x.height > position.y - 40);
      // A monitor on a drawing shares the canvas with the parts. Template frames
      // already reserve their space for other boards, so use the next free slot.
      const placement = host.data.layer && !blocked && !host.mechanisms.bounds().length ? position : {};
      app.store.beginStep();
      try {
        monitor = app.store.addBoard({ title: 'Serial · ' + (controllerName(part) || b.title),
          width: 510, height: 260, ...placement, adopt: false });
        app.store.updateBoard(monitor.id, { kind: 'serial', of: host.id, arduinoPart: part?.id });
      } finally { app.store.endStep(); }
    }
    host.monitor.display(tab);
    if (focus) {
      // Keep the device visible alongside its instrument, even on a large drawing.
      const x = Math.min(device.x, monitor.x), y = Math.min(device.y, monitor.y);
      const width = Math.max(device.x + device.width, monitor.x + monitor.width) - x;
      const height = Math.max(device.y + device.height, monitor.y + monitor.height) - y;
      const camera = app.canvas.camForRect({ x, y, width, height }, 85);
      app.canvas.animateTo(camera.z < .42 ? app.canvas.camFor(monitor.id) : camera, 260);
    }
    app.frames.update();
  }

  mountMonitor(frame, board) {
    const host = this.mounted.get(board.of);
    const ok = host && (!board.arduinoPart || board.arduinoPart === controllerOf(host.data)?.id);
    if (!ok) {
      if (frame.el.textContent !== 'Arduino unavailable') frame.el.textContent = 'Arduino unavailable';
      return;
    }
    if (frame.el.contains(host.monitor.el)) return;
    frame.el.classList.add('pc-board', 'pc-serial-box');
    frame.el.replaceChildren(host.monitor.el);
    host.monitor.display(host.monitor.tab);
  }

  items(includeToolbar = true) {
    const groups = [...new Set(examples.map(item => item.folder))];
    return [
      ...(includeToolbar && this.app.pcompToolbar ? [{ label: 'PComp toolbar', active: this.app.pcompToolbar.shown,
        hint: 'Build a circuit on a drawing board', run: () => this.app.pcompToolbar.toggle() }, '-'] : []),
      { label: 'HelloLED', hint: 'Arduino, an LED and a serial-linked p5 sketch', run: () => this.example('examples/one-led.json') },
      { label: 'New circuit', items: Object.entries({ uno: 'Uno R3', nano: 'Classic Nano', mega: 'Mega 2560', analog: 'Analog only' })
        .map(([type, label]) => ({ label, run: () => this.add(null, type) })) },
      { label: 'Firmata', items: [['uno', 'Uno R3'], ['mega', 'Mega 2560']].map(([type, label]) => ({
        label, run: () => this.firmata(type)
      })) },
      { label: 'Import p5comp or .ino…', run: () => this.pick() },
      '-',
      ...groups.map(group => ({ label: group, items: examples.filter(x => x.folder === group).map(item => ({
        label: item.name, run: () => this.example(item.project)
      })) }))
    ];
  }
  menu(e) { showMenu(this.items(), e.clientX, e.clientY); }
  fail(err) { this.app.log('Arduino · ' + err.message, 'error'); }
  async firmata(type) {
    try { return await this.add(await (await import('./comms.js')).firmataProject(type)); }
    catch (err) { this.fail(err); }
  }
  async example(path) {
    try { return await this.add(await fetchJSON(basePath(path), 'Circuit example')); }
    catch (err) { this.fail(err); }
  }
  async importFile(file) {
    try {
      const { readProject } = await import('./project.js');
      return await this.add(await readProject(file));
    } catch (err) { this.fail(err); }
  }
  async duplicate(id) {
    const { exportProject } = await import('./project.js');
    this.mounted.get(id)?.flush();
    const board = this.board(id);
    if (!board?.circuit) return;
    const data = exportProject(this.app.store.doc, board);
    data.workbench = { ...data.workbench, name: (data.workbench.name || board.title) + ' copy' };
    return this.add(data);
  }
  pick() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,.zip,.ino';
    input.onchange = async () => {
      if (!input.files.length) return;
      await this.importFile(input.files[0]);
    };
    input.click();
  }
  async add(data, type) {
    try {
      const { addProject, blankProject } = await import('./project.js');
      const result = addProject(this.app.store, data || blankProject(type));
      this.app.goToBoard(result.frame.id);
      this.app.goToBoard(result.arduino.id, { fit: false });
      this.app.pcompToolbar?.show();
      return result;
    } catch (err) { this.fail(err); }
  }
  board(id) { return boardById(this.app.store.doc, id); }
  circuitBoard(id) {
    const b = this.board(id);
    return b?.circuit && (b.kind === 'arduino' || b.circuit.layer)
      ? { ...b, kind: 'arduino', code: sketchOf(b) } : b;
  }
  fileLanguage(name) {
    if (/\.js$/i.test(name)) return 'p5';
    if (/\.html$/i.test(name)) return 'html';
    if (/\.css$/i.test(name)) return 'css';
    return 'arduino';
  }
  saveFile(id, name, code) {
    const view = this.mounted.get(id);
    const circuit = view?.data || structuredClone(this.board(id)?.circuit);
    const files = circuit?.workbench?.files;
    if (!files || !Object.hasOwn(files, name) || files[name] === code) return;
    files[name] = code;
    if (view) view.commit();
    else this.app.store.updateBoard(id, { circuit });
    if (this.fileLanguage(name) !== 'arduino') {
      for (const b of boardsOf(this.app.store.doc)) if (b.arduinoId === id) this.app.frames.restart(b.id);
    }
  }
  mount(frame, board) {
    if (frame.physical) { frame.physical.sync(board); return; }
    if (frame.loading) return;
    frame.loading = import('./board.js').then(({ CircuitBoard }) => {
      if (this.app.frames.frames.get(frame.id) !== frame) return;
      const b = this.circuitBoard(frame.id);
      if (b?.kind !== 'arduino') return;
      frame.physical = new CircuitBoard(this, frame.el, b);
      this.mounted.set(frame.id, frame.physical);
      this.app.pcompToolbar?.render();
      this.app.canvas.invalidate();
      this.app.emit('pcomp-state', frame.physical);
      this.app.physicsToolbar?.render();
      return frame.physical;
    }).catch(err => { frame.el.textContent = err.message; this.fail(err); });
  }
  release(frame) {
    if (frame.physical && this.selection?.host === frame.physical) this.select(null);
    if (frame.physical) { this.mounted.delete(frame.id); frame.physical.destroy(); }
  }
  async run(id) {
    const frames = this.app.frames;
    const b = this.circuitBoard(id);
    if (b?.kind !== 'arduino' || b.hidden) return;
    if (!frames.frames.has(id)) { this.app.goToBoard(id); frames.update(); }
    const view = this.mounted.get(id) || await frames.frames.get(id)?.loading;
    if (view) await view.run();
  }
  stop(id) { this.mounted.get(id)?.stop(); }
  // A sketch may only use the circuit explicitly linked to it. No device selection
  // or flashing command is exposed through the sandbox.
  sketchFrames(id) {
    const frames = this.app.frames.frames;
    return boardsOf(this.app.store.doc).filter(b => ['p5', 'three', 'html'].includes(b.kind) && this.linkedId(b) === id)
      .map(b => frames.get(b.id)).filter(f => f?.iframe && f.running);
  }
  send(id, type, data) {
    for (const f of this.sketchFrames(id))
      f.iframe.contentWindow?.postMessage({ amsFrame: f.token, type, data }, '*');
  }
  fromSketch(frame, event) {
    if (!['p5', 'html', 'three'].includes(frame?.kind) || event.source !== frame.iframe?.contentWindow || !frame.running) return;
    const link = this.linkedId(this.board(frame.id));
    const view = link && this.mounted.get(link);
    if (!view || frame.link !== link) return;
    if (event.data.type === 'serial-ready') { view.publish(); return; }
    const bytes = event.data.bytes;
    if (Array.isArray(bytes) && bytes.length && bytes.length <= 65536 && bytes.every(n => Number.isInteger(n) && n >= 0 && n < 256))
      view.write(Uint8Array.from(bytes));
  }
  mark(id, message, line = 1, file) {
    for (const f of this.app.frames.frames.values()) {
      if (f.kind !== 'code' || f.of !== id || !f.editor) continue;
      const forFile = file && Object.hasOwn(this.board(id)?.circuit?.workbench?.files || {}, file) ? file : undefined;
      const issue = forFile === f.file ? message : null;
      f.hasError = !!issue;
      f.name.classList.toggle('error', !!issue);
      f.name.textContent = issue ? 'Line ' + line + ' · ' + message : f.title;
      f.editor.markError(issue ? line : null, issue, { scroll: false });
    }
    if (message) this.app.emit('frame-error', id, { message, line, file });
  }
}
