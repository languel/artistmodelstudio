/**
 * Shortcuts (after underscores): every keyboard command in one registry, with defaults you can
 * reassign in the Shortcuts panel. Combos are written like 'mod+shift+z' (mod = ⌘ on Mac, Ctrl
 * elsewhere); a command may have several. Your changes are kept in the browser.
 */
const KEY = 'ams_shortcuts_v1';
export const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');

const cmd = (id, category, label, keys, run, opts = {}) => ({ id, category, label, keys, run, ...opts });

export function defaultCommands(app) {
  const sel = () => [...app.canvas.selected];
  return [
    ...(app.pcompToolbar ? [
      cmd('tool.pcompAdd', 'Tools', 'PComp · Add a part', ['a'], () => app.pcompToolbar?.add()),
      cmd('tool.pcompWire', 'Tools', 'PComp · Wire', ['w'], () => app.pcompToolbar?.wire()),
    ] : []),
    cmd('tool.repeatPhysics', 'Tools', 'Lock or release the last physics tool', ['q'], () => app.physicsToolbar?.placement.toggleLock()),
    cmd('tool.select', 'Tools', 'Select', ['v'], () => app.setTool('select')),
    cmd('tool.direct', 'Tools', 'Direct selection (edit points)', [], () => app.setTool('direct')),
    cmd('tool.erase', 'Tools', 'Erase (under Select): rub out what you pass over. Held while drawing, the pen erases until you let go', ['e'], () => app.setTool('erase')),
    cmd('tool.cycle.select', 'Tools', 'Cycle select, direct and erase', ['shift+v'], () => app.cycleStack('select')),
    cmd('tool.cycle.line', 'Tools', 'Cycle line, gesture and guide', ['shift+1'], () => app.cycleStack('line')),
    cmd('tool.cycle.brush', 'Tools', 'Cycle brushes', ['shift+b'], () => app.cycleStack('brush')),
    cmd('tool.cycle.sculpt', 'Tools', 'Cycle sculpt tools', ['shift+s'], () => app.cycleStack('sculpt')),
    cmd('tool.hand', 'Tools', 'Pan', ['h'], () => app.setTool('hand')),
    cmd('tool.cycle.pan', 'Tools', 'Cycle pan, manipulate and laser pointer (K picks the laser directly)', ['shift+h'], () => app.cycleStack('pan')),
    cmd('paint.pick', 'Tools', 'Stroke and fill picker at the pointer (also Ctrl+right-click; the toolbar swatches open it too)', ['c'], () => app.openPaintPicker()),
    cmd('view.gridmenu', 'View', 'The grid (and mark points) at the pointer (also Ctrl+Shift+right-click, and the grid button\'s right-click)', ['g'], () => app.openGridMenu?.()),
    cmd('view.canvasmenu', 'View', 'Canvas settings at the pointer: paper and workspace colours, names, scores, drawing (also the gear button)', [], () => app.openCanvasMenu?.()),
    cmd('tool.radial', 'Tools', 'Radial menu of the current tools at the pointer (hold, move toward a tool, release)', ['shift+space'], () => app.openRadial()),
    cmd('tool.laser', 'Tools', 'Laser pointer (a fading trail, no mark)', ['k'], () => app.setTool('laser')),
    cmd('tool.point', 'Tools', 'Point (dimension 0)', ['0'], () => app.setTool('point')),
    cmd('tool.line', 'Tools', 'Line (dimension 1)', ['1'], () => app.setTool('line')),
    cmd('tool.plane', 'Tools', 'Plane (dimension 2)', ['2'], () => app.setTool('plane')),
    cmd('tool.circle', 'Tools', 'Circle (under plane)', [], () => app.setTool('circle')),
    cmd('tool.rect', 'Tools', 'Rectangle (under plane)', [], () => app.setTool('rect')),
    cmd('tool.cycle.plane', 'Tools', 'Cycle plane, circle and rectangle', ['shift+2'], () => app.cycleStack('plane')),
    cmd('tool.gesture', 'Tools', 'Gesture (under line)', [], () => app.setTool('gesture')),
    cmd('tool.guide', 'Tools', 'Guide (under line)', [], () => app.setTool('guide')),
    cmd('tool.note', 'Tools', 'Note', ['t'], () => app.setTool('note')),
    cmd('view.points', 'View', "Show marks' points", ["'"], () => app.togglePoints()),
    cmd('tool.brush', 'Tools', 'Brush', ['b'], () => app.setTool('brush')),
    cmd('tool.sculpt', 'Tools', 'Sculpt', ['s'], () => app.setTool('sculpt')),
    cmd('transport.toggle', 'Transport', 'Play / pause the transport (a tap of Space does it in the Play tool, and in the Timeline)', ['end', 'alt+space'], () => app.player.toggle(), { global: true }),
    cmd('transport.rewind', 'Transport', 'Rewind to the start (or the loop range\'s)', ['home'], () => app.player.rewind(), { global: true }),
    cmd('transport.stop', 'Transport', 'Stop: pause and go back to the start', ['shift+home', 'alt+shift+space'], () => app.player.stop(), { global: true }),
    cmd('tool.playKind', 'Tools', 'Cycle the Play tool: point, path, traveler, event, gate, body, node (Shift+Y)', ['shift+y'], () => app.cyclePlayKind()),
    cmd('tool.play', 'Tools', 'Play: author a score by pointing and placing (Space taps play / pause in it)', ['y'], () => app.setTool('play')),
    cmd('score.solo', 'Tools', 'Solo the selected marks of a score (again: all sound)', ['alt+s'], () => app.toggleSolo()),
    cmd('path.straight', 'Tools', 'Straight path (the stroke being drawn, the selection, or the tool)', ['`'], () => app.setPathChoice('straight')),
    cmd('path.smooth', 'Tools', 'Smooth path (the stroke being drawn, the selection, or the tool)', ['~'], () => app.setPathChoice('smooth')),
    cmd('sculpt.smaller', 'Tools', 'Sculpt radius smaller (the eraser\'s, in Erase)', ['['], () => (app.tool === 'erase' ? app.setEraser({ radius: app.eraser.radius / 1.2 }) : app.setSculpt({ radius: app.sculpt.radius / 1.2 }))),
    cmd('sculpt.larger', 'Tools', 'Sculpt radius larger (the eraser\'s, in Erase)', [']'], () => (app.tool === 'erase' ? app.setEraser({ radius: app.eraser.radius * 1.2 }) : app.setSculpt({ radius: app.sculpt.radius * 1.2 }))),
    cmd('sculpt.weaker', 'Tools', 'Sculpt strength down', ['{'], () => app.setSculpt({ strength: app.sculpt.strength - 0.1 })),
    cmd('sculpt.stronger', 'Tools', 'Sculpt strength up', ['}'], () => app.setSculpt({ strength: app.sculpt.strength + 0.1 })),
    cmd('timeline.split', 'Timeline', 'Split the clips at the playhead (the picked ones, else all under it)', ['x'], () => app.splitAtPlayhead?.()),
    cmd('timeline.note', 'Timeline', 'A note on the clip under the playhead (a marker for feedback or an instruction for generating)', ['m'], () => app.addNoteAtPlayhead?.()),
    cmd('edit.undo', 'Edit', 'Undo', ['mod+z'], () => app.store.undo()),
    cmd('edit.redo', 'Edit', 'Redo', ['mod+shift+z'], () => app.store.redo()),
    cmd('edit.selectAll', 'Edit', 'Select all', ['mod+a'], () => app.canvas.select(app.store.doc.elements.filter(el => app.canvas.editable(el)).map(el => el.id))),
    cmd('edit.delete', 'Edit', 'Delete selection', ['delete', 'backspace'], () => { if (sel().length) app.store.removeElements(sel()); }),
    cmd('edit.duplicate', 'Edit', 'Duplicate the selection (a little to the side; Alt-drag drags a copy). Over the Timeline: the picked clips', ['shift+d'], () => { if (!sel().length) return; const z = app.canvas.cam.z; app.canvas.select(app.store.duplicate(sel(), 20 / z, 20 / z)); }),
    cmd('edit.deselect', 'Edit', 'Deselect and select tool (also leaves a take being reviewed)', ['escape'], () => {
      if (app.physical?.selection) app.physical.select(null);
      app.canvas.select([]);
      app.setTool('select');
    }),
    cmd('edit.group', 'Edit', 'Group', ['mod+g'], () => app.groupSelection()),
    cmd('edit.ungroup', 'Edit', 'Ungroup', ['mod+shift+g'], () => app.ungroupSelection()),
    cmd('edit.eyedropper', 'Edit', 'Eyedropper', ['i'], () => import('./colorPicker.js').then(m => m.eyedropToTarget(app))),
    cmd('view.userActions', 'View', 'Show user actions: the keys and clicks you make, and what they do (for teaching and recording)', ['mod+alt+i'], () => app.userActions?.toggle(), { global: true }),
    cmd('view.fit', 'View', 'Fit the active board', ['f'], () => { app.canvas.fit(60, app.activeBoard); app.renderChrome(); }),
    cmd('view.frameBoard', 'View', 'Frame the active board', ['alt+home'], () => app.canvas.animateTo(app.canvas.camFor(app.activeBoard || 'main'), 400)),
    cmd('view.frameSelection', 'View', 'Frame the selection', ['alt+shift+home'], () => { if (!app.canvas.frameSelection()) app.canvas.animateTo(app.canvas.camFor(app.activeBoard || 'main'), 400); }),
    cmd('tool.board', 'Tools', 'Board', [';'], () => app.setTool('board')),
    cmd('panel.code', 'Panels', 'Code: the selection as code (the selected marks, else the picked clip, else the score)', ['mod+;'], () => (app.canvas.selected.size ? app.openCode?.('selection') : app.selectedClip ? app.openCode?.('clip', app.selectedClip) : app.openCode?.()), { global: true }),
    cmd('panel.properties', 'Panels', 'Properties', ['alt+;'], () => app.docks.open('properties'), { global: true }),
    cmd('view.present', 'View', 'Present the boards', ['mod+alt+p'], () => app.present()),
    cmd('view.perform', 'View', 'Perform: the active board alone, filling the screen, running, with no interface (Esc leaves; Ctrl+Opt+F: whole board or fill)', ['ctrl+alt+p', 'mod+alt+shift+p'], () => app.perform(), { global: true }),
    cmd('ui.all', 'View', 'Zen mode: hide all the interface, leaving only the drawing (again to bring it back)', ['alt+z', ...(IS_MAC ? ['mod+.'] : [])], () => app.toggleZen(), { global: true }),
    cmd('view.theme', 'View', 'Dark / light theme', ['alt+shift+d'], () => app.toggleTheme()),
    cmd('ui.perf', 'View', 'Show / hide the performance readout (fps, redraw time)', [], () => app.togglePerf()),
    cmd('ui.boardPerf', 'View', 'Show / hide performance under boards (runs, code and fit time, source and sketch fps)', [], () => app.toggleBoardPerf()),
    cmd('ui.tools', 'View', 'Show / hide the tools', [], () => app.setUI({ tools: !(app.ui?.tools !== false) })),
    cmd('ui.view', 'View', 'Show / hide the view controls and menu', [], () => app.setUI({ view: !(app.ui?.view !== false) })),
    cmd('ui.zoom', 'View', 'Show / hide the zoom controls', [], () => app.setUI({ zoom: !(app.ui?.zoom !== false) })),
    cmd('ui.panels', 'View', 'Show / hide the panels', [], () => app.setUI({ panels: !(app.ui?.panels !== false) })),
    cmd('scene.next', 'View', 'Next scene', ['alt+pagedown'], () => app.scenes.step(1)),
    cmd('scene.prev', 'View', 'Previous scene', ['alt+pageup'], () => app.scenes.step(-1)),
    cmd('scene.new', 'File', 'New scene', ['mod+alt+n'], () => app.scenes.create()),
    cmd('board.toAssets', 'File', 'Save the active board\'s picture to Assets, as a reference (its menu has the drawing and the code too)', ['mod+shift+s'], () => app.saveBoardToAssets(app.activeBoard, 'png')),
    cmd('sm.shoot', 'Board', 'Stop motion: take a frame (from the stop-motion board, or from the board it photographs)', ['alt+enter'], () => { const b = app.stopmotionFor(); if (b) app.stopmotion.shoot(b.id); else app.log('No stop-motion board for this board: right-click a board → Stop-motion board.'); }),
    cmd('sm.record', 'Board', 'Alt+R: stop motion on a stop-motion board (arm the recorder, it starts when the source moves; again stops it); anywhere else, record onto the Timeline (again stops and saves)', ['alt+r'], () => { const b = app.stopmotionFor(); if (b) app.stopmotion.record(b.id); else app.recorder.toggleRecord(); }, { global: true }),
    cmd('transport.recordHold', 'Transport', 'Pause / resume the transport while recording onto the Timeline stays on (stepping: a frame on); not recording, play / pause', ['alt+end'], () => app.recorder.togglePlay(), { global: true }),
    cmd('sm.in', 'Board', 'Stop motion: the film starts at the frame shown', ['alt+i'], () => { const b = app.stopmotionFor(); if (b) app.stopmotion.mark(b.id, 'in'); }),
    cmd('sm.out', 'Board', 'Stop motion: the film ends at the frame shown', ['alt+o'], () => { const b = app.stopmotionFor(); if (b) app.stopmotion.mark(b.id, 'out'); }),
    cmd('sm.undo', 'Board', 'Stop motion: remove the last frame', ['alt+backspace'], () => { const b = app.stopmotionFor(); if (b) app.stopmotion.remove(b.id, app.stopmotion.state(b.id).at); }),
    cmd('sm.prev', 'Board', 'Stop motion: back a frame', ['alt+shift+arrowleft'], () => { const b = app.stopmotionFor(); if (b) { app.stopmotion.stop(b.id, false); app.stopmotion.step(b.id, -1); } }),
    cmd('sm.next', 'Board', 'Stop motion: forward a frame', ['alt+shift+arrowright'], () => { const b = app.stopmotionFor(); if (b) { app.stopmotion.stop(b.id, false); app.stopmotion.step(b.id, 1); } }),
    cmd('board.play', 'Board', 'Play the board under the pointer (else the active one), for performing', [IS_MAC ? 'ctrl+enter' : 'mod+enter'], () => app.runBoardUnderPointer(true), { code: true }),
    cmd('board.stop', 'Board', 'Stop (pause) the board under the pointer (else the active one), for performing', [IS_MAC ? 'ctrl+.' : 'mod+.'], () => app.runBoardUnderPointer(false), { code: true }),
    cmd('board.next', 'View', 'Next board (PageDown), as in a presentation: from the active board down the list, whatever the mode', ['alt+arrowright', 'pagedown'], () => app.stepBoard(1)),
    cmd('board.prev', 'View', 'Previous board (PageUp)', ['alt+arrowleft', 'pageup'], () => app.stepBoard(-1)),
    cmd('view.toggle', 'View', 'Picture / process view', ['\\'], () => app.setViewMode(app.view.mode === 'picture' ? 'process' : 'picture')),
    cmd('view.reference', 'View', 'Reference on / off', ['r'], () => { if (app.reference) { app.reference.visible = !app.reference.visible; app.canvas.invalidate(); app.renderChrome(); } }),
    cmd('view.names', 'View', 'Names of marks that play on / off (the id when a mark has none), and the links between them', ['alt+n'], () => app.setScoreView({ names: !app.scoreView.names })),
    cmd('view.grid', 'View', 'Grid on / off', ["mod+'"], () => app.canvas.setGrid({ show: app.canvas.grid.show === 'off' ? 'paper' : 'off' })),
    cmd('view.snap', 'View', 'Snap to grid', ['shift+tab'], () => app.canvas.setGrid({ snap: !app.canvas.grid.snap })),
    cmd('view.zoomIn', 'View', 'Zoom canvas in', ['mod+=', 'mod++'], () => app.canvas.zoomAt(app.canvas.w / 2, app.canvas.h / 2, 1.2), { global: true }),
    cmd('view.zoomOut', 'View', 'Zoom canvas out', ['mod+-'], () => app.canvas.zoomAt(app.canvas.w / 2, app.canvas.h / 2, 1 / 1.2), { global: true }),
    cmd('dock.left', 'Panels', 'Toggle left dock', ['mod+b'], () => app.docks.toggleDock('left')),
    cmd('dock.right', 'Panels', 'Toggle right dock', ['mod+alt+b'], () => app.docks.toggleDock('right')),
    cmd('dock.bottom', 'Panels', 'Toggle bottom dock', ['mod+shift+b'], () => app.docks.toggleDock('bottom')),
    cmd('app.palette', 'App', 'Command palette', ['mod+k'], () => import('./palette.js').then(m => m.openPalette(app)), { global: true }),
    cmd('app.slashbar', 'App', 'Quick command: a small field at the pointer, for the selection (Enter runs the top match, ⌘Enter asks the assistant)', ['/'], () => import('./palette.js').then(m => m.openPalette(app, { compact: true }))),
    cmd('app.settings', 'App', 'Settings', ['mod+,'], () => app.docks.open('settings'), { global: true }),
    cmd('app.shortcuts', 'App', 'Shortcuts', ['mod+shift+/'], () => app.docks.open('shortcuts'), { global: true }),
    cmd('app.docs', 'App', 'Docs', ['?'], () => app.openDocs()),
    cmd('file.save', 'File', 'Save to Assets', ['mod+s'], () => app.saveToAssets(), { global: true }),
    cmd('file.open', 'File', 'Open file', ['mod+o'], () => app.openFile()),
    cmd('score.run', 'Score', 'Run the score', [], () => app.scriptPanel?.run())
  ];
}

