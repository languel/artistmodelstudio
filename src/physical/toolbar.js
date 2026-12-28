import { baudMenu } from './baud.js';
import { h } from '../workbench/ui.js';
import { icon } from '../workbench/icons.js';
import { showMenu } from '../workbench/menu.js';
import { MAIN, boardById, boardKind, boardsOf } from '../process/boards.js';

const menu = (button, items) => {
  const r = button.getBoundingClientRect();
  showMenu(items, r.left, r.bottom + 5);
};
const button = (glyph, label, key, onclick) => h('button', {
  class: 'wb-tool', type: 'button', 'aria-label': label, title: label + (key ? ' (' + key + ')' : ''),
  html: icon(glyph) + (key ? '<kbd>' + key + '</kbd>' : ''), onclick
});

export function mountPcompToolbar(app) {
  const { island, row } = app.createFloatingToolbar('pcomp', 'PComp', 'wb-pcomp');
  let shown = false, pinned, initialBaud = 9600;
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
    if (!shown) app.pcompToolbar.leaveEdit();
    app.syncToolbarToggle('pcomp', shown);
    try { localStorage.setItem('ams_pcomp_toolbar', value ? '1' : '0'); } catch {}
    render();
  }
  async function activate() {
    const b = current();
    if (!b || b.locked || b.hidden) return;
    const id = b.id;
    if (!b.circuit) {
      if (boardKind(b) !== 'drawing') return app.canvas.flash('Choose a drawing in PComp settings');
      const { blankProject, splitProject } = await import('./project.js');
      if (current()?.id !== id || current().circuit) return;
      const { circuit } = splitProject(blankProject('analog'));
      circuit.layer = true;
      circuit.baud = initialBaud;
      circuit.canvas.camera = { x: 0, y: 0, zoom: 1 };
      app.store.updateBoard(id, { circuit });
    }
    app.setTool('select');
    app.physical.focusCircuit(id);
    if (!app.canvas.boardOnScreen(b, .05)) app.canvas.fit(60, id);
    app.frames.update();
    await app.frames.frames.get(id)?.loading;
    return app.physical.mounted.get(id);
  }
  const add = button('partAdd', 'Add a part', 'A', async () => (await activate())?.openParts());
  async function connect() {
    const host = await activate();
    if (!host) return;
    host.canvas.wireMode = true;
    host.canvas.render();
    host.stage.focus({ preventScroll: true });
  }
  function wiring(e) {
    e.preventDefault();
    const c = app.physical.mounted.get(current()?.id)?.canvas;
    const disabled = !(c?.selectedWire >= 0);
    menu(wire, [
      { label: 'Wiring' },
      { label: 'Connect pins', icon: icon('partWire'), active: !!c?.wireMode, run: connect }, '-',
      { label: 'Autoroute selected wire', disabled, run: () => c.autoRoute() },
      { label: 'Autoroute simple', disabled, run: () => c.autoRoute(c.selectedWire, 'simple') },
      { label: 'Cleanup all wires', disabled: !c?.diagram.connections.length, run: () => c.cleanup() }
    ]);
  }
  const wire = button('partWire', 'Wire', 'W', e => {
    if (wire.classList.contains('on') || e.target.closest('.wb-tool-caret') || e.shiftKey) wiring(e);
    else connect();
  });
  wire.classList.add('wb-tool-stack');
  wire.append(h('span', { class: 'wb-tool-caret' }));
  wire.setAttribute('aria-haspopup', 'menu');
  wire.title = 'Wire (W) · right-click for routing';
  wire.oncontextmenu = wiring;
  const settings = button('partSettings', 'PComp settings', null, () => {
    const b = current(), host = app.physical.mounted.get(b?.id);
    const boards = boardsOf(app.store.doc).filter(x => x.circuit || (boardKind(x) === 'drawing' && !x.arduinoId));
    menu(settings, [
      ...(boards.length > 1 ? [{ label: 'Drawing or circuit', items: boards.map(x => ({
        label: x.title, active: x.id === b.id, run: () => app.goToBoard(x.id)
      })) }, '-'] : []),
      ...(host ? [
        { label: host.running ? 'Pause simulation' : 'Run simulation', disabled: host.session.busy,
          run: () => host.running ? host.session.pause() : host.playButton.click() },
        { label: 'Stop or disconnect', disabled: host.stopButton.disabled, run: () => host.stop() },
        { label: 'Inputs', run: () => host.inputs() },
        { label: 'Fit circuit', run: () => host.canvas.fit() }, '-',
        ...host.optionItems()
      ] : [baudMenu(initialBaud, rate => { initialBaud = rate; })]),
      '-', { label: 'Import p5comp or .ino…', run: () => app.physical.pick() },
      { label: 'Arduino circuits and connections', run: () => app.openDocs('arduino-circuits') }
    ]);
  });
  row.replaceChildren(add, wire, settings);

  function cancelWire(view) {
    const c = view.canvas;
    if (!c.wireMode && !c.draft) return;
    c.wireMode = false;
    c.draft = null;
    c.render();
  }
  function render() {
    const b = current();
    if (b?.circuit) pinned = b.id;
    const host = app.physical.mounted.get(b?.id);
    const selecting = ['select', 'direct'].includes(app.tool);
    for (const view of app.physical.mounted.values()) {
      const active = shown && selecting && view === host;
      view.el.classList.toggle('pc-manipulate', app.tool === 'manipulate' && view.running);
      view.el.classList.toggle('pc-selectable', selecting);
      view.el.classList.toggle('pc-editing', active);
      view.el.classList.toggle('pc-pass-through', !selecting && app.tool !== 'play');
      if (!selecting || (view.data.layer && !active)) cancelWire(view);
    }
    island.style.display = shown ? '' : 'none';
    const wiring = !!(host?.canvas.wireMode || host?.canvas.draft);
    wire.classList.toggle('on', wiring);
    wire.setAttribute('aria-pressed', String(wiring));
    add.disabled = wire.disabled = !b || !!b.locked || !!b.hidden;
  }
  app.pcompToolbar = {
    get shown() { return shown; }, toggle: () => show(!shown), show: () => show(true), render,
    add: () => add.click(), wire: () => wire.click(),
    leaveEdit() { for (const view of app.physical.mounted.values()) { view.placement?.abort(); cancelWire(view); } }
  };
  app.store.subscribe(render);
  app.on('board', render);
  app.on('tool', render);
  const updateKeys = () => {
    for (const [btn, id] of [[add, 'tool.pcompAdd'], [wire, 'tool.pcompWire']]) {
      const key = app.shortcuts.label(id);
      btn.querySelector('kbd').textContent = key.length === 1 ? key : '';
      btn.title = btn.ariaLabel + (key ? ' (' + key + ')' : '') + (btn === wire ? ' · right-click for routing' : '');
    }
  };
  queueMicrotask(() => {
    if (!app.shortcuts) return;
    updateKeys();
    app.shortcuts.listeners.add(updateKeys);
  });
  render();
}
