import { baudMenu } from './baud.js';
import { h } from '../workbench/ui.js';
import { icon } from '../workbench/icons.js';
import { showMenu } from '../workbench/menu.js';
import { MAIN, boardById, boardKind, boardsOf } from '../process/boards.js';

const menu = (e, items) => {
  const r = e.currentTarget.getBoundingClientRect();
  showMenu(items, r.left, r.bottom + 5);
};
const button = (label, title, run, on = false, disabled = false, glyph) =>
  h('button', { class: 'wb-tool' + (label ? ' pc-tool-label' : '') + (on ? ' on' : ''), type: 'button',
    title, 'aria-label': title, disabled, onclick: run, ...(glyph ? { html: icon(glyph) } : {}) }, label);
const sep = () => h('div', { class: 'wb-sep' });

export function mountPcompToolbar(app) {
  const { island, row } = app.createFloatingToolbar('pcomp', 'PComp', 'wb-pcomp');
  let shown = false, editing = false, last, pinned, initialBaud = 9600;
  try { shown = localStorage.getItem('ams_pcomp_toolbar') === '1'; } catch {}
  const current = () => {
    const b = boardById(app.store.doc, app.activeBoard || MAIN);
    if (b?.circuit || (b && boardKind(b) === 'drawing' && !b.arduinoId)) return b;
    const target = b?.of && boardById(app.store.doc, b.of);
    const id = b?.arduinoId || target?.arduinoId || (target?.circuit && target.id) || pinned;
    return (id && boardById(app.store.doc, id)) || boardById(app.store.doc, MAIN);
  };
  function show(value) {
    shown = value;
    app.syncToolbarToggle('pcomp', shown);
    editing = value;
    try { localStorage.setItem('ams_pcomp_toolbar', value ? '1' : '0'); } catch {}
    render();
  }
  async function start(type, id) {
    const { blankProject, splitProject } = await import('./project.js');
    const b = boardById(app.store.doc, id);
    if (!b || boardKind(b) !== 'drawing' || b.circuit) return;
    const { circuit, code } = splitProject(blankProject(type));
    circuit.layer = true;
    circuit.baud = initialBaud;
    circuit.sketch = code.replace('Serial.begin(9600)', 'Serial.begin(' + initialBaud + ')');
    circuit.canvas.camera = { x: 0, y: 0, zoom: 1 };
    const part = circuit.diagram.parts[0];
    if (part) {
      part.left = Math.max(12, b.width * .35 - 140);
      part.top = Math.max(45, b.height * .46 - 90);
    }
    app.store.updateBoard(id, { circuit });
    editing = true;
    app.goToBoard(id, { fit: false });
    app.frames.update();
    render();
  }
  function render() {
    const b = current();
    const id = b?.id;
    if (b?.circuit) pinned = id;
    const host = app.physical.mounted.get(id);
    for (const view of app.physical.mounted.values()) {
      if (!view.data.layer) continue;
      const active = shown && editing && view === host;
      if (!active && view.el.classList.contains('pc-editing')) {
        view.el.classList.remove('pc-editing');
        view.closePanel();
        view.canvas.draft = null;
        view.canvas.wireMode = false;
        view.canvas.render();
      }
      view.el.classList.toggle('pc-editing', active);
    }
    island.style.display = shown ? '' : 'none';
    if (!shown) { last = null; return; }
    const sig = [id, b?.title, !!b?.circuit, editing, host?.connected, host?.running, host?.session.busy,
      host?.mode, host?.canvas?.wireMode, host?.canvas?.selectMode, host?.session.flashing].join('|');
    if (last === sig && row.view === host) return;
    last = sig;
    row.view = host;
    const focus = () => {
      if (!app.canvas.boardOnScreen(b, 0.05)) app.goToBoard(id);
      editing = true;
      render();
    };
    const settings = e => {
      menu(e, [
        ...(host ? host.optionItems(true) : !b?.circuit ? [
          baudMenu(initialBaud, rate => { initialBaud = rate; })
        ] : []),
        '-',
        { label: 'Import p5comp or .ino…', run: () => app.physical.pick() },
        { label: 'Arduino circuits and connections', run: () => app.openDocs('arduino-circuits') }
      ]);
      if (host) focus();
    };
    const items = [
      button('', 'PComp settings', settings, !!b?.circuit, false, 'pcomp'),
      button((b?.title || 'Drawing').slice(0, 18) + ' ▾', 'Choose circuit or drawing board', e => menu(e, [
        ...boardsOf(app.store.doc).filter(x => x.circuit || (boardKind(x) === 'drawing' && !x.arduinoId)).map(x => ({
          label: x.title, active: x.id === id, hint: x.circuit ? 'Circuit' : 'Drawing',
          run: () => { editing = true; app.goToBoard(x.id); render(); }
        }))
      ])), sep()
    ];
    if (!b?.circuit) {
      items.push(button('+ Uno', 'Add Uno to this drawing', () => start('uno', id)),
        button('Other ▾', 'Choose a controller or start with no controller', e => menu(e,
          [['nano', 'Classic Nano'], ['mega', 'Mega 2560'], ['analog', 'Empty circuit']].map(([type, label]) => ({
            label, run: () => start(type, id)
          })))));
    } else if (!host) {
      items.push(button('Open ' + b.title, 'Focus circuit', () => app.goToBoard(id)));
    } else {
      const act = run => e => { focus(); run(e); };
      const busy = host.session.busy;
      if (host.data.layer) items.push(button('Edit', 'Edit circuit on this drawing', () => { if (editing && app.canvas.boardOnScreen(b, 0.05)) { editing = false; render(); } else focus(); }, editing));
      items.push(
        button('Parts', 'Add a part', act(() => host.openParts())),
        button('', 'Box select parts', act(() => { host.selectButton.click(); render(); }), host.canvas.selectMode, false, 'select'),
        button('Wire', 'Wire terminals', act(() => { host.wireButton.click(); render(); }), host.canvas.wireMode),
        button('', 'Fit circuit', act(() => host.canvas.fit()), false, false, 'fit'),
        button('Inputs', 'Circuit inputs', act(() => host.inputs())),
        button('Motion', 'Mechanisms and sensors', act(e => host.mechanisms.menu(e))), sep(),
        button('Code', 'Edit Arduino sketch', act(() => host.editSketch())),
        button('', host.running ? 'Pause simulation' : 'Run simulation', () => host.running ? host.session.pause() : host.playButton.click(), host.running, busy, host.running ? 'pause' : 'play'),
        button('', 'Stop or disconnect', () => host.stop(), false, host.session.flashing || (!host.connected && !busy), 'stop'),
        button('Connect ▾', 'Connect to boards and sources', e => menu(e, host.connections(focus))),
        button('Serial', 'Serial monitor', act(() => host.monitor.toggle())),
        button(host.mode === 'usb' ? 'Disconnect' : 'USB', 'USB serial connection', act(() => host.usbButton.click()), host.mode === 'usb', busy)
      );
    }
    row.replaceChildren(...items);
  }
  app.pcompToolbar = {
    get shown() { return shown; }, toggle: () => show(!shown), show: () => show(true), render,
    leaveEdit() { if (editing) { editing = false; render(); } },
  };
  app.store.subscribe(render);
  app.on('board', render);
  render();
}