/** 'mod+shift+z' from a KeyboardEvent (null for bare modifiers). */
export function comboOf(e) {
  const k = e.key;
  if (['Meta', 'Control', 'Shift', 'Alt', 'CapsLock'].includes(k)) return null;
  const mods = [];
  if (IS_MAC ? e.metaKey : e.ctrlKey) mods.push('mod');
  if (IS_MAC && e.ctrlKey) mods.push('ctrl');
  if (e.altKey) mods.push('alt');
  // Shifted punctuation (?, +) is its own key; letters and digits keep shift as a modifier.
  let key = k.length === 1 ? k.toLowerCase() : k.toLowerCase();
  if (e.altKey && e.code?.startsWith('Key')) key = e.code.slice(3).toLowerCase();
  if (e.altKey && e.code === 'Semicolon') key = ';';   // (Option+; arrives as … on a Mac)
  if (e.shiftKey && e.code?.startsWith('Digit')) key = e.code.slice(5);   // Shift+2 arrives as '@'; the digit is what is meant
  const withMod = mods.includes('mod') || mods.includes('ctrl');
  if (e.code === 'Slash' && withMod) key = '/';                       // ⌘? arrives as '/' on some layouts
  if (e.shiftKey && (/^[a-z0-9/]$/.test(key) && (withMod || /^[a-z0-9]$/.test(key)) || k.length > 1 || key === ' ')) mods.push('shift');
  if (key === ' ') key = 'space';
  if (key === 'del') key = 'delete';
  return [...mods, key].join('+');
}

