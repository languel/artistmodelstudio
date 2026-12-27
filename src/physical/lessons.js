// Project-local recordings use the portable p5comp take format. Studio's timeline
// supplies playback and seeking. A recording never dispatches the actions it shows.
import { h } from '../workbench/ui.js';
import { boardsOf, frameOf } from '../process/boards.js';
import { validateDiagram } from './sim/circuit.js';
import { TakeRecorder, validateTake, stateAt, flatten } from './shared/takes/take.js';
import { exportProject } from './project.js';

const clone = value => structuredClone(value);
export function lessonState(project) {
  const { workbench: w, diagram, controls, arduino, p5, api } = project;
  return clone({ diagram, controls, signals: {}, files: {
    ...(w.files || {}), [w.arduinoName || 'sketch.ino']: arduino, [w.p5Name || 'sketch.js']: p5[api]
  }, page: { physics: w.physics } });
}

export class CircuitLessons {
  constructor(host) {
    this.host = host;
    this.recorder = new TakeRecorder();
    this.badge = h('button', { class: 'pc-button pc-record', hidden: true, onclick: () => this.finish() }, '● Finish take');
    host.toolbar.append(this.badge);
    this.review = h('div', { class: 'pc-bar pc-review', hidden: true });
    this.caption = h('span', { class: 'pc-space' });
    this.review.append(h('button', { class: 'pc-button', onclick: () => this.host.app.player.toggle() }, 'Play / pause'),
      this.caption, h('button', { class: 'pc-button', onclick: () => this.end() }, 'Exit replay'));
    host.el.append(this.review);
  }
  get sketch() { return boardsOf(this.host.app.store.doc).find(b => b.arduinoId === this.host.id); }
  items() {
    return [
      { label: this.recorder.take ? 'Finish recording' : 'Record circuit take', run: () => this.recorder.take ? this.finish() : this.start() },
      ...Object.values(this.host.workbench.takes || {}).map(take => ({
        label: take.title || 'Replay', disabled: !!this.recorder.take || this.host.session.busy, run: () => this.play(take).catch(e => this.host.status(e.message, true))
      }))
    ];
  }
  project() {
    const p = exportProject(this.host.app.store.doc, this.host.board());
    p.workbench = { ...p.workbench };
    delete p.workbench.takes;
    delete p.artifact;
    return p;
  }
  start() {
    const host = this.host;
    host.flush();
    const project = this.project();
    this.recorder.start({ title: (host.workbench.name || 'Circuit') + ' · ' + new Date().toLocaleTimeString(), project, state: lessonState(project) });
    this.badge.hidden = false;
    this.unsubscribe = host.app.store.subscribe(() => {
      if (host.board()?.circuit && !host.disposed) this.recorder.observe(lessonState(this.project()));
    });
    const id = this.sketch?.id;
    this.frameBudget = 6 * 1024 * 1024;
    this.capture = setInterval(async () => {
      if (this.capturing || !id || this.frameBudget <= 0 || !host.connected) return;
      this.capturing = true;
      try {
        const src = await host.app.frames.snapshotNow(id);
        if (/^data:image\/png;base64,/.test(src) && src.length <= this.frameBudget) {
          this.frameBudget -= src.length;
          this.recorder.push({ track: 'frame', channel: 'p5', src, dur: 400 });
        }
      } finally { this.capturing = false; }
    }, 400);
  }
  finish() {
    this.host.flush();
    this.unsubscribe?.(); clearInterval(this.capture);
    this.recorder.push({ track: 'action', name: 'stop', label: 'End recording' });
    const take = this.recorder.stop(null, 0, { compressIdle: false });
    if (!take) return;
    (this.host.workbench.takes ||= {})['take-' + Date.now() + '.ams-take.json'] = take;
    this.host.commit();
    this.badge.hidden = true;
    this.host.status('Take saved · ' + take.title);
  }
  async play(take) {
    validateTake(take);
    const { host } = this, { app } = host;
    const player = app.player;
    if (player.recording || host.session.busy) throw Error('Finish recording or compiling first.');
    if (player.take) throw Error('Close the open timeline take before replaying a circuit lesson.');
    host.flush();
    await host.stop();
    if (host.disposed) return;
    const sketch = this.sketch;
    const frame = frameOf(app.store.doc, host.board());
    if (frame) app.goToBoard(frame.id);
    app.docks.open('timeline');
    const clips = flatten(take).filter(c => !c.muted);
    // The timeline edits its own copy. Keep frame payloads in the project.
    const program = { type: 'ams-take', version: 1, title: take.title, baseline: { artboard: { width: 1000, height: 1000 }, elements: [] },
      clips: clips.map(c => ({ id: c.id, start: c.start, dur: c.dur, track: ['say','title'].includes(c.track) ? c.track : 'action',
        text: c.text, label: c.label || c.file || c.track })) };
    this.original = host.data;
    this.review.hidden = false;
    host.toolbar.hidden = host.body.inert = host.bottom.inert = true;
    host.monitor.close(); host.closePanel();
    const projection = host.studio.replay = { circuit: host.id, sketch: sketch?.id, files: {}, image: '' };
    player.load(program);
    let last = -1, lastDiagram;
    const update = () => {
      if (player.take !== program || host.disposed) return this.end(false);
      const i = clips.findLastIndex(c => c.start <= player.t);
      if (i === last && this.started) return;
      last = i; this.started = true;
      try {
        const state = stateAt(take, player.t);
        validateDiagram(state.diagram);
        projection.files = state.files;
        const frame = clips.findLast(c => c.track === 'frame' && c.channel === 'p5' && c.start <= player.t);
        projection.image = /^data:image\/(png|jpeg|webp);base64,/.test(frame?.src) ? frame.src : '';
        const caption = clips.findLast(c => ['say','title','action'].includes(c.track) && c.start <= player.t);
        this.caption.textContent = caption?.text || caption?.label || take.title;
        const signature = JSON.stringify([state.diagram, state.controls, state.page?.physics]);
        if (lastDiagram !== signature) {
          lastDiagram = signature;
          host.data = { ...this.original, controls: state.controls || {}, diagram: state.diagram, workbench: { ...this.original.workbench, physics: state.page?.physics } };
          host.canvas.clearSelection();
          host.render(); host.canvas.fit();
        }
        host.status('Replay · ' + (player.t / 1000).toFixed(1) + ' s');
        app.canvas.invalidate();
      } catch (error) { this.end(); host.status(error.message, true); }
    };
    this.unlisten = player.on(update);
    update();
    if (this.original) player.play();
  }
  end(close = true) {
    if (!this.original) return;
    const { host } = this;
    this.unlisten?.();
    if (close) host.app.player.close();
    host.data = this.original;
    this.original = null; this.started = false;
    host.studio.replay = null;
    this.review.hidden = true;
    host.toolbar.hidden = host.body.inert = host.bottom.inert = false;
    if (!host.disposed) { host.render(); host.canvas.fit(); host.status('Ready'); host.app.canvas.invalidate(); }
  }
  destroy() {
    this.end();
    this.unsubscribe?.(); clearInterval(this.capture);
  }
}
