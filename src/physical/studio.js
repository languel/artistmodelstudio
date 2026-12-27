import { boardById, boardsOf, boardKind } from '../process/boards.js';
import { basePath } from './shared/basePath.js';
import { fetchJSON } from './shared/loadJSON.js';
import { showMenu } from '../workbench/menu.js';
import examples from './examples.json' with { type: 'json' };
export class PhysicalStudio {
  constructor(app) { this.app = app; this.mounted = new Map(); }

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
      return result;
    } catch (err) { this.fail(err); }
  }
  board(id) { return boardById(this.app.store.doc, id); }
  circuitBoard(id) {
    const b = this.board(id);
    return b?.circuit?.layer && boardKind(b) === 'drawing'
      ? { ...b, kind: 'arduino', code: b.circuit.sketch || '' } : b;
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
      return frame.physical;
    }).catch(err => { frame.el.textContent = err.message; this.fail(err); });
  }
  release(frame) {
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
    return boardsOf(this.app.store.doc).filter(b => ['p5', 'three', 'html'].includes(b.kind) && b.arduinoId === id)
      .map(b => frames.get(b.id)).filter(f => f?.iframe && f.running);
  }
  send(id, type, data) {
    for (const f of this.sketchFrames(id))
      f.iframe.contentWindow?.postMessage({ amsFrame: f.token, type, data }, '*');
  }
  fromSketch(frame, event) {
    if (!['p5', 'html', 'three'].includes(frame?.kind) || event.source !== frame.iframe?.contentWindow || !frame.running) return;
    const link = this.board(frame.id)?.arduinoId;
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