const GLYPH = IS_MAC ? { mod: '⌘', shift: '⇧', alt: '⌥', ctrl: '⌃' } : { mod: 'Ctrl+', shift: 'Shift+', alt: 'Alt+', ctrl: 'Ctrl+' };
const KEYNAME = { tab: '⇥', escape: 'Esc', delete: 'Del', backspace: '⌫', enter: '↵', space: 'Space', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', '\\': '\\' };
/** '⇧⌘Z' (Mac) or 'Ctrl+Shift+Z'. */
export function formatCombo(c) {
  if (!c) return '';
  const parts = c.split('+').filter(Boolean);
  const key = c.endsWith('++') ? '+' : parts.pop() ?? '+';
  const order = IS_MAC ? ['ctrl', 'alt', 'shift', 'mod'] : ['mod', 'ctrl', 'alt', 'shift'];
  const mods = order.filter(m => parts.includes(m)).map(m => GLYPH[m]).join('');
  return `${mods}${KEYNAME[key] || (key.length === 1 ? key.toUpperCase() : key)}`;
}

export class Shortcuts {
  constructor(app) {
    this.app = app;
    this.commands = defaultCommands(app);
    try { this.overrides = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { this.overrides = {}; }
    this.listeners = new Set();
    this.capturing = null;
    window.addEventListener('keydown', e => {
      const command = this.find(comboOf(e));
      if (command?.id !== 'view.zoomIn' && command?.id !== 'view.zoomOut') return;
      // Shifted +/- in CodeMirror changes the font. A numpad + without Shift zooms the canvas.
      if (e.shiftKey && e.target.closest?.('.cm-editor') && ['=', '+', '-', '_'].includes(e.key)) return;
      if (this.onKey(e)) e.stopPropagation();
    }, true);
    window.addEventListener('keydown', e => this.onKey(e));
  }

  keysOf(id) { return this.overrides[id] ?? this.commands.find(c => c.id === id)?.keys ?? []; }
  isCustom(id) { return id in this.overrides; }
  label(id) { return this.keysOf(id).map(formatCombo).join(' · '); }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.overrides)); } catch { /* ignore */ } for (const f of this.listeners) f(); }

  /** Assign combos to a command; the same combo is taken off any other command. Returns the commands it was taken from. */
  assign(id, keys) {
    const taken = [];
    for (const c of this.commands) {
      if (c.id === id) continue;
      const k = this.keysOf(c.id);
      const left = k.filter(x => !keys.includes(x));
      if (left.length !== k.length) { this.overrides[c.id] = left; taken.push(c); }
    }
    const def = this.commands.find(c => c.id === id)?.keys || [];
    if (JSON.stringify(keys) === JSON.stringify(def)) delete this.overrides[id]; else this.overrides[id] = keys;
    this.save();
    return taken;
  }

  reset(id) { if (id) delete this.overrides[id]; else this.overrides = {}; this.save(); }

  find(combo) { return this.commands.find(c => this.keysOf(c.id).includes(combo)); }

  onKey(e) {
    if (this.capturing) return;
    const combo = comboOf(e);
    if (!combo) return;
    const typing = e.target.closest?.('input, textarea, select, [contenteditable], .cm-editor');
    const c = this.find(combo);
    if (!c) return;
    if (c.id === 'tool.repeatPhysics' && (e.repeat || e.defaultPrevented || this.app.presenting || document.querySelector('dialog[open],.wb-menu'))) return;
    if (c.id.startsWith('tool.pcomp') && (!this.app.pcompToolbar?.shown || this.app.presenting || e.repeat ||
      e.defaultPrevented || document.querySelector('dialog[open],.wb-menu'))) return;
    if (e.defaultPrevented && (c.id === 'view.zoomIn' || c.id === 'view.zoomOut')) return;
    if (typing && !c.global && !(c.code && e.target.closest?.('.cm-editor'))) return;   // (code: works in a code editor too, for live coding)
    e.preventDefault();
    try { this.app.emit('command', c.id); const r = c.run(); r?.catch?.(err => this.app.log(err.message, 'error')); } catch (err) { this.app.log(err.message, 'error'); }
    return true;
  }
}
