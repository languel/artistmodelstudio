/**
 * Workbench tools for agents: the same actions a user takes, as MCP tools.
 * Exposed on window.ams, document.modelContext or navigator.modelContext (when present), and the dev relay
 * (/__ams/*) that src/mcp/mcpServer.js proxies for Claude Code and other clients.
 * Every mutating call is written to the Log in purple.
 */
import { currentEngine, assistantSettings } from './modelStore.js';
import { drawingState } from './drawingSetup.js';
import { agentTools } from './agentControls.js';
import { registerWebTools } from './webTools.js';
import { runScript, runScoreInto, SCRIPT_REFERENCE } from '../process/script.js';
import { EXERCISES } from '../process/exercises.js';
import { ROLES, STAGE_KINDS, normalizeElement } from '../process/document.js';
import { BRUSHES } from '../process/brushes.js';
import { shapePoints, polygonOf } from './shapes.js';
import { FX } from '../process/fx.js';
import { toSVG, toExcalidraw, toP5, processSheet } from '../process/exports.js';
import { toP5Min } from '../process/p5min.js';
import { sceneHtml } from '../process/page.js';
import { boardsOf, boardById, findBoard, boardDoc, marksOf, trainBoard, MAIN, BLACKBOARD } from '../process/boards.js';
import { getSource } from '../process/streams.js';
import { matches } from '../assets/assetStore.js';
import { describeRegion } from '../perception/analyze.js';
import { download } from './ui.js';
import { BRUSHES as BR, brushSource, compileBrush, saveLibraryBrush, deleteLibraryBrush, isBuiltin, registerBrush } from '../process/brushes.js';
import { allPalettes, savePalette, deletePalette, paletteFromImage, toHex, nameOf } from './palettes.js';
import { buildCommands, slashCommands, rank, contextOf } from './palette.js';
import { intentCommand } from './intents.js';
import filmsDoc from '../../docs/films.md?raw';
import { SHOW, revealScore, SessionRecorder, summarize, READ_ONLY } from './showActions.js';

const S = (properties = {}, required = []) => ({ type: 'object', properties, required });
const str = d => ({ type: 'string', description: d });
const num = d => ({ type: 'number', description: d });
const bool = d => ({ type: 'boolean', description: d });
const PRINCIPLES = `You are drawing in Artist Model Studio. The picture is a process: name your stages (analysis → concept → construction → structure → value → marks → notes), record decisions with decide(), and give every mark a short reason (why). The harness does not paint for you: brushes only realize your paths. Keep construction (guides, gestures) separate from marks. Coordinates are artboard units (origin top-left).`;

const ADD_ROLES = ['point', 'line', 'plane', 'guide', 'gesture', 'note'];
export function workbenchTools(app) {
  const doc = () => app.store.doc;
  /** Each drawing tool's path (smooth or straight): the state ` and ~ set. */
  const pathStates = () => Object.fromEntries(['line', 'plane', 'gesture', 'guide'].map(r => [r, app.defaults(r).path === 'straight' ? 'straight' : 'smooth']));
  const brushSchema = Object.fromEntries(Object.entries(BRUSHES).map(([id, b]) => [id, { roles: b.roles, doc: b.doc, params: b.params.map(p => ({ key: p.key, min: p.min, max: p.max, default: p.default, doc: p.doc })) }]));
  const png = c => c.toDataURL('image/png');
  return [
    ...agentTools(app),
    { name:'ams_select', description:'Select marks by id, ids, last, all, color or shape. Empty ids clears selection.',
      inputSchema:S({ id:str('Mark id or name'), ids:{ type:'array', items:str('Mark') } }), run:a=>{
        const refs = a.ids || (a.id ? [a.id] : []);
        const ids = resolveMarks(app,refs);
        if (refs.length && !ids.length) throw Error('No matching marks.');
        app.selectIds(ids);
        return { selected:[...app.canvas.selected] };
      } },
    ...(app.tasks ? [{ name:'ams_task', description:'Run a persistent task via the chosen Assistant. Start with goal or steps [{goal,checks}], then read status, pause, resume with guidance or stop. Checks include title, marks, hasMarks, selected, panel, hasBoard, tool.',
      inputSchema:S({action:str('start | status | list | select | pause | resume | stop'),id:str('Task id'),goal:str('Brief or numbered steps'), steps:{type:'array',items:{type:'object'}}, show:bool('Show actions'), guidance:str('Extra guidance')}),
      run:a=>{
        const t=app.tasks;
        if (!app.agentControls) {
          if (!a.action || a.action==='status') return {status:t.job?.status || 'idle'};
          throw Error('Enable Agent controls to operate Assistant tasks.');
        }
        if (a.action==='start') return t.start({goal:a.goal,steps:a.steps,show:a.show});
        if (a.action==='select') return t.select(a.id);
        if (a.action==='list') return [t.job,...t.recent].filter(Boolean).map(j=>({id:j.id,goal:j.items[0].goal,status:j.status}));
        if (a.action==='resume') return t.resume(a.guidance);
        if (a.action==='pause' || a.action==='stop') t.pause(a.action==='stop');
        return t.state();
      } }] : []),
    { name: 'ams_pi', description: 'Delegate a checklist to the local Pi browser agent. Select Pi in Assistant with Studio tools on and enable Agent controls first. Start returns immediately. Poll status or stop.',
      inputSchema: S({ action: { type: 'string', enum: ['status', 'start', 'stop'] }, tasks: { type: 'array', items: str('One concrete task'), maxItems: 12 } }),
      run: ({ action = 'status', tasks }) => {
        const status = () => !app.piRun ? { status: 'idle' } : app.agentControls
          ? structuredClone(app.piRun) : { status: app.piRun.status, index: app.piRun.index };
        if (action === 'status') return status();
        if (action === 'stop') { app.stopPi?.(); return status(); }
        if (action !== 'start' || !Array.isArray(tasks) || !tasks.length || tasks.length > 12 ||
          tasks.some(t => typeof t !== 'string' || !t.trim() || /[\r\n]/.test(t) || t.trim().startsWith('!'))) throw Error('Supply 1–12 single-line tasks');
        if (!app.agentControls || currentEngine() !== 'pi' || !assistantSettings().tools || !app.startPi) throw Error('Enable Agent controls and select Pi with Studio tools in Assistant');
        app.startPi(tasks.length === 1 ? tasks[0] : tasks.map((t, i) => (i + 1) + '. ' + t).join('\n'));
        return status();
      } },
    { name: 'ams_wb_state', description: 'Workbench state: title, artboard, stages (with element counts), active stage, tool, view, selection, reference underlay, shape settings, each tool\'s path.', inputSchema: S(), run: () => ({
      ...drawingState(app), artboard: doc().artboard,
      boards: boardsOf(doc()).map((b, i) => ({ index: i, id: b.id, title: b.title, x: b.x, y: b.y, width: b.width, height: b.height, marks: marksOf(doc(), b.id).length, main: b.main })),
      blackboard: marksOf(doc(), BLACKBOARD).length, activeBoard: app.activeBoard || MAIN, trainBoard: trainBoard(doc()),
      stages: doc().stages.map((s, i) => ({ index: i, ...s, elements: doc().elements.filter(e => e.stage === s.id).length })),
      elements: doc().elements.length, decisions: doc().decisions.length,
      activeStage: app.activeStage?.id, view: app.view.mode === 'process' ? { ...app.view, upTo: Number.isFinite(app.view.upTo) ? app.view.upTo : null } : { ...app.view, upTo: null },
      selection: [...app.canvas.selected], reference: app.reference ? { title: app.reference.title, visible: app.reference.visible } : null,
      shapes: structuredClone(app.shapes), paths: pathStates()
    }) },
    { name: 'ams_vocabulary', description: 'How to write a score: principles, the point/line/plane vocabulary, brushes with parameter ranges, roles, stage kinds, and the exercises.', inputSchema: S(), run: () => ({
      principles: PRINCIPLES, vocabulary: SCRIPT_REFERENCE, roles: ROLES, stageKinds: STAGE_KINDS, brushes: brushSchema,
      effects: Object.fromEntries(Object.entries(FX).map(([id, d]) => [id, { label: d.label, doc: d.doc, kind: d.kind, params: d.params.map(p => ({ key: p.key, min: p.min, max: p.max, default: p.default, doc: p.doc })), ...(d.stops ? { stops: 'colors or [position, color]' } : {}) }])),
      exercises: EXERCISES.map(x => ({ id: x.id, title: x.title, brief: x.brief }))
    }) },
    { name: 'ams_exercise', description: 'Get an exercise brief and its example score; optionally load and run it.', inputSchema: S({ id: str('Exercise id'), load: { type: 'boolean', description: 'Also run it on the canvas' } }, ['id']), run: (a) => {
      const x = EXERCISES.find(e => e.id === a.id);
      if (!x) throw new Error('Unknown exercise');
      if (a.load) { app.scriptPanel?.setSource(x.source); loadScore(app, x.source, 1, { kind: 'example', name: 'exercise' }, x.title); }
      return x;
    } },
    { name: 'ams_run_score', description: 'Run a score (JS in the point/line/plane vocabulary) into the active board: it replaces that board\'s marks; other boards and the blackboard stay (board(title) in the score reaches others). Use by to credit yourself (e.g. {kind:"model", name:"claude-opus-5-5"}).', inputSchema: S({ source: str('Score source'), seed: num('Seed (default 1)'), title: str('Title'), by: { type: 'object', description: '{ kind, name }' } }, ['source']), run: (a) => {
      app.scriptPanel?.setSource(a.source);
      const res = loadScore(app, a.source, a.seed ?? 1, a.by || { kind: 'model', name: 'agent' }, a.title);
      return res.error ? { error: res.error, logs: res.logs } : { stages: res.doc.stages.map(s => s.name), elements: res.doc.elements.length, decisions: res.doc.decisions.length, logs: res.logs };
    } },
    { name: 'ams_get', description: 'The process document as JSON (the whole drawing, every board), or one board (main unless board is given) as SVG (with records), Excalidraw, a p5 sketch (p5: re-runs the score with the studio runtime; p5min: a short sketch of plain p5 calls for teaching; p5code: the board\'s own code as a p5 sketch, with the studio words it uses defined in p5 and sources loaded from files), or JSON of that board alone.', inputSchema: S({ format: { type: 'string', enum: ['json', 'svg', 'excalidraw', 'p5', 'p5min', 'p5code'] }, p5: str('p5.js version for p5min: 2 (default, from Settings) or 1'), board: str('Board id or title (for one board)') }), run: (a) => {
      const f = a.format || 'json';
      const one = a.board ? boardDoc(doc(), (findBoard(doc(), a.board) || {}).id || MAIN) : boardDoc(doc(), MAIN);
      if (f === 'p5code') return app.p5CodeFor(findBoard(doc(), a.board)?.id || MAIN).then(r => (r ? { sketch: r.code, files: r.files.map(x => x.name) } : { error: 'That board has no code of its own' }));
      if (f === 'p5min') return { sketch: toP5Min(one, { version: a.p5 || app.p5Version() }) };
      return f === 'svg' ? { svg: toSVG(one) } : f === 'excalidraw' ? toExcalidraw(one) : f === 'p5' ? { sketch: toP5(one) } : a.board ? one : doc();
    } },
    { name: 'ams_set', description: 'Replace the process document (JSON).', inputSchema: S({ doc: { type: 'object' } }, ['doc']), run: (a) => { app.loadDocument(a.doc, 'agent set'); return { ok: true }; } },
    { name: 'ams_add', description: 'Add one element: role (point|line|plane|guide|gesture|note; point = a dot, line = an open stroke, plane = a closed shape you can fill; synonyms like dot, stroke, segment, shape, polygon, area, roof, trunk are understood; for a polygon give its corner points in order, or a shape triangle|diamond|pentagon|hexagon with a box), points [[x,y],...], stage id or name (default: active), brush, params, color (stroke), fill, why, text (notes), path (smooth: a curve through the points, round; straight: segments with sharp corners; with 8 or fewer points the default is straight, with more it is smooth). Or a shape instead of points: shape circle | rect | triangle | diamond | pentagon | hexagon | polygon (with sides) with box [x0, y0, x1, y1] (a plane mark; a circle has sides points, 3–64, default 12, round when smooth and a polygon when path is straight; a rectangle has round 0–1, 1 a pill, and is always straight). With board (id or title), points are relative to that board\'s top-left and the mark joins it; without, points are world units and the mark joins the board it lands on (the blackboard outside boards).', inputSchema: S({ role: str('Role'), board: str('Board id or title'), points: { type: 'array' }, stage: str('Stage id or name'), brush: str('Brush id'), params: { type: 'object' }, color: str('Color'), why: str('Reason'), text: str('Note text'), note: { type: 'object', description: 'Note layout: width, size, font, style' }, path: str('smooth | straight'), shape: str('circle | rect'), box: { type: 'array' }, repeat: { type: 'object', description: '{count, dx, dy}: add count copies, each moved by dx, dy from the last (a row: dx 300; a column: dy 300)' }, sides: num('Circle sides (default 12)'), round: num('Rectangle roundness 0–1 (default 0)'), by: { type: 'object' } }, []), run: (a) => {
      const st = doc().stages.find(s => s.id === a.stage || s.name === a.stage) || app.activeStage;
      // Good assumptions beat refusals: a model that says "shape" or leaves the geometry out gets a sensible one (and is told what was assumed).
      let assumed = '';
      { const poly = a.shape && polygonOf(a.shape, a.sides); if (poly) { a.shape = poly.shape; a.sides = poly.sides; a.path = poly.path; } }   // (triangle, diamond, pentagon…: a circle with straight sides)
      if (a.shape) a.shape = ({ box: 'rect', square: 'rect', rectangle: 'rect', oval: 'circle', ellipse: 'circle', round: 'circle', dot: 'circle' })[String(a.shape).toLowerCase()] || a.shape;
      const ROLE = { shape: 'rect', rectangle: 'rect', square: 'rect', box: 'rect', circle: 'circle', ellipse: 'circle', oval: 'circle', plane: null, dot: 'point', spot: 'point', marker: 'point', bead: 'point', polyline: 'line', path: 'line', stroke: 'line', curve: 'line', segment: 'line', edge: 'line', outline: 'line', branch: 'line', ray: 'line', wire: 'line', polygon: null, area: null, region: null, blob: null, surface: null, face: null, fill: null, wall: 'rect', door: 'rect', window: 'rect', trunk: 'rect', roof: 'triangle', triangle: 'triangle' };
      if (a.role && !ADD_ROLES.includes(a.role) && a.role in ROLE) { const r = ROLE[a.role]; if (r === 'triangle') { a.shape ||= 'circle'; a.sides ||= 3; a.path ||= 'straight'; a.role = 'plane'; } else if (r === 'circle' || r === 'rect') { a.shape ||= r; a.role = 'plane'; } else a.role = r || 'plane'; }
      if (!a.points && (a.point || a.at || a.position)) a.points = [a.point || a.at || a.position];
      if (!a.shape && !Array.isArray(a.points) && (!a.role || a.role === 'plane')) { a.shape = 'rect'; a.role = 'plane'; if (!Array.isArray(a.box)) { a.box = [400, 400, 600, 600]; assumed = 'a 200×200 rectangle in the middle (give shape and box to choose)'; } }
      if (a.role === 'point' && !Array.isArray(a.points)) { a.points = [[500, 500]]; assumed = 'a point in the middle'; }
      if (a.shape && !Array.isArray(a.box)) { a.box = [400, 400, 600, 600]; assumed = `a 200×200 ${a.shape} in the middle (give box to place it)`; }
      if (a.shape && !['circle', 'rect'].includes(a.shape) && Array.isArray(a.points)) delete a.shape;   // ("shape: line" with points: it is just points)
      for (const k of ['color', 'fill']) if (/^#?r{1,2}g{1,2}b{1,2}$/i.test(String(a[k] || ''))) delete a[k];   // (a placeholder copied from a prompt)
      if (a.shape) {
        if (!['circle', 'rect'].includes(a.shape)) throw new Error('shape is circle or rect');
        if (!Array.isArray(a.box) || a.box.length !== 4 || a.box.some(v => !Number.isFinite(+v))) throw new Error('A shape needs box [x0, y0, x1, y1]');
        const [bx0, by0, bx1, by1] = a.box.map(Number);
        if (a.role && a.role !== 'plane') throw new Error(`A ${a.shape} is a plane: leave role out or use "plane" (you gave "${a.role}")`);
        a.role = 'plane';
        a.points = shapePoints(a.shape, Math.min(bx0, bx1), Math.min(by0, by1), Math.max(bx0, bx1), Math.max(by0, by1), { sides: a.sides, round: a.round }).map(([x, y]) => [x, y]);
        if (a.shape === 'rect') a.path = 'straight';
      } else if (!Array.isArray(a.points)) throw new Error('ams_add needs points [[x, y], ...], or a shape (circle | rect | triangle | diamond | pentagon | hexagon) with a box [x0, y0, x1, y1]. For a circle: {shape: "circle", box: [x0, y0, x1, y1]}');
      if (!ADD_ROLES.includes(a.role)) throw new Error(`role must be one of ${ADD_ROLES.join(', ')}${a.role ? ` (you gave "${a.role}")` : ''}. For a circle or rectangle use shape + box`);
      a.points = normalizePoints(a.points);
      // (a few points are corners, not a curve to run through: a roof given as three points is a triangle, not a blob; smooth is for many points or when asked)
      if (!a.path && !a.shape && (a.role === 'plane' || a.role === 'line') && a.points.length <= 8) { a.path = 'straight'; assumed ||= 'straight segments between your points (few points are corners); give path "smooth" for a curve through them'; }
      // Marks that cannot be seen are refused with the way out, rather than added invisibly.
      const need = { point: 1, line: 2, plane: 3 }[a.role] || 1;
      if (a.points.length < need) throw new Error(`A ${a.role} needs at least ${need} point${need > 1 ? 's' : ''} (you gave ${a.points.length})${a.role === 'line' && a.points.length === 1 ? '. For a single dot use role "point"; for a circle use {shape: "circle", box: [x0, y0, x1, y1]}' : ''}`);
      if (a.points.some(p => !p.slice(0, 2).every(Number.isFinite))) throw new Error('Every point is [x, y] with numbers');
      for (const k of ['color', 'fill']) if (a[k] != null && a[k] !== '') { const hex = toHex(String(a[k])); if (!hex) throw new Error(`${k}: “${a[k]}” is not a color. Use #rrggbb or a name like red, tan, dark blue`); a[k] = hex; }
      const known = new Set(['role', 'board', 'points', 'stage', 'brush', 'params', 'color', 'why', 'text', 'note', 'path', 'shape', 'box', 'sides', 'round', 'by', 'fill', 'narrate', 'repeat', 'point', 'at', 'position']);
      const ignored = Object.keys(a).filter(k => !known.has(k));
      const bd = a.board ? findBoard(doc(), a.board) : null;
      if (a.board && !bd) throw new Error(`No board “${a.board}” (ams_board lists them)`);
      const ox = bd?.x || 0, oy = bd?.y || 0;
      const el = app.store.addElement({ role: a.role, stage: st.id, ...(bd ? { board: bd.main ? undefined : bd.id } : {}), points: a.points.map((p, i) => [p[0] + ox, p[1] + oy, p[2] ?? i * 16, p[3] ?? 0.5]), realize: a.brush ? { brush: a.brush, params: a.params || {} } : undefined, color: a.color, ...(a.fill ? { fill: a.fill } : {}), why: a.why, text: a.text, ...(a.role === 'note' ? { note: a.note } : {}), ...(a.path === 'straight' ? { path: 'straight' } : {}), by: a.by || { kind: 'model', name: 'agent' } }, { by: 'agent' });
      const ids = [el.id];
      const rep = a.repeat && Number(a.repeat.count) > 1 ? a.repeat : null;
      if (rep) {
        const n = Math.min(24, Math.floor(Number(rep.count))), dx = Number(rep.dx) || 0, dy = Number(rep.dy) || 0;
        for (let i = 1; i < n; i++) {
          const c = app.store.addElement({ role: el.role, stage: el.stage, ...(el.board ? { board: el.board } : {}), points: el.points.map(([x, y, ...r]) => [x + dx * i, y + dy * i, ...r]), realize: el.realize, color: el.color, ...(el.fill ? { fill: el.fill } : {}), why: el.why, text: el.text, ...(el.path ? { path: el.path } : {}), by: el.by }, { by: 'agent' });
          ids.push(c.id);
        }
      }
      const xs = el.points.map(p => p[0]), ys = el.points.map(p => p[1]);
      return { id: el.id, ...(ids.length > 1 ? { ids } : {}), stage: st.name, role: el.role, points: el.points.length, box: [Math.round(Math.min(...xs)), Math.round(Math.min(...ys)), Math.round(Math.max(...xs)), Math.round(Math.max(...ys))], fill: el.fill ?? null, color: el.color ?? null, ...(ignored.length ? { ignored: `not used: ${ignored.join(', ')}` } : {}), ...(assumed ? { assumed } : {}) };
    } },
    { name: 'ams_update', description: 'Change an element: any of stage, role, color (its stroke), fill, strokeWidth (the outline of a plane), opacity (0..1), blend, label, hidden, locked, why, text, path (straight, or null for smooth), realize {brush, params}, points.', inputSchema: S({ id: str('Element id'), ids: { type: 'array', items: { type: 'string' } }, patch: { type: 'object' } }, ['patch']), run: (a) => { const want = a.ids || [a.id]; const ids = want[0] ? resolveMarks(app, want) : []; if (!want[0] || !a.patch) throw new Error('ams_update needs id (or ids) and patch {fill, color, opacity, …}');
      const missing = ids.length ? [] : want.map(String);
      if (missing.length) { const have = doc().elements.slice(-12).map(e => e.id); throw new Error(`No mark matches ${missing.join(', ')}. Say an id, or selected, all, circle, square, line, point, a color, a label. Marks here: ${have.length ? have.join(', ') : 'none yet (ams_add makes one)'}`); } return { ok: ids.every(id => Boolean(app.store.updateElement(id, a.patch, 'agent edit', { by: 'agent' }))), marks: ids.length }; } },
    { name: 'ams_write_code', description: 'Have the Code model (Settings › Model › Code model; else the assistant\'s own model) write a program in the studio\'s language from a plain description and run it on a board: loops, grids, scatters, rings, patterns that read a source picture, anything with many marks. It repairs its own mistakes (up to two tries) and gives back whether it ran, how many marks it drew, and the code. board: an id or title (made if new); default the active board. It replaces what that board\'s code drew before.', inputSchema: S({ request: str('What the program should draw, in plain words (name the source picture if it should read one)'), board: str('Board id or title') }, ['request']), run: async (a) => {
      if (!a.request) throw new Error('ams_write_code needs request: what the program should draw');
      const { writeCode } = await import('./codeWriter.js');
      const r = await writeCode(app, { request: String(a.request), board: a.board || null, onStatus: s => app.log(s) });
      return { ok: r.ok, marks: r.marks, tries: r.tries, ...(r.error ? { error: r.error } : {}), model: `${r.engine}${r.model ? `: ${r.model}` : ''}`, ms: r.ms, code: r.code.length > 1800 ? `${r.code.slice(0, 1800)}…` : r.code };
    } },
    { name: 'ams_transform', description: 'Move, scale or rotate marks: ids (or id; with neither, the selection), move [dx, dy] in page units (x right, y down; the page is 1000 by 1000), scale (a number, or [sx, sy]: 1 is the same size, 1.5 half again bigger, 2 double, 0.5 half the size) and rotate (degrees) about the middle of the marks. Gives the new box. Use this instead of rewriting points.', inputSchema: S({ ids: { type: 'array', items: { type: 'string' } }, id: str('One element'), move: { type: 'array', items: { type: 'number' } }, scale: { description: 'A number, or [sx, sy]' }, rotate: num('Degrees, clockwise') }, []), run: (a) => {
      const ids = (a.ids || a.id) ? resolveMarks(app, a.ids || a.id) : [...app.canvas.selected];
      const mv = a.move ? a.move.map(Number) : [Number(a.dx || 0), Number(a.dy || 0)];
      const sc = Array.isArray(a.scale) ? a.scale.map(Number) : a.scale != null ? [Number(a.scale), Number(a.scale)] : [1, 1];
      const rot = (Number(a.rotate) || 0) * Math.PI / 180;
      if (!ids.length) throw new Error('Nothing to transform: give ids or select something');
      if (![...mv, ...sc, rot].every(Number.isFinite)) throw new Error('move is [dx, dy], scale is a number or [sx, sy], rotate is degrees');
      const hit = doc().elements.filter(e => ids.includes(e.id));
      if (!hit.length) throw new Error(`No such marks: ${ids.join(', ')}`);
      const all = hit.flatMap(e => e.points), cx = (Math.min(...all.map(p => p[0])) + Math.max(...all.map(p => p[0]))) / 2, cy = (Math.min(...all.map(p => p[1])) + Math.max(...all.map(p => p[1]))) / 2;
      const cos = Math.cos(rot), sin = Math.sin(rot);
      app.store.change('transform', d => {
        for (const e of d.elements) if (ids.includes(e.id)) e.points = e.points.map(([x, y, ...rest]) => { const px = (x - cx) * sc[0], py = (y - cy) * sc[1]; return [cx + px * cos - py * sin + mv[0], cy + px * sin + py * cos + mv[1], ...rest].map((v, i) => (i < 2 ? Math.round(v * 100) / 100 : v)); });
      });
      const now = doc().elements.filter(e => ids.includes(e.id)).flatMap(e => e.points);
      return { ok: true, marks: hit.length, box: [Math.round(Math.min(...now.map(p => p[0]))), Math.round(Math.min(...now.map(p => p[1]))), Math.round(Math.max(...now.map(p => p[0]))), Math.round(Math.max(...now.map(p => p[1])))] };
    } },
    { name: 'ams_delete', description: 'Delete elements.', inputSchema: S({ ids: { type: 'array', items: { type: 'string' } }, id: str('One element (or ids); with neither, the selection') }, []), run: (a) => { const ids = (a.ids || a.id) ? resolveMarks(app, a.ids || a.id) : [...app.canvas.selected]; if (!ids.length) throw new Error('ams_delete needs ids ["el_…"] (or select something)'); app.store.removeElements(ids, { by: 'agent' }); return { ok: true, deleted: ids.length }; } },
    { name: 'ams_output', description: 'Outputs: send a board somewhere, live. pin {board}: a window-like overlay that stays on the screen while the canvas moves (again: unpin). window {board, borderless?}: a window of its own (for another display or a projector; the pop-up needs a click in the studio; click the window for full screen, which hides the title and address bars; borderless: a picture-in-picture window, Chrome, no address bar). stop {board?}: end its outputs (all when no board). list. An output does not change the play state of a board: a board that is not playing is set to play once (like its play button), a paused one stays paused; a playing board keeps running off screen. A board is a layer too: ams_board update {id, patch: {opacity, blend}}; later boards are above earlier ones.', inputSchema: S({ action: { type: 'string', enum: ['list', 'pin', 'window', 'stop'] }, board: str('Board id or title'), borderless: { type: 'boolean', description: 'window: a picture-in-picture window (Chrome), no address bar' } }, ['action']), run: async a => {
      const O = app.outputs;
      if (a.action === 'list') return { outputs: O.list() };
      const b = a.board ? findBoard(doc(), a.board) : null;
      if (a.action === 'stop') { for (const o of O.list().filter(o => !b || o.board === b.id)) O.close(o.key); return { ok: true, outputs: O.list() }; }
      if (!b) throw new Error(`No board “${a.board}”`);
      if (a.action === 'pin') { O.pin(b.id); return { ok: true, outputs: O.list() }; }
      await O.openWindow(b.id, { borderless: Boolean(a.borderless) });
      return { ok: true, outputs: O.list() };
    } },
    { name: 'ams_stage', description: 'Stages: add {name, kind}, update {id, patch}, move {id, delta}, delete {id}, activate {id}.', inputSchema: S({ action: { type: 'string', enum: ['add', 'update', 'move', 'delete', 'activate'] }, id: str('Stage id or name'), name: str(''), kind: str(STAGE_KINDS.join(' | ')), patch: { type: 'object' }, delta: num('±1') }, ['action']), run: (a) => {
      const st = doc().stages.find(s => s.id === a.id || s.name === a.id);
      if (a.action === 'add') { const s = app.store.addStage({ name: a.name || 'Stage', kind: a.kind || 'marks' }); app.setActiveStage(s.id); return s; }
      if (!st) throw new Error('Stage not found');
      if (a.action === 'update') app.store.updateStage(st.id, a.patch || {});
      if (a.action === 'move') app.store.moveStage(st.id, a.delta || 1);
      if (a.action === 'delete') app.store.removeStage(st.id);
      if (a.action === 'activate') app.setActiveStage(st.id);
      return { ok: true };
    } },
    { name: 'ams_decide', description: 'Record a decision: question, options, chosen, why (in the active stage unless stage is given).', inputSchema: S({ question: str(''), options: { type: 'array', items: { type: 'string' } }, chosen: str(''), why: str(''), stage: str('') }, ['question', 'chosen']), run: (a) => {
      const st = doc().stages.find(s => s.id === a.stage || s.name === a.stage) || app.activeStage;
      return app.store.addDecision({ question: a.question, options: a.options || [], chosen: a.chosen, why: a.why || '', stage: st.id, by: { kind: 'model', name: 'agent' } }, { by: 'agent' });
    } },
    { name: 'ams_view', description: 'View: mode picture|process, upTo stage index (null = all), fit, tool (select | direct | hand | manipulate | laser | board | point | line | gesture | guide | plane | circle | rect | note | brush | sculpt), cycle (select | line | plane | brush | sculpt: step through that stack, like Shift+V, Shift+1, Shift+2, Shift+B, Shift+S), select ids.', inputSchema: S({ mode: str('picture | process'), upTo: { type: ['number', 'null'] }, fit: { type: 'boolean' }, tool: str(''), cycle: str('select | line | plane | brush | sculpt'), select: { type: 'array', items: { type: 'string' } } }), run: (a) => {
      if (a.mode) app.setViewMode(a.mode);
      if ('upTo' in a) app.setUpTo(a.upTo === null ? Infinity : a.upTo);
      if (a.fit) app.canvas.fit(60, app.activeBoard);
      if (a.tool) app.setTool(a.tool);
      if (a.cycle) { if (!['select', 'line', 'plane', 'brush', 'sculpt'].includes(a.cycle)) throw new Error('cycle is select, line, plane, brush or sculpt'); app.cycleStack(a.cycle); }
      if (a.select) app.selectIds(a.select);
      return { ok: true, tool: app.tool };
    } },
    { name: 'ams_snapshot', description: 'PNG of a board (the main one unless board is given), picture or process view, optionally up to a stage.', inputSchema: S({ mode: str('picture | process'), scale: num('Scale (default 0.6)'), upTo: num('Stage index'), board: str('Board id or title') }), run: (a) => {
      const prev = app.canvas.upTo;
      if (a.upTo !== undefined) app.canvas.upTo = a.upTo;
      const image = png(app.canvas.snapshot(a.mode || app.view.mode, a.scale || 0.6, (a.board && findBoard(doc(), a.board)?.id) || MAIN));
      app.canvas.upTo = prev;
      return { image };
    } },
    { name: 'ams_process_sheet', description: 'PNG process sheet of a board (main unless given): each stage built up, plus decisions.', inputSchema: S({ board: str('Board id or title') }), run: (a) => ({ image: png(processSheet(boardDoc(doc(), (a.board && findBoard(doc(), a.board)?.id) || MAIN))) }) },
    { name: 'ams_active_brush', description: 'Get or set the brush for future strokes. Use {action:"set",id:"pen",stroke:"red",activate:true} for a red Pen. Ink is a separate pressure brush. Slot and keep use n (1–9).',
      inputSchema: S({ action: { type: 'string', enum: ['get', 'set', 'slot', 'keep', 'tool'] }, id: str('Brush id'), params: { type: 'object' },
        stroke: str('Stroke color name or hex'), activate: bool('Switch to the Brush tool'), n: num('Slot 1–9') }, ['action']), run: (a) => {
      if (!['get', 'set', 'slot', 'keep', 'tool'].includes(a.action)) throw Error('Unknown brush action. Use get, set, tool, slot or keep.');
      if (a.action === 'set') {
        const id = a.id && Object.hasOwn(BRUSHES, a.id) ? a.id : a.id?.toLowerCase();
        if (id !== undefined && !Object.hasOwn(BRUSHES, id)) throw Error('Unknown brush “' + a.id + '”');
        const color = a.stroke ?? a.color;
        const stroke = toHex(color);
        if (color !== undefined && (typeof stroke !== 'string' || !stroke.startsWith('#'))) throw Error('Unknown stroke color “' + color + '”');
        if (!id && !a.params && !stroke && !a.activate) throw Error('Specify id, stroke, params or activate.');
        if (a.params?.color || a.params?.stroke) throw Error('Use stroke at the top level for brush color.');
        if (id || a.params) app.setBrush({ id, params: a.params });
        if (a.activate) app.setTool('brush');
        if (stroke) {
          app.canvas.select([]);
          app.setPaint('stroke', stroke);
          if (app.defaults('brush').color !== stroke) throw Error('Stroke color did not change.');
        }
      }
      if (a.action === 'slot') app.useSlot(a.n);
      if (a.action === 'keep') app.keepSlot(a.n);
      if (a.action === 'tool') app.setTool('brush');
      return { ...drawingState(app), active: app.brush.id, params: app.brush.params[app.brush.id] || {}, slots: app.slots };
    } },
    { name: 'ams_shape', description: 'Settings of the shape tools (Circle and Rectangle under Plane; right-click the tool): get; set {tool: circle | rect, sides (circle, 3–48), round (rect, 0 square to 1 a pill)}. They apply to the next shapes drawn by hand; ams_add shape takes its own.', inputSchema: S({ action: { type: 'string', enum: ['get', 'set'] }, tool: str('circle | rect'), sides: num('Circle sides'), round: num('Rectangle roundness 0–1') }, ['action']), run: (a) => {
      if (a.action === 'set') {
        if (!['circle', 'rect'].includes(a.tool)) throw new Error('tool is circle or rect');
        if (a.tool === 'circle' && a.sides !== undefined) app.setShape('circle', { sides: Math.max(3, Math.min(48, Math.round(a.sides))) });
        if (a.tool === 'rect' && a.round !== undefined) app.setShape('rect', { round: Math.max(0, Math.min(1, a.round)) });
      }
      return { shapes: structuredClone(app.shapes) };
    } },
    { name: 'ams_path', description: 'Smooth or straight, as the ` (straight) and ~ (smooth) keys do: with a drawing tool (line, plane, circle, gesture, guide, brush) it is the tool\'s state, kept for the next strokes (the stroke being drawn takes it too); with Select or Direct it changes the selected marks. get returns each tool\'s path.', inputSchema: S({ action: { type: 'string', enum: ['get', 'set'] }, to: str('smooth | straight') }, ['action']), run: (a) => {
      if (a.action === 'set') { if (!['smooth', 'straight'].includes(a.to)) throw new Error('to is smooth or straight'); app.setPathChoice(a.to); }
      return { tool: app.tool, paths: pathStates() };
    } },
    { name: 'ams_grid', description: 'The grid: read it (no arguments) or set show (off | paper | everywhere), style (lines | dots), spacing (artboard units, whole numbers), subdivisions, color (any color, transparent, or hex with opacity), snap (marks snap to it), snapMode (points | increments | objects). A person gets these with Ctrl+Shift+right-click, which also sets the paper and workspace colors (ams_board update ground, ams_ui background).', inputSchema: S({ show: str('off | paper | everywhere'), style: str('lines | dots'), spacing: { type: 'number' }, subdivisions: { type: 'number' }, color: str('Grid color'), snap: { type: 'boolean' }, snapMode: str('points | increments | objects') }), run: (a) => {
      const patch = {};
      if (a.show) patch.show = a.show;
      if (a.style) patch.style = a.style;
      if (a.spacing != null) patch.spacing = Math.max(5, Math.round(Number(a.spacing)) || 100);
      if (a.subdivisions != null) patch.subdivisions = Math.max(1, Math.round(Number(a.subdivisions)) || 1);
      if (a.color) patch.color = a.color;
      if (a.snap != null) patch.snap = Boolean(a.snap);
      if (a.snapMode) patch.snapMode = a.snapMode;
      if (Object.keys(patch).length) app.canvas.setGrid(patch);
      const g = app.canvas.grid;
      return { show: g.show, style: g.style, spacing: g.spacing, subdivisions: g.subdivisions, color: g.color, snap: g.snap, snapMode: g.snapMode };
    } },
    { name: 'ams_snap', description: 'Snap marks to the grid (one undo step). mode: points (every point to the nearest grid point), tidy (points, then repeated points merged and points on straight runs dropped), topleft or center (the whole mark moves so that corner or its center lands on the grid). step: grid multiples (1 = the finest grid lines; 2, 4… quantize coarser).', inputSchema: S({ ids: { type: 'array', items: { type: 'string' } }, mode: { type: 'string', enum: ['points', 'tidy', 'topleft', 'center'] }, step: num('Grid multiple (default 1)') }, ['ids', 'mode']), run: (a) => {
      const q = app.canvas.gridSteps().snap * (a.step || 1);
      return { changed: app.store.snapMarks(a.ids, a.mode, q, { by: 'agent' }), step: q };
    } },
    { name: 'ams_ui', description: 'Show or hide parts of the interface, for a clean view of just the drawing: tools, view (the right island with the menu), zoom, panels, or all (zen mode, Alt+Z for a person: all false hides everything, leaving only the canvas); perf shows the performance readout. Omit everything to read the state (it includes the last canvas redraw in ms).', inputSchema: S({ background: str('Workspace background: a color, transparent, or default'), perf: { type: 'boolean' }, all: { type: 'boolean' }, tools: { type: 'boolean' }, view: { type: 'boolean' }, zoom: { type: 'boolean' }, panels: { type: 'boolean' } }), run: (a) => {
      const patch = Object.fromEntries(['all', 'tools', 'view', 'zoom', 'panels'].filter(k => k in a).map(k => [k, Boolean(a[k])]));
      if (Object.keys(patch).length) app.setUI(patch);
      if ('perf' in a) app.togglePerf(Boolean(a.perf));
      if (a.background) app.setBackground(a.background);
      return { ui: app.ui || { tools: true, view: true, zoom: true, panels: true }, perf: Boolean(app.perfOn), redrawMs: app.canvas.stats ? +app.canvas.stats.draw.toFixed(2) : null, marks: app.store.doc.elements.length };
    } },
    { name: 'ams_scene', description: 'Scenes: a project holds several drawings, each with its boards, undo, History and Timeline (assets and brushes are shared). list; new {title?, doc?} (an empty drawing, or a copy of a process document) and open it; open {id}; duplicate; delete {id} (not the last; its drawing is gone unless saved to Assets); move {id, delta}; get {id} (another scene\'s document without opening it).', inputSchema: S({ action: { type: 'string', enum: ['list', 'new', 'open', 'duplicate', 'delete', 'move', 'get'] }, id: str('Scene id or title'), title: str(''), doc: { type: 'object' }, delta: num('±1') }, ['action']), run: async (a) => {
      const Sc = app.scenes;
      if (!['list', 'new', 'open', 'duplicate', 'delete', 'move', 'get'].includes(a.action)) throw Error('Unknown scene action. Use new to create a scene.');
      const find = k => Sc.all.find(s => s.id === k || String(s.title).toLowerCase() === String(k || '').toLowerCase());
      const list = () => ({ scenes: Sc.all.map((s, i) => ({ index: i, id: s.id, title: s.title, open: s.id === Sc.list.active })) });
      if (a.action === 'list') return list();
      if (a.action === 'new') {
        const id = await Sc.create({ doc: a.doc || null, title: a.title || null });
        if (!id || Sc.list.active !== id) throw Error('Could not open a new scene. Another scene change may be in progress.');
        return { ...list(), id, title: doc().title };
      }
      if (a.action === 'duplicate') { await Sc.duplicate(); return list(); }
      const s = find(a.id);
      if (!s) throw new Error(`No scene “${a.id}”`);
      if (a.action === 'open') await Sc.switchTo(s.id);
      if (a.action === 'delete') await Sc.remove(s.id);
      if (a.action === 'move') Sc.move(s.id, a.delta || 1);
      if (a.action === 'get') return await Sc.docOf(s.id);
      return list();
    } },
    { name: 'ams_page', description: 'The drawing as a page (self-contained HTML): every board with marks or text as a section (title, picture, process view, replay, its text in Markdown), after an intro. Set a board\'s text with ams_board update {patch: {text}}; the intro with intro here (kept in the drawing). download: true also saves the file.', inputSchema: S({ intro: str('Markdown before the boards (kept)'), title: str('Page title (default: the drawing\'s)'), boards: { type: 'array', items: { type: 'string' }, description: 'Board ids or titles, in order (default: all with marks or text)' }, download: { type: 'boolean' } }), run: async (a) => {
      if (a.intro !== undefined) app.store.change('page intro', d => { d.meta = { ...(d.meta || {}), intro: a.intro }; }, { by: 'agent' });
      const ids = a.boards ? a.boards.map(k => findBoard(doc(), k)?.id).filter(Boolean) : null;
      const html = await app.pageHtml({ title: a.title || doc().title, boards: ids });
      if (a.download) download(html, `${String(a.title || doc().title || 'page').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`, 'text/html');
      return { html, bytes: html.length };
    } },
    { name: 'ams_board', description: 'Boards (artboards; the main one is the drawing\'s artboard at the origin). list; add {title, width, height, x?, y?, ground?} (placed right of the others unless x, y); update {id, patch: {title, width, height, x, y, ground (paper; any color, transparent, or 8-digit hex with opacity), hideLabel (no title above the board), opacity (0 to 1: the board as a layer), blend (normal | multiply | screen | overlay | darken | lighten | difference | exclusion | add: how it mixes with what is under it; later boards are above earlier ones), hideBorder (no shadow or frame line: with both on the board is only structure and draws just its marks), locked, hidden, kind, code, mask (crop its marks to the board), maskWith {source | board, mode: luma | alpha, invert, feather, fx}, fx [post effects on its picture], sourceFx [on the source under it]}} (effects and masks are opt-in; ams_vocabulary lists the effects) (moving a board moves its marks; kind: drawing | markdown | html | p5 | three, with code its source: Markdown with math, Mermaid, callouts and [[links]], an HTML page, a p5 sketch with window.ams, or a three.js sketch: an ES module that imports \'three\' and addons, with ams.width and ams.height); move {id, delta} in the sequence; delete {id, deleteMarks?} (marks go to the blackboard unless deleteMarks); go {id} (make active and fit the view); select {id} (show board handles); train {id} (the board models learn from); assign {id, ids} (put marks on a board; id "_" is the blackboard); code {id, source} (the board\'s own score: runs with the board as its artboard, fractions of the board, and replaces the marks its last run made; kept on the board, shown on the page). Scores use board(title) to draw on a board.', inputSchema: S({ action: { type: 'string', enum: ['list', 'add', 'update', 'move', 'delete', 'go', 'select', 'train', 'assign', 'code'] }, id: str('Board id or title'), source: str('Code (action code)'), title: str(''), width: num(''), height: num(''), x: num(''), y: num(''), ground: str(''), patch: { type: 'object' }, delta: num('±1'), deleteMarks: { type: 'boolean' }, ids: { type: 'array', items: { type: 'string' } } }, ['action']), run: (a) => {
      const list = () => boardsOf(doc()).map((b, i) => ({ index: i, id: b.id, title: b.title, x: b.x, y: b.y, width: b.width, height: b.height, ground: b.ground, marks: marksOf(doc(), b.id).length, main: b.main, train: trainBoard(doc()) === b.id }));
      if (a.action === 'list') return { boards: list(), blackboard: marksOf(doc(), BLACKBOARD).length, active: app.activeBoard || MAIN };
      if (a.action === 'add') { const b = app.store.addBoard({ title: a.title, width: a.width, height: a.height, x: a.x, y: a.y, ground: a.ground }, { by: 'agent' }); return b; }
      if (a.action === 'assign' && a.id === BLACKBOARD) { app.store.assignBoard(a.ids || [], BLACKBOARD, { by: 'agent' }); return { ok: true }; }
      const b = findBoard(doc(), a.id);
      if (!b) throw new Error(`No board “${a.id}”`);
      if (a.action === 'update') app.store.updateBoard(b.id, a.patch || {}, { by: 'agent' });
      if (a.action === 'move') app.store.moveBoard(b.id, a.delta || 1, { by: 'agent' });
      if (a.action === 'delete') app.store.removeBoard(b.id, { deleteMarks: Boolean(a.deleteMarks) }, { by: 'agent' });
      if (!['update','move','delete','go','select','train','assign','code'].includes(a.action)) throw Error('Unknown board action.');
      if (a.action === 'go') app.goToBoard(b.id);
      if (a.action === 'select') { app.setTool('select');app.canvas.selectBoard(b.id);app.canvas.invalidate(); }
      if (a.action === 'train') app.store.setTrainBoard(b.id, { by: 'agent' });
      if (a.action === 'assign') app.store.assignBoard(a.ids || [], b.id, { by: 'agent' });
      if (a.action === 'code') { const r = app.store.runBoardCode(b.id, a.source || '', runScript, { by: 'agent' }); if (r.error) return { error: r.error, line: r.line }; return { ok: true, marks: r.marks, logs: r.logs }; }
      return { ok: true, boards: list() };
    } },
    { name: 'ams_source', description: 'Sources: the project\'s streams (camera, microphone, images and videos from Assets), read from code by name: source(\'cam\') gives a sampler (.level and .bands(n) for a microphone; kind sound is the Timeline\'s sound at the playhead: .level, .bands(n), .onset, .bass, .mid, .treble, .centroid; .color(x, y), .value(x, y), .pose, .hands, .mask(x, y), .frame; fractions of the board), fit(\'cam\', { shapes, live }) redraws it as plane marks. list; add {kind: camera | mic | sound | asset, assetId?, name?, sampling?, interval?}; remove {name}; update {name, sampling: continuous | interval | hold, interval (s), rename}; sample {name, points: [[x, y]…] (fractions), landmarks?: [pose, hands, mask]} (colors and values there, and landmarks when asked; they may take a moment the first time); frame {name} (PNG of the current frame); show {name, board?, opacity?} under a board (name "" hides it); follow {board, on} (the board\'s code re-runs on each new frame of the sources it reads).', inputSchema: S({ action: { type: 'string', enum: ['list', 'add', 'remove', 'update', 'sample', 'frame', 'show', 'follow'] }, name: str('Source name'), kind: str('camera | mic | asset'), assetId: str('Asset id'), sampling: str('continuous | interval | hold'), interval: num('Seconds between samples (interval)'), rename: str('New name'), points: { type: 'array' }, landmarks: { type: 'array', items: { type: 'string' } }, board: str('Board id or title'), opacity: num('0..1'), on: { type: 'boolean' } }, ['action']), run: async (a) => {
      const S = app.sources;
      if (a.action === 'list') return { sources: S.list.map(d => ({ ...d, ready: Boolean(S.entries.get(d.name)?.data), frame: S.entries.get(d.name)?.version || 0 })) };
      if (a.action === 'add' && a.url) return { name: await app.addSourceUrl(a.url) };   // an address (a video or picture, or a Wikipedia / Commons File: page): streamed
      if (a.action === 'add') return { name: await S.add({ kind: a.kind || 'camera', assetId: a.assetId, name: a.name, sampling: a.sampling, interval: a.interval }) };
      const boardId = () => (a.board ? findBoard(doc(), a.board)?.id : null) || app.activeBoard || MAIN;
      if (a.action === 'follow') { app.setBoardFollow(boardId(), a.on !== false); return { ok: true }; }
      if (a.action === 'show') { app.setBoardSource(boardId(), a.name || null, a.opacity); return { ok: true }; }
      if (!S.def(a.name)) throw new Error(`No source “${a.name}” (have: ${S.list.map(d => d.name).join(', ') || 'none'})`);
      if (a.action === 'remove') { S.remove(a.name); return { ok: true }; }
      if (a.action === 'update') { if (a.sampling || a.interval) S.update(a.name, { ...(a.sampling ? { sampling: a.sampling } : {}), ...(a.interval ? { interval: a.interval } : {}) }); if (a.rename) S.rename(a.name, a.rename); return { ok: true }; }
      const b = boardById(doc(), boardId());
      const s = getSource(a.name, { x: b.x, y: b.y, width: b.width, height: b.height });
      if (a.action === 'sample') {
        const want = a.landmarks || [];
        if (want.length) { if (want.includes('pose')) s.pose; if (want.includes('hands')) s.hands; if (want.includes('mask')) s.mask(0.5, 0.5); for (let i = 0; i < 40 && want.some(k => !S.entries.get(a.name)?.landmarks[k]); i++) await new Promise(r => setTimeout(r, 250)); }
        const t = getSource(a.name, { x: b.x, y: b.y, width: b.width, height: b.height });
        return { frame: t.frame, width: t.width, height: t.height, samples: (a.points || [[0.5, 0.5]]).map(([x, y]) => ({ x, y, color: t.color(x, y), value: +t.value(x, y).toFixed(3), ...(want.includes('mask') ? { mask: +t.mask(x, y).toFixed(3) } : {}) })), ...(want.includes('pose') ? { pose: t.pose.map(p => p.map(q => [+q.x.toFixed(3), +q.y.toFixed(3), +(q.v ?? 1).toFixed(2)])) } : {}), ...(want.includes('hands') ? { hands: t.hands.map(p => p.map(q => [+q.x.toFixed(3), +q.y.toFixed(3)])) } : {}) };
      }
      if (a.action === 'frame') { const img = S.view(a.name); if (!img) throw new Error('No frame yet'); const c = document.createElement('canvas'); const k = Math.min(1, 640 / Math.max(img.width, img.height)); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return { image: png(c) }; }
      throw new Error(`Unknown action ${a.action}`);
    } },
    { name: 'ams_diagnostics', description: 'The flight recorder: one line per 2 s for the last minutes (visibility, frames the browser gave the page, canvas redraws, heap MB, source samples, detections, live runs, event-loop lag, long tasks) and page events (hidden, shown, frozen, resumed, errors). A page frozen while visible shows vis v with raf 0.', inputSchema: S({ minutes: num('How far back (default 30)') }), run: (a) => ({ log: app.diagnostics?.(a.minutes || 30) || '' }) },
    { name: 'ams_save', description: 'Save the drawing (image + process) to Assets.', inputSchema: S({ title: str('') }), run: async (a) => {
      if (a.title) app.store.change('title', d => { d.title = a.title; }, { by: 'agent' });
      const x = await app.saveToAssets();
      return { id: x.id, title: x.title };
    } },
    { name: 'ams_assets', description: 'List assets by query or #tag. Open by id. Images open as source boards unless asReference is true.', inputSchema: S({ query: str(''), open: str('Asset id to open'), asReference: { type:'boolean', description:'Use this image as the reference underlay for ams_analyze' } }), run: async (a) => {
      if (a.open) {
        const x = await app.assetStore.get(a.open);
        if (!x) throw new Error('Asset not found: ' + a.open);
        if (a.asReference) {
          if (!x.blob?.type.startsWith('image/')) throw Error('Choose an image asset for the reference.');
          await app.setReferenceFromBlob(x.blob, x.title);
        } else await app.openAsset(x);
        return { opened: x.title, asReference: !!a.asReference };
      }
      return (await app.assetStore.all()).filter(x => matches(x, a.query || '')).map(x => ({ id: x.id, title: x.title, kind: x.kind, folder: x.folder, tags: x.tags, rating: x.rating }));
    } },
    { name: 'ams_panel', description: 'Open a panel (stages, assets, properties, script, process, log) or move it: left, right, bottom, floating.', inputSchema: S({ id: str(''), to: str('open | left | right | bottom | floating | close') }, ['id']), run: (a) => {
      if (!app.docks.panels.has(a.id) && !Object.hasOwn(app.docks.aliases,a.id)) throw Error('Unknown panel. Choose '+[...app.docks.panels.keys()].join(', '));
      if (a.to && !['open','left','right','bottom','floating','close'].includes(a.to)) throw Error('Unknown panel placement.');
      if (!a.to || a.to === 'open') app.docks.open(a.id); else if (a.to === 'close') app.docks.close(a.id); else app.docks.move(a.id, a.to);
      return { ok: true };
    } },
    { name: 'ams_generate', description: 'Generate panel: ask an engine for scores (agent, openrouter, openai, ollama, webgpu). Returns immediately; candidates appear in the panel and the first opens on the canvas. With engine "agent", answer the waiting request with ams_pending / ams_answer.', inputSchema: S({ prompt: str(''), engine: str(''), model: str(''), count: num('1-8'), exercise: str('Exercise id or empty'), withReference: { type: 'boolean' }, temperature: num('') }, ['prompt']), run: (a) => {
      app.docks.open('generate');
      if (a.engine) app.setGenerateEngine(a.engine, a.model);
      if ('plain' in a) app.genPlain = Boolean(a.plain);
      app.genPrompt = a.prompt; app.genCount = a.count || 1; app.genExercise = a.exercise || ''; app.genWithRef = Boolean(a.withReference); if (a.temperature !== undefined) app.genTemp = a.temperature;
      app.emit('generate-refresh');
      setTimeout(() => app.startGenerate?.(), 0);
      return { started: true };
    } },
    { name: 'ams_pending', description: 'Read a pending Assistant, quick command or Generate request. Follow its system format. Reply once with ams_answer using the returned id.', inputSchema: S(), run: () => {
      const a = app.artists.get('agent')?.asking;
      return a ? { id: a.id, kind: a.kind, expires: a.expires, system: a.system, user: a.user, image: a.image || null, waitingSeconds: Math.round((Date.now() - a.t) / 1000) } : null;
    } },
    { name: 'ams_answer', description: 'Reply to ams_pending. Copy its id and supply text in the requested format. Stale or repeated replies are rejected.', inputSchema: S({ id: str('Request id'), text: str('Your reply') }, ['text']), run: a => ({ delivered: app.artists.get('agent')?.answer(a.text, a.id) || false }) },
    { name: 'ams_candidates', description: 'Generated candidates this session (newest first): prompt, engine, model, stages, elements, errors; open one by index.', inputSchema: S({ open: num('Index to open') }), run: (a) => {
      const list = app.candidates || [];
      if (a.open !== undefined && list[a.open]?.doc) app.putScoreDoc(structuredClone(list[a.open].doc), 'open candidate');
      return list.map((c, i) => ({ index: i, prompt: c.prompt, engine: c.engine, model: c.model, exercise: c.exercise, stages: c.doc?.stages.length, elements: c.doc?.elements.length, error: c.error || null, attempts: c.attempts, seconds: c.seconds }));
    } },
    { name: 'ams_analyze', description: 'Decide panel: analyze the reference image (value masses, regions with place/value/hue/edges/direction, optional MediaPipe pose and figure). Returns a compact description of the regions.', inputSchema: S({ mediapipe: { type: 'boolean' }, k: num('Value/color clusters (3-8, default 5)') }), run: async (a) => {
      const d = decide(app);
      const an = await d.analyze({ mediapipe: !!a.mediapipe, k: a.k || 5 });
      return { regions: an.regions.map(describeRegion), masses: an.masses, poses: an.poses?.length || 0 };
    } },
    { name: 'ams_decide_step', description: 'Decide panel: ask a policy (rules, lev, agent, you) for the next step (next, region, technique, value, direction, density) with probabilities. apply:true realizes it at once; otherwise the card waits and you may override with ams_decision_answer. With backend "agent" the questions wait for ams_decision_answer.', inputSchema: S({ backend: str('rules | lev | agent | you'), apply: { type: 'boolean' } }), run: async (a) => {
      const d = decide(app);
      if (a.backend) d.setBackend(a.backend);
      if (a.backend === 'agent') { d.propose().catch(e => app.log(e.message, 'error')); await new Promise(r => setTimeout(r, 50)); return pendingView(app); }
      const p = await d.propose();
      const view = { state: p.state, answers: Object.fromEntries(Object.entries(p.answers).map(([k, v]) => [k, v ? { value: v.value, confidence: v.confidence } : null])) };
      if (a.apply) return { ...view, applied: d.apply('policy') };
      return view;
    } },
    { name: 'ams_decision_pending', description: 'The state and typed questions currently waiting for an answer (backend "agent"), or null.', inputSchema: S({}), run: () => pendingView(app) },
    { name: 'ams_decision_answer', description: 'Answer the step questions: {next, region, technique, value (0 light-2 dark), direction, density (0-4)}. Answers a waiting agent request, or overrides the proposal on the card. apply:true realizes the step.', inputSchema: S({ answers: { type: 'object' }, apply: { type: 'boolean' } }, ['answers']), run: async (a) => {
      const d = decide(app);
      const eng = app.decider;
      if (eng.pending) { eng.answerPending(a.answers, 'agent'); await new Promise(r => setTimeout(r, 30)); }
      else if (d.proposal) d.setFinal(a.answers);
      else return { error: 'Nothing to answer: call ams_decide_step first' };
      return a.apply ? { applied: d.apply('agent') } : { ok: true };
    } },
    { name: 'ams_decision_labels', description: 'Decision labels recorded so far (lev training format); returns counts by source. export:true downloads them as JSONL; save:true writes them to training/decisions/labels/ (dev server).', inputSchema: S({ export: { type: 'boolean' }, save: { type: 'boolean' } }), run: async (a) => {
      decide(app);
      const labels = app.decider.labels;
      if (a.export) download(app.decider.exportJSONL(), 'ams-decisions.jsonl', 'application/jsonl');
      const saved = a.save ? await app.decider.saveToProject() : undefined;
      return { count: labels.length, saved, bySource: labels.reduce((m, l) => ((m[l.meta?.source] = (m[l.meta?.source] || 0) + 1), m), {}) };
    } },
    ...(!app.embed || app.embed.full ? ['ams_learn','ams_walkthrough'].map(name => ({
      name, description: 'Teach or learn in Artmost. List lessons, start by id in show/guide/try, get state, help, assess, submit or give feedback. Use schema for authoring. Restore after stop or completion.',
      inputSchema: S({ action: { type: 'string', enum: ['list','get','open','start','state','pause','resume','pace','next','back','skip','replay','stop','keep','restore','mode','hint','show','do','retry','choose','assess','submit','feedback','ask','stopTurn','roles','trace','record','endRecording','fromHistory','schema','validate','draft','drafts','openDraft','preview','publish','coverage'] },
        id: str('Lesson id'), mode: str('show, guide, try'), step: num('Current step, one-based. Prevents applying stale feedback.'),
        text: str('Response or feedback'), role:str('teacher or student for ask'), attempt:str('Attempt identifier from state'), revision:num('Document revision from state'), pass: bool('Teacher review'), roles: S({ teacher: str('ai or human'), student: str('ai or human') }),
        pace: num('0 instant, 0.5 fast, 1 normal, 2 slow'), title: str('Recording title'), tab: str('library, teach, tutor, report'),
        program: { type: 'object' }, rev: num('Expected revision when updating a lesson') }),
      run: async a => {
        if (!app.agentControls && (['record','endRecording','publish','fromHistory','draft','drafts','openDraft','preview','ask','stopTurn'].includes(a.action) || (a.action==='get' && app.walkthroughs.user.some(w=>w.id===a.id))))
          throw Error('Enable Agent controls for lesson authoring and reading local files.');
        const state = await app.walkthroughs.action(a);
        return name === 'ams_walkthrough' && a.action === 'start' ? { ...state, started: a.id } : state;
      }
    })) : []),
    { name: 'ams_brush', description: 'Brushes are code: brush({ id, label, roles, doc, params: { key: [min, max, default, doc] }, draw(ctx, e, p, k) { … } }). k is the brush kit: k.frames(e) → [{ x, y, nx, ny, speed, pressure }], k.smoothPath, k.spans(poly, y), k.rotatePts, k.segment(ctx, x1, y1, x2, y2), k.beginInk(ctx, e, { width, opacity }) … ctx.restore(), k.tracePath, k.draw(id, ctx, e, params), k.rng(), k.noise(x, y). action "list"; "get" {id} returns the source (built-ins too: read them to learn); "save" {source, to: library | drawing} (checked by compiling; built-in ids are refused — fork under a new id); "delete" {id}; "use" {id} on the selection or the current tool.', inputSchema: S({ action: str('list | get | save | delete | use'), id: str('Brush id'), source: str('Brush code'), to: str('library (default) or drawing') }, ['action']), run: (a) => {
      if (a.action === 'list') return Object.entries(BR).filter(([, b]) => !b.construction || b.custom).map(([id, b]) => ({ id, label: b.label, roles: b.roles, scope: isBuiltin(id) ? 'built-in' : b.scope || 'drawing', doc: b.doc, params: b.params.map(q => q.key) }));
      if (a.action === 'get') { const src = brushSource(a.id); if (!src) throw new Error(`No brush "${a.id}"`); return { id: a.id, source: src }; }
      if (a.action === 'save') {
        const def = compileBrush(a.source);
        if (a.to === 'drawing') { registerBrush(a.source, 'doc'); app.store.change(`brush ${def.id}`, d => { d.brushes = d.brushes || {}; d.brushes[def.id] = a.source; }, { by: 'agent' }); }
        else saveLibraryBrush(a.source);
        app.canvas.invalidate();
        app.brushesPanel?.open(def.id);
        return { saved: def.id, to: a.to === 'drawing' ? 'drawing' : 'library', params: def.params.map(q => q.key) };
      }
      if (a.action === 'delete') return { deleted: deleteLibraryBrush(a.id) };
      if (a.action === 'use') {
        if (!BR[a.id]) throw new Error(`No brush "${a.id}"`);
        const ids = [...app.canvas.selected];
        if (ids.length) app.store.change('brush', d => { for (const e of d.elements) if (ids.includes(e.id)) e.realize = { brush: a.id, params: {} }; }, { by: 'agent' });
        else app.setDefaults(app.tool, { realize: { brush: a.id } });
        return { brush: a.id, applied: ids.length || `defaults for ${app.tool}` };
      }
      throw new Error('Unknown action');
    } },
    { name: 'ams_palette', description: 'Palettes of named colors. action "list"; "get" {name}; "create" {name, colors: [{name, hex}] or ["burnt sienna", "#2e3a52", …]} — to make a palette that evokes something ("a winter storm over craggy shores"), choose the colors yourself and create it; "from_image" {asset (id) or the current reference, count, name} extracts one (k-means in Lab, named after pigments); "delete" {name}; "apply" {color (hex or name) or name+index} sets the selection\'s color. Names accept pigments (payne\'s gray, yellow ochre…) and CSS names.', inputSchema: S({ action: str('list | get | create | from_image | delete | apply'), name: str('Palette name'), colors: { type: 'array' }, asset: str('Asset id for from_image (default: the reference)'), count: num('Colors to extract (default 6)'), color: str('Color for apply: hex or a name'), index: num('Color index in the palette for apply') }, ['action']), run: async (a) => {
      const pals = allPalettes();
      if (a.action === 'list') return Object.entries(pals).map(([name, cols]) => ({ name, colors: cols.length }));
      if (a.action === 'get') { if (!pals[a.name]) throw new Error(`No palette "${a.name}"`); return { name: a.name, colors: pals[a.name] }; }
      if (a.action === 'create') return savePalette(a.name, a.colors || []);
      if (a.action === 'delete') return { deleted: deletePalette(a.name) };
      if (a.action === 'from_image') {
        let img = app.reference?.img, title = app.reference?.title;
        if (a.asset) {
          const asset = await app.assetStore.get(a.asset);
          if (!asset?.blob) throw new Error('Asset not found');
          img = new Image(); img.src = URL.createObjectURL(asset.blob); await img.decode(); title = asset.title;
        }
        if (!img) throw new Error('No reference: open an image (ams_assets {open}) or pass an asset id');
        const colors = paletteFromImage(img, Math.max(2, Math.min(16, a.count || 6)));
        return savePalette(a.name || `From ${title}`.slice(0, 48), colors);
      }
      if (a.action === 'apply') {
        const c = a.color ? toHex(a.color) : pals[a.name]?.[a.index ?? 0]?.hex;
        if (!c) throw new Error('Unknown color');
        const ids = [...app.canvas.selected];
        if (ids.length) app.store.patchElements(ids, { color: c }, 'color', { by: 'agent' }); else app.setDefaults(app.tool, { color: c });
        return { color: c, name: nameOf(c), applied: ids.length || `defaults for ${app.tool}` };
      }
      throw new Error('Unknown action');
    } },
    { name: 'ams_layout', description: 'Control the workbench layout so actions can be seen: open {panels: [...]} (expands their docks), close {panels}, expand / collapse {docks: [left, right, bottom]}, reference {visible, opacity}, view {mode: picture | process}, fit, find {query} in Assets (shows the matching cards), get (current layout).', inputSchema: S({ open: { type: 'array', items: { type: 'string' } }, close: { type: 'array', items: { type: 'string' } }, expand: { type: 'array', items: { type: 'string' } }, collapse: { type: 'array', items: { type: 'string' } }, reference: { type: 'object' }, view: str('picture | process'), fit: { type: 'boolean' }, find: str('Search Assets for this') }), run: (a) => app.setLayout(a) },
    { name: 'ams_record', description: 'Record what happens as a take (a timeline of drawing changes, narration and actions) to review later: action "start" {title}, "stop" (saves to Assets), "status". Agent activity is recorded automatically unless turned off (auto: false).', inputSchema: S({ action: str('start | stop | status'), title: str(''), auto: { type: 'boolean' } }, ['action']), run: async (a) => {
      const r = app.recorder;
      if (a.auto !== undefined) r.setSettings({ autoAgents: a.auto });
      if (a.action === 'start') { r.start({ title: a.title || undefined, source: 'agent' }); return { recording: true }; }
      if (a.action === 'stop') { const t = await r.stop(); return t ? { saved: t.title, clips: t.clips.length, seconds: Math.round(t.duration / 1000), asset: t.assetId } : { saved: null }; }
      return { recording: r.recording, clips: r.take?.clips.length || 0, auto: r.settings };
    } },
    { name: 'ams_modular', description: 'The modular synth drawn on the canvas (the Modular toolbar): each module is a box (a mark with play.mod), each cable a path (a mark with play.cable) whose ends follow the ports. It plays together with ams_patch (the Patch panel). Kinds as ams_patch, plus Grid {cells: rows of x and . , the top row highest; scale, root} (a sequencer), Osc {wave, freq, detune, level} and Noise {color white|pink|brown, level} (sources, always sounding), LFO {wave, rate, sync free|1/16..4 bars, depth} (cable it into a mod slot), Sampler {sample: a Media library sound by name, e.g. edison-lost-chord; root, loop, start, attack, release} (an instrument), Scope (shows the sound). Slots: notes (sequencer to instrument), input / input_1.. (sound), mod:<setting> (an LFO, or a sound for FM, moves a setting: mod:cutoff, mod:freq, mod:level, mod:pan…; amount -1..1). action "list" (modules and cables with ids); "add" {kind, x, y, settings, from?} a module at x, y (artboard units; from: cable it from that module); "plug" {from, to, slot?, amount?}; "unplug" {id: the cable}; "settings" {id, settings}; "example" {name: euclid | grid | drone | band | arecibo, x?, y?}; "remove" {id}. Settings can be keyed on the Timeline: ams_keys "patch:<module id>.<setting>".', inputSchema: S({ action: str('list | add | plug | unplug | settings | example | remove'), kind: str('add: a module kind'), x: num('add / example: left (artboard units)'), y: num('add / example: top'), settings: { type: 'object', description: 'add / settings: values' }, from: str('add / plug: from module id'), to: str('plug: to module id'), slot: str('plug: notes | input | input_N | mod:<setting>'), amount: num('plug: modulation amount -1..1'), id: str('the module or cable'), name: str('example name') }, ['action']), run: async (a) => {
      const M = await import('../modular/model.js'), X = await import('../modular/examples.js'), { setModSettings } = await import('../modular/properties.js'), { KINDS } = await import('../audio/modular/patch.js');
      const doc = () => app.store.doc, stage = () => app.canvas.getStage()?.id || doc().stages[0].id;
      const brief = () => ({ modules: doc().elements.filter(M.isModule).map(e => ({ id: e.id, kind: e.play.mod.kind, name: e.label || undefined, box: M.boxOf(e), settings: e.play.mod.settings })), cables: doc().elements.filter(M.isCable).map(e => ({ id: e.id, ...e.play.cable })) });
      if (a.action === 'list') return brief();
      if (a.action === 'add') {
        if (!KINDS[a.kind]) throw new Error(`Unknown kind ${a.kind}`);
        const { normalizeElement } = await import('../process/document.js');
        let id = null, slot = null;
        app.store.change(`add ${a.kind}`, d => {
          const e = normalizeElement({ ...M.moduleMark(a.kind, a.x ?? 0, a.y ?? 0, a.settings || {}), stage: stage() }, stage());
          d.elements.push(e); id = e.id;
          if (a.from) { const f = d.elements.find(x => x.id === a.from); slot = f && M.slotNear(d, f, e); if (slot) M.plug(d, a.from, e.id, slot); }
        }, { by: 'agent' });
        app.modularToolbar?.show();
        return { id, ...(a.from ? { cabled: slot } : {}) };
      }
      if (a.action === 'plug') {
        let made = null;
        app.store.change('plug', d => { const f = d.elements.find(x => x.id === a.from), t = d.elements.find(x => x.id === a.to); const slot = a.slot || (f && t && M.slotNear(d, f, t)); made = slot ? M.plug(d, a.from, a.to, slot) : null; if (made && a.amount !== undefined) made.play.cable.amount = Math.max(-1, Math.min(1, Number(a.amount))); }, { by: 'agent' });
        if (!made) throw new Error('That cable is not allowed (kinds, a taken slot, or a loop)');
        return { id: made.id, slot: made.play.cable.slot };
      }
      if (a.action === 'unplug' || a.action === 'remove') { app.store.change(a.action, d => { d.elements = d.elements.filter(x => x.id !== a.id); }, { by: 'agent' }); return { ok: true }; }
      if (a.action === 'settings') { setModSettings(app, a.id, a.settings || {}, 'module settings'); return { settings: doc().elements.find(x => x.id === a.id)?.play?.mod?.settings }; }
      if (a.action === 'example') {
        if (!X.EXAMPLES[a.name]) throw new Error(`Examples: ${Object.keys(X.EXAMPLES).join(', ')}`);
        let ids = [];
        const bits = a.name === 'arecibo' ? (await import('../../examples/media/arecibo-message.json')).default.rows.join('\n') : undefined;
        app.store.change(`example: ${a.name}`, d => { ids = X.addExample(d, a.name, a.x ?? 0, a.y ?? 0, { stage: stage(), bits }); }, { by: 'agent' });
        app.modularToolbar?.show();
        return { ids };
      }
      throw new Error('Unknown action');
    } },
    { name: 'ams_patch', description: 'The scene\'s modular synth (a patch: modules and cables, after genereti; the Patch tab beside the Mixer). Kinds: sequencers Steps {notes: "C3 - Eb3 G3", division, gate, velocity, transpose}, Drums {rows: "kick 36 x...x...\nsnare 38 ....x..."}, Euclid {rings: "16 4 0 36" a line each: steps hits rotation note}, Bits {bits: rows of 0/1, scale, root} (they play while the Timeline plays); instruments Synth {voice sine|subtractive|fm|reed, channel, attack, decay, sustain, release, cutoff, resonance, filter_env, glide, vibrato, fm_ratio, fm_index…}, Karplus {decay, damping}, Granular, DrumKit, DrumSynth (channel 10 by default); effects Gain, Filter, Delay, Reverb, Distortion, Mixer (input_1..8), Merge, Output (the speakers). Cables: audio from a module to a slot ("input", "input_1"…), or "notes" from a sequencer to an instrument. A score reaches an instrument when the mixer sends its channel out "patch" (ams_score sound mixer {channel: {"1": {out: "patch"}}}). Timeline lanes can move any number: ams_keys address "patch:<module>.<setting>". action "get"; "example" {name: starter | arecibo}; "add" {kind, x, y, settings} → id; "remove" {id}; "connect" {from, to, slot?} (slot: the first free one); "disconnect" {from, to, slot}; "settings" {id, settings}; "set" {patch} replaces it all; "audition" {id, note}.', inputSchema: S({ action: str('get | example | add | remove | connect | disconnect | settings | set | audition'), name: str('example: starter | arecibo'), kind: str('add: a module kind'), id: str('the module'), x: num('add: where'), y: num('add: where'), settings: { type: 'object', description: 'add / settings: values' }, from: str('connect: from module'), to: str('connect: to module'), slot: str('connect: input slot, or notes'), patch: { type: 'object', description: 'set: { modules: [{ id, kind, x, y, settings }], cables: [{ from, to, slot }] }' }, note: num('audition: a MIDI note') }, ['action']), run: async (a) => {
      const pp = app.patch, M = await import('../audio/modular/patch.js');
      if (!pp) throw new Error('No patch player');
      let p = pp.patch();
      if (a.action === 'get') return { patch: p, kinds: Object.fromEntries(Object.entries(M.KINDS).map(([k, v]) => [k, { group: v.group, inputs: v.inputs || [], settings: Object.keys(v.params) }])) };
      if (a.action === 'example') {
        let bits;
        if (a.name === 'arecibo') { try { bits = (await (await fetch(new URL('../../examples/media/arecibo-message.json', import.meta.url))).json()).rows.join('\n'); } catch { /* the small grid */ } }
        pp.loadExample(a.name || 'starter', bits); return { patch: pp.patch() };
      }
      if (a.action === 'add') { const r = M.addModule(p, a.kind, a.x ?? 40, a.y ?? 40, a.settings || {}); if (!r.id) throw new Error(`Unknown kind ${a.kind}`); pp.setPatch(r.patch); return { id: r.id }; }
      if (a.action === 'remove') { pp.setPatch(M.removeModule(p, a.id)); return { ok: true }; }
      if (a.action === 'connect') { const slot = a.slot || M.freeSlot(p, a.from, a.to); if (!slot) throw new Error('No free input there'); const n = M.connect(p, a.from, a.to, slot); if (n === p) throw new Error('That cable is not allowed (kinds, a taken slot, or a loop)'); pp.setPatch(n); return { slot }; }
      if (a.action === 'disconnect') { pp.setPatch(M.disconnect(p, { from: a.from, to: a.to, slot: a.slot || 'input' })); return { ok: true }; }
      if (a.action === 'settings') { pp.setPatch(M.setSettings(p, a.id, a.settings || {})); return { settings: M.settingsOf(pp.patch().modules.find(m => m.id === a.id)) }; }
      if (a.action === 'set') { pp.setPatch(a.patch); return { patch: pp.patch() }; }
      if (a.action === 'audition') { pp.audition(a.id, a.note ?? 60); return { ok: true }; }
      throw new Error(`Unknown action ${a.action}`);
    } },
    { name: 'ams_score', description: 'Scores that play: marks with `play` (a line that can be travelled, a point that travels it, planes or points that sound when a traveler reaches them) run on the Timeline\'s transport. Nodes (Midinous): play.node { kind: note|cc|gate|led|counter|switch|terminator|anchor, mode: robin|split|random|portal, start, to, … } on paths; a line with play.path.edge [a, b] follows nodes a and b. action "events" {seconds, board} renders the score ahead of time and returns what would happen (you cannot hear: this is how to check it); "import" {kind: iannix | nous, source, title} opens an IanniX score or a Midinous / midinojs project as a new board; "settings" {tempo, signature: "4/4", ruler: time | beats | frames, loop: [startSeconds, endSeconds] | null (the loop region), range: [inSeconds, outSeconds] | null (In and Out)}; "sound" {gm: bool, midi: none | all | portId, program: [channel, 0..127]}; "export" {seconds} downloads the score as a MIDI file; "link" {from, to} points one mark at another (ids or names) and makes the relation their kinds mean: a point and a line, it travels; two triggers, one sends to the other; a trigger and a traveler, it starts it; "solo" {ids} sounds only those marks and what they need (no ids: all); "play" / "pause" / "seek" {ms} are ams_timeline\'s. A trigger\'s play.trigger.emit is code: note(ch, pitch, vel, dur) with ny, nx, x, y, speed, u in scope, snap(), lane(), beats().', inputSchema: S({ action: str('events | import | settings | sound | export | link | solo'), seconds: num('events: how many seconds to render (default 16)'), board: str('events: one board (a title or id); default all'), kind: str('import: iannix | nous'), source: str('import: the file text'), title: str('import: the board title'), tempo: num('beats a minute'), signature: str('e.g. 3/4'), ruler: str('time | beats | frames'), loop: { type: ['array', 'null'], items: { type: 'number' }, description: 'the loop region in seconds, or null to clear' }, range: { type: ['array', 'null'], items: { type: 'number' }, description: 'In and Out in seconds, or null to clear' }, gm: { type: 'boolean' }, midi: str('none | all | a port id'), mixer: { type: 'object', description: 'sound: the channel mixer { channel: { "1": { program 0..127|null, out auto|gm|midi|both|patch|off, vol 0..127, pan -1..1, mute, solo, transpose } }, scale: { name (a Midinous scale, or "" for none), root 0..11 }, transpose }' },
        program: { type: 'array', items: { type: 'number' }, description: '[channel 1..16, program 0..127]' }, from: str('link: the mark pointed from (id or name)'), to: str('link: the mark pointed at (id or name)'), ids: { type: 'array', items: { type: 'string' }, description: 'solo: the marks to sound' } }, ['action']), run: async (a) => {
      const sc = app.score, p = app.player;
      if (a.action === 'events') {
        const { renderScore } = await import('../score/runner.js');
        const doc = a.board ? boardOnly(app.store.doc, a.board) : app.store.doc;
        const out = renderScore(doc, p.settings, Math.min(600, Math.max(1, a.seconds || 16)));
        const NAMES = (n) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12] + (Math.floor(n / 12) - 1);
        const notes = out.messages.filter(m => (m.bytes[0] & 0xf0) === 0x90 && m.bytes[2] > 0).map(m => `${m.t.toFixed(3)}s ch${(m.bytes[0] & 15) + 1} ${NAMES(m.bytes[1])} v${m.bytes[2]}`);
        const kinds = {};
        for (const e of out.events) kinds[e.type] = (kinds[e.type] || 0) + 1;
        return { seconds: a.seconds || 16, tempo: p.settings.tempo, events: kinds, notes: notes.length, firstNotes: notes.slice(0, 60), errors: out.errors };
      }
      if (a.action === 'import') {
        if (a.kind === 'iannix') { const b = await app.importIannix(String(a.source || ''), { confirmed: true, title: a.title }); return b ? { board: b.id, title: b.title } : { imported: false }; }
        if (a.kind === 'nous') { const b = await app.importNous(String(a.source || ''), { title: a.title }); return b ? { board: b.id, title: b.title, tempo: p.settings.tempo } : { imported: false }; }
        throw new Error('kind: iannix | nous');
      }
      if (a.action === 'link') {
        const find = ref => app.store.doc.elements.find(e => e.id === ref || e.label === ref);
        const from = find(a.from), to = find(a.to);
        if (!from || !to) throw new Error('link: from and to are marks (an id or a name)');
        const Rel = await import('../score/relations.js');
        const rel = Rel.infer(from, to);
        if (!rel) return { linked: false, why: 'Nothing to make between those two (a point and a line: it travels; two events: one sends to the other; an event and a traveler: it starts it)' };
        app.store.change('link', d => Rel.apply(d, rel), { by: 'agent' });
        return { linked: true, relation: rel.kind, from: rel.from, to: rel.to, label: rel.label };
      }
      if (a.action === 'solo') { sc.setSolo(a.ids?.length ? a.ids.map(r => (app.store.doc.elements.find(e => e.id === r || e.label === r) || {}).id).filter(Boolean) : null); return { solo: sc.solo ? [...sc.solo] : null }; }
      if (a.action === 'export') return app.exportMidi(a.seconds);
      if (a.action === 'settings') {
        const patch = {};
        if (a.tempo !== undefined) patch.tempo = a.tempo;
        if (a.signature) { const [numerator, denominator] = String(a.signature).split('/').map(Number); patch.signature = { numerator, denominator }; }
        if (a.ruler) patch.ruler = a.ruler;
        if (a.loop !== undefined) patch.loop = Array.isArray(a.loop) ? { start: a.loop[0], end: a.loop[1] } : { start: 0, end: 0 };
        if (a.range !== undefined) patch.range = Array.isArray(a.range) ? { start: a.range[0], end: a.range[1] } : { start: 0, end: 0 };   // In and Out, seconds
        if (Object.keys(patch).length) p.setSettings(patch);
        return p.settings;
      }
      if (a.action === 'sound') {
        const patch = {};
        for (const k of ['gm', 'midi', 'program']) if (a[k] !== undefined) patch[k] = a[k];
        sc.setSound(patch);
        if (a.mixer) sc.setMixer(a.mixer);   // { channel: { 1: { program, out, vol, pan, mute, solo, transpose } }, scale: { name, root }, transpose }
        return { ...sc.prefs, mixer: sc.mixer(), midi: sc.midi.selected, outputs: sc.outputs().map(o => o.id) };
      }
      throw new Error('Unknown action');
    } },
    { name: 'ams_interactions', description: 'The controls, keys, drags and scrolls recorded while "record interactions" is on (the Timeline\'s pointer button), as numbered steps: each in words ("left drag on the canvas (Line) from 120,300 to 480,310 → add line"), the tool, the canvas coordinates of a drag, the interface\'s own account of what it did (effects), and the History entries it made (changes: id, label, summary; the drawing before is without them, after is with). action: "steps" (default), "record" {on}, "clear", "state".', inputSchema: S({ action: str('steps | record | clear | state'), on: bool('For record: true to start, false to stop') }, []), run: async (a) => {
      const I = app.interactions;
      if (!I) throw new Error('Interactions are not available');
      if (a.action === 'record') { I.setCapturing(a.on !== false); return { recording: I.capturing }; }
      if (a.action === 'clear') { I.clear(); return { cleared: true }; }
      if (a.action === 'state') return { recording: I.capturing, steps: I.entries.length };
      return { recording: I.capturing, steps: I.steps() };
    } },
    { name: 'ams_timeline', description: 'Takes on the timeline: action "list" (takes in Assets), "state", "open" {id}, "close", "play", "pause", "seek" {ms}, "summary" (a short-form cut of the open take, saved), "walkthrough" (make a live walkthrough from it), "export" {format: html | project | video | json, rate}. For cameras, shots, cuts and rendering a take frame by frame see ams_camera; for keyframes ams_keys; for whole films and explainers ams_film.', inputSchema: S({ action: str('list | open | play | pause | seek | summary | walkthrough | export'), id: str('Take asset id'), ms: num('Time in ms'), format: str('html | project | video | json'), rate: num('Video speed') }, ['action']), run: async (a) => {
      const p = app.player;
      if (a.action === 'list') return (await app.assetStore.all()).filter(x => x.kind === 'take').map(x => ({ id: x.id, title: x.title, seconds: Math.round((x.meta?.duration || 0) / 1000), clips: x.meta?.clips }));
      if (a.action === 'close') { p.close();return {open:false}; }
      if (a.action === 'state') return {open:p.take?.title || null,t:Math.round(p.t),playing:p.playing,duration:p.duration};
      if (a.action === 'open') { await app.openTake(a.id); return { open: p.take.title, seconds: Math.round(p.duration / 1000) }; }
      // (the transport runs without a take: scores play on it)
      if (a.action === 'play') { p.play(); return { playing: true }; }
      if (a.action === 'pause') { p.pause(); return { t: Math.round(p.t) }; }
      if (a.action === 'seek') { p.seek(a.ms || 0); return { t: Math.round(p.t) }; }
      if (!p.take) throw new Error('No take open: ams_timeline {action: "open", id}');
      if (a.action === 'summary') { const { summarize, duration: dur } = await import('../process/take.js'); const s2 = summarize(p.take); s2.duration = dur(s2); await app.recorder.saveTake(s2, { title: s2.title }); p.load(s2); return { title: s2.title, seconds: Math.round(s2.duration / 1000) }; }
      if (a.action === 'walkthrough') { const w = await app.walkthroughs.fromTake(p.take); return { walkthrough: w.id, steps: w.steps.length }; }
      if (a.action === 'export') {
        const m = await import('./takeExport.js');
        if (a.format === 'video') { m.downloadVideo(p.take, { rate: a.rate || 1, app }); return { recording: true }; }
        ({ html: m.downloadHTML, project: m.downloadProject, json: m.downloadJSON }[a.format || 'html'] || m.downloadHTML)(p.take);
        return { exported: a.format || 'html' };
      }
      throw new Error('Unknown action');
    } },
    { name: 'ams_notes', description: 'Annotations on the open take: markers with notes kept on clips (feedback, instructions for generating, plain notes; speech turned to text lands here too). action "list" {kind?, track?, text?} returns every note with its clip and take time; "text" the same as lines for reading; "add" {clip (id) | at (ms: the first clip under that take time), offset? (ms into the clip), text, kind note | feedback | instruction}; "edit" {id, text?, kind?, offset?}; "delete" {id}; "transcribe" {clip (an audio clip id), as: notes | track | both} turns its speech into text with times (Whisper here, English; the model downloads the first time): notes on the clip, or clips on a Transcript track. Times are ms. An "instruction" note is for you to act on: read the list, do what it says, then delete it or change it to a note.', inputSchema: S({ action: str('list | text | add | edit | delete | transcribe'), as: str('notes | track | both (transcribe)'), id: str('Note id (edit, delete)'), clip: str('Clip id (add, transcribe)'), at: num('Take time in ms (add, on the clip under it)'), offset: num('ms from the start of the clip'), text: str('The note, or a word to find (list)'), kind: str('note | feedback | instruction'), track: str('Only the clips on this track (list)') }, ['action']), run: async (a) => {
      const M = await import('../process/marks.js'), { touch, flatClips } = await import('../process/take.js');
      const take = app.player?.take; if (!take) throw new Error('No take open: ams_timeline {action: "open", id}');
      touch(take);   // (what the timeline holds may have been edited since the clips were last read)
      const refresh = () => { touch(take); app._tlKeysEdited?.(); app.timelineEdited?.(); };
      const owner = id => { for (const c of flatClips(take)) if ((c.marks || []).some(m => m.id === id)) return M.findClip(take, c.id); return null; };
      if (a.action === 'list') return { notes: M.marksOf(take, { kind: a.kind, track: a.track, text: a.text }) };
      if (a.action === 'text') return { text: M.marksText(take, { kind: a.kind, track: a.track, text: a.text }) };
      if (a.action === 'add') {
        let c = a.clip ? M.findClip(take, a.clip) : null;
        if (!c && a.at != null) c = flatClips(take).filter(x => x.track !== 'comp' && a.at >= x.start && a.at <= x.start + x.dur).map(x => M.findClip(take, x.id))[0];
        if (!c) throw new Error('Give a clip id, or a take time (at) that falls on a clip');
        const off = a.offset != null ? a.offset : a.at != null ? a.at - c.start : 0;
        const m = M.addMark(c, off, a.text || '', a.kind || 'note', { by: 'agent' }); refresh(); return { id: m.id, clip: c.id, at: m.at, kind: m.kind };
      }
      if (a.action === 'edit') { const c = owner(a.id); if (!c) throw new Error(`No note ${a.id}`); const m = M.setMark(c, a.id, { text: a.text, kind: a.kind, at: a.offset }); refresh(); return m; }
      if (a.action === 'transcribe') {
        const c = M.findClip(take, a.clip); if (!c) throw new Error('Give the id of an audio clip: clip');
        const { transcribeClip } = await import('./transcribe.js');
        const r = await transcribeClip(take, c, { as: a.as || 'notes', onStatus: t => app.log(t) }); refresh();
        return { lines: r.segments.length, notes: r.notes, transcriptClips: r.clips.length, text: r.segments.map(x => x.text).join(' ') };
      }
      if (a.action === 'delete') { const c = owner(a.id); if (!c) throw new Error(`No note ${a.id}`); M.removeMark(c, a.id); refresh(); return { deleted: a.id }; }
      throw new Error('Unknown action');
    } },
    { name: 'ams_audio', description: 'Listen to the sounds on the open take. action "list" returns the audio clips; "analyse" {clip} returns its length, loudness, tempo guess, the times (ms) of its onsets (drum hits, plucks, syllables), how loud bass, mid and treble are, and its loudest and quietest second; "signal" {name, at} the value (0..1) of level | pitch | clarity | bass | mid | treble | onset | centroid | band0..band7 | fft0..fft63 (the FFT) at a take time; "lane" {clip, name} puts that signal on a track of its own; "view" {clip, as: waveform | spectrogram}; "onsets" {clip} marks each onset as a note on the clip (see ams_notes). Sketches read the same as source(\'sound\').level, .bands(n), .onset, .bass, .mid, .treble (add it with ams_source or the Sources panel). Times are ms.', inputSchema: S({ action: str('list | analyse | signal | lane | view | onsets'), clip: str('Audio clip id'), name: str('level | pitch | clarity | bass | mid | treble | onset | centroid | band0..band7 | fft0..fft63'), at: num('Take time in ms (signal)'), as: str('waveform | spectrogram (view)') }, ['action']), run: async (a) => {
      const A = await import('./audioAnalysis.js'), M = await import('../process/marks.js'), T = await import('../process/take.js');
      const take = app.player?.take; if (!take) throw new Error('No take open: ams_timeline {action: "open", id}');
      T.touch(take);
      const refresh = () => { T.touch(take); app._tlKeysEdited?.(); app.timelineEdited?.(); };
      const audio = () => T.flatClips(take).filter(c => c.track === 'audio' && c.src);
      if (a.action === 'list') return { clips: audio().map(c => ({ id: c.id, label: c.label, start: c.start, dur: c.dur, view: c.view || 'waveform' })) };
      if (a.action === 'signal') {
        if (!A.isSignal(a.name)) throw new Error(`name is one of ${A.SIGNALS.join(', ')}, fft0..fft63 or band0..band7`);
        let v = 0; for (const c of audio()) { if (a.at < c.start || a.at >= c.start + c.dur) continue; const an = await A.analyseSrc(c.src); v = Math.max(v, A.signalAt(an, a.name, (c.offset || 0) + a.at - c.start)); }
        return { name: a.name, at: a.at, value: +v.toFixed(3) };
      }
      const c = M.findClip(take, a.clip); if (!c || c.track !== 'audio' || !c.src) throw new Error('Give the id of an audio clip: clip (ams_audio {action: "list"})');
      if (a.action === 'view') { if (a.as === 'spectrogram') c.view = 'spec'; else delete c.view; refresh(); return { clip: c.id, view: a.as === 'spectrogram' ? 'spectrogram' : 'waveform' }; }
      const an = await A.analyseSrc(c.src); if (!an) throw new Error('That sound could not be read.');
      const from = c.offset || 0, ons = A.onsetsOf(an).filter(t => t >= from && t <= from + c.dur);
      if (a.action === 'onsets') { c.marks = (c.marks || []).filter(m => m.by !== 'analysis'); if (!c.marks.length) delete c.marks; for (const t of ons.slice(0, 500)) M.addMark(c, t - from, 'onset', 'note', { by: 'analysis' }); refresh(); return { marked: Math.min(500, ons.length), tempo: A.tempoOf(an) }; }
      if (a.action === 'lane') {
        if (!A.isSignal(a.name)) throw new Error(`name is one of ${A.SIGNALS.join(', ')}, fft0..fft63 or band0..band7`);
        const label = `${c.label || 'Sound'} · ${a.name}`;
        take.clips.push({ id: T.clipId(), track: 'auto', address: `signal:${c.id}.${a.name}`, start: c.start, dur: c.dur, keys: [], fx: {}, label, derived: { clip: c.id, name: a.name, offset: from }, lane: T.addTrack(take, 'auto', label).id });
        refresh(); return { lane: label };
      }
      if (a.action === 'analyse') {
        const i0 = Math.floor(from / an.hop), i1 = Math.min(an.n, Math.floor((from + c.dur) / an.hop)), mean = k => { let s = 0; for (let i = i0; i < i1; i++) s += an[k][i]; return +(s / Math.max(1, i1 - i0)).toFixed(3); };
        const sec = Math.round(1000 / an.hop), per = []; for (let i = i0; i + sec <= i1; i += sec) { let s = 0; for (let k = i; k < i + sec; k++) s += an.level[k]; per.push([i, s / sec]); }
        const loud = per.slice().sort((x, y) => y[1] - x[1]), at = e => (e ? Math.round((e[0] * an.hop - from) / 1000) : null);
        return { seconds: Math.round(c.dur / 1000), tempo: A.tempoOf(an), onsets: ons.map(t => Math.round(t - from)).slice(0, 300), onsetCount: ons.length, mean: { level: mean('level'), bass: mean('bass'), mid: mean('mid'), treble: mean('treble'), brightness: mean('centroid') }, loudestSecond: at(loud[0]), quietestSecond: at(loud[loud.length - 1]) };
      }
      throw new Error('Unknown action');
    } },
    // Films, cameras and keyframes: the camera system (docs/films.md, docs/camera-plan.md) for agents that make films and explainers.
    { name: 'ams_film', description: 'Films and explainers made on the camera system. A film is data (beats: a board, a camera pose, narration, a code card, keyframed sketch controls) that becomes a take on the Timeline and renders to MP4 and a standalone page. action "guide" returns the format and how to write one; "list" the films that exist; "check" {name | spec} lists problems (missing boards, code anchors) without building; "open" {name | spec} builds its lesson scene, its own boards and its take on the Timeline (voiced, nothing rendered); "render" {name | spec, width?, height?, crf?} also makes exports/film/<id>.mp4, .html, .vtt, .notes.md and .take.json (needs the dev server, takes minutes). `spec` is the film object itself (JSON).', inputSchema: S({ action: { type: 'string', enum: ['guide', 'list', 'check', 'open', 'render'] }, name: str('A film in examples/films: moon, silhouette, threejs, pointillism, condense'), spec: { type: 'object', description: 'A film description (see action "guide")' }, width: num('render width, default 1920'), height: num('render height, default 1080'), crf: num('H.264 quality, default 20 (lower is better)') }, ['action']), run: async (a) => {
      const F = await import('./film.js'), { FILMS } = await import('../../examples/films/index.js');
      if (a.action === 'guide') return { guide: filmsDoc };
      if (a.action === 'list') return { films: await Promise.all(Object.entries(FILMS).map(async ([name, load]) => { const f = await load(); return { name, id: f.id, title: f.title, beats: f.beats.length, lesson: f.lesson || null }; })) };
      const film = a.spec || (FILMS[a.name] ? await FILMS[a.name]() : null);
      if (!film?.beats?.length) throw new Error(`Give a film: name (${Object.keys(FILMS).join(', ')}) or a spec with beats`);
      if (!film.id) film.id = String(film.title || 'film').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'film';
      if (a.action === 'check') { await F.ensureLesson(app, film); await F.ensureBoards(app, film); return { problems: F.checkFilm(app, film) }; }
      if (a.action === 'open') { const b = await F.showFilm(app, film, { onStatus: t => app.log(t) }); return { title: film.title, seconds: Math.round(b.total / 1000), beats: film.beats.length, chapters: b.chapters }; }
      if (a.action === 'render') { const r = await F.makeFilm(app, film, { width: a.width || 1920, height: a.height || 1080, crf: a.crf || 20 }); return r; }
      throw new Error('Unknown action');
    } },
    { name: 'ams_camera', description: 'Cameras and shots on the open take (a take is made if none is open). action "list" returns the cameras, shots, cuts and keyframe lanes; "add_camera" {name?, w?, h?} (a vertical short is 1080×1920); "set_camera" {id, name?, w?, h?}; "shot" {board (title or id) | rect [x,y,w,h], camera?, start, dur, pose {z, dx, dy}, to {z, dx, dy} (it moves there), focus, blur (depth of field)}; "cut" {camera, at, until?} puts that camera on air; "render" {range [t0,t1], fps, width, height, format mp4|webm, sound, name} renders the take frame by frame (cameras, keyframes, sketches, media, voice) and returns where it went. Times are ms.', inputSchema: S({ action: { type: 'string', enum: ['list', 'add_camera', 'set_camera', 'shot', 'cut', 'render'] }, id: str('camera id'), name: str('camera or file name'), w: num('camera width'), h: num('camera height'), board: str('a board title or id'), rect: { type: 'array', items: { type: 'number' }, description: '[x, y, w, h] of the canvas' }, camera: str('camera id'), start: num('ms'), dur: num('ms'), at: num('ms'), until: num('ms'), pose: { type: 'object' }, to: { type: 'object' }, focus: num('board depth that is sharp'), blur: num('aperture, 0 is off'), range: { type: 'array', items: { type: 'number' } }, fps: num('frames a second'), width: num('output width'), height: num('output height'), format: str('mp4 or webm'), sound: bool('mix the voice and sound (default true)') }, ['action']), run: async (a) => {
      const C = await import('./camera.js'), { clipId, flatClips, touch, duration: dur } = await import('../process/take.js');
      const take = app._tlEnsureTake?.(); if (!take) throw new Error('The timeline is not available');
      const cams = C.camerasOf(take), refresh = () => { touch(take); app._tlKeysEdited?.(); };
      const board = ref => { const b = boardById(doc(), ref) || boardsOf(doc()).find(x => String(x.title).toLowerCase() === String(ref).toLowerCase() && !['frame', 'markdown', 'code'].includes(x.kind)); if (!b) throw new Error(`No board “${ref}”`); return b; };
      if (a.action === 'list') {
        const clips = flatClips(take);
        return { cameras: cams, shots: clips.filter(c => c.track === 'shot').map(c => ({ id: c.id, camera: c.camera, start: c.start, dur: c.dur, target: c.target, pose: { z: c.z, dx: c.dx, dy: c.dy }, to: c.to, focus: c.focus, blur: c.blur, label: c.label })), cuts: clips.filter(c => c.track === 'cut').map(c => ({ camera: c.camera, start: c.start, dur: c.dur })), lanes: clips.filter(c => c.track === 'auto').map(c => ({ address: c.address, keys: c.keys })), seconds: Math.round(dur(take) / 1000) };
      }
      if (a.action === 'add_camera') { const c = C.addCamera(take, a.name || null); if (a.w) c.w = a.w; if (a.h) c.h = a.h; refresh(); return c; }
      if (a.action === 'set_camera') { const c = cams.find(x => x.id === a.id); if (!c) throw new Error(`No camera ${a.id}`); for (const k of ['name', 'w', 'h']) if (a[k] != null) c[k] = a[k]; refresh(); return c; }
      if (a.action === 'shot') {
        const cam = cams.find(x => x.id === a.camera) || cams[0], start = a.start ?? 0, d = a.dur ?? 5000;
        const shot = a.board ? C.boardShot(board(a.board), cam, { start, dur: d }) : { track: 'shot', camera: cam.id, start, dur: d, target: { rect: a.rect }, dx: 0, dy: 0, z: 1, label: 'View', fx: {} };
        if (!a.board && !a.rect) throw new Error('A shot needs a board or a rect');
        Object.assign(shot, { id: clipId(), ...(a.pose || {}), ...(a.to ? { to: a.to } : {}), ...(a.focus != null ? { focus: a.focus } : {}), ...(a.blur != null ? { blur: a.blur } : {}) });
        take.clips.push(shot); refresh(); return { id: shot.id, start, dur: d };
      }
      if (a.action === 'cut') { const cam = cams.find(x => x.id === a.camera); if (!cam) throw new Error(`No camera ${a.camera}`); const t = a.at ?? 0, c = C.cutTo(take, cam.id, t, a.until ?? Math.max(dur(take), t + 1000)); refresh(); return { id: c.id, camera: cam.id, at: t }; }
      if (a.action === 'render') {
        const { renderTake } = await import('./render.js'), cam = cams[0];
        const out = await renderTake(app, { range: a.range || null, fps: a.fps || cam.fps || 25, width: a.width || cam.w, height: a.height || cam.h, format: a.format || 'mp4', sound: a.sound !== false, name: a.name || 'render' });
        if (out.url) return { url: out.url, size: out.size, frames: out.frames, sound: out.sound };
        download(out.blob, out.name, out.type); return { downloaded: out.name, size: out.blob.size, frames: out.frames, sound: out.sound };
      }
      throw new Error('Unknown action');
    } },
    { name: 'ams_keys', description: 'Keyframes: one lane per parameter, any parameter with a diamond in the UI. Addresses: "board:<id>.opacity|depth|light|x|y|width|height", "mark:<id>.<prop>", "shot:<clip id>.z|dx|dy|focus|blur", "ctl:<board id>.<name>" (a p5 or three.js sketch control declared as `let name = 1 /* 0..1 */;`), "patch:<module>.<setting>" (the scene\'s modular synth, ams_patch). action "list" the lanes; "set" {address, t (ms), v (number, #rrggbb, palette, choice), ease linear|ease|in|out|hold} adds or moves a key; "remove" {address, t}; "clear" {address}; "value" {address, t} the value at a time; "follow" {address, signal (level | pitch | clarity | bass | mid | treble | onset | centroid | band0..band7 | fft0..fft63), lo?, hi?, release? (ms)} makes the parameter follow the Timeline\'s sound between lo (silence) and hi (full), with no keys. A sketch that draws once (noLoop) redraws when a control changes, so one control `p` can be a sketch\'s whole timeline.', inputSchema: S({ action: { type: 'string', enum: ['list', 'set', 'remove', 'clear', 'value', 'follow'] }, signal: str('the sound signal to follow'), lo: num('value at silence'), hi: num('value at full'), release: num('ms to fall after a peak'), address: str('the parameter'), t: num('ms'), v: { description: 'the value' }, ease: str('linear | ease | in | out | hold') }, ['action']), run: async (a) => {
      const K = await import('../process/keyframes.js'), take = app._tlEnsureTake?.(); if (!take) throw new Error('The timeline is not available');
      const refresh = () => { app._tlKeysEdited?.(); };
      if (a.action === 'list') return { lanes: K.lanesOf(take).map(c => ({ address: c.address, label: c.label, keys: c.keys, ...(c.follow ? { follow: c.follow } : {}) })) };
      if (!a.address) throw new Error('Give an address');
      if (a.action === 'set') { const lane = K.setKey(take, a.address, a.t ?? 0, a.v, a.ease || 'ease'); refresh(); return { address: a.address, keys: lane.keys }; }
      if (a.action === 'remove') { const ok = K.removeKey(take, a.address, a.t ?? 0); refresh(); return { removed: ok }; }
      if (a.action === 'clear') { const ok = K.clearLane(take, a.address); refresh(); return { cleared: ok }; }
      if (a.action === 'value') { const lane = K.laneFor(take, a.address); return { value: lane ? K.laneValue(lane, (a.t ?? 0) - lane.start, lane.meta || null) : null }; }
      if (a.action === 'follow') { const p = app.param?.(a.address); const lane = K.followSound(take, a.address, a.signal, { lo: a.lo ?? (Number.isFinite(p?.min) ? p.min : 0), hi: a.hi ?? (Number.isFinite(p?.max) ? p.max : 1), release: a.release }, p?.label); refresh(); return { address: a.address, follow: lane.follow }; }
      throw new Error('Unknown action');
    } },
    // Everything the keys and the command palette (Cmd+K, and / at the pointer) can do, by name: one registry, so nothing in the interface is out of reach here.
    { name: 'ams_commands', description: 'List the studio commands (everything the shortcuts and the command palette do: frame the selection, fit the board, group, tools, panels, exports, …) with their ids and keys; query ranks them the way the palette does, with the current selection as context. Run one with ams_command.', inputSchema: S({ query: str('Words to search for, e.g. "fit" or "group"'),offset:num('Skip earlier matches'), limit:num('Maximum results, 1 to 500') }), run: (a) => {
      const all = buildCommands(app), ctx = contextOf(app);
      const list = a.query ? rank(app, all, String(a.query), ctx) : all;
      const offset=Math.max(0,Number(a.offset)||0), limit=Math.min(500,Math.max(1,Number(a.limit)||60));
      return { context: { selected: ctx.sel, hovered: ctx.hover }, total:list.length, commands: list.slice(offset, offset+limit).map(c => ({ id: c.id, shortcutId:c.sc, name: c.name, category: c.category, keys: c.keys || undefined, hint: c.hint || undefined })), slash: slashCommands(app).map(c => ({ id: `/${c.name}`, args: c.args, doc: c.doc })) };
    } },
    { name: 'ams_command', description: 'Run a studio command by id or exact name (from ams_commands), a slash command ("/grid off"), or a plain phrase about the selection ("change the fill to red", "opacity 50", "ink brush", "hide it"). It acts on the current selection like the user\'s own key would.', inputSchema: S({ id: str('A command id (e.g. view.frameSelection), its name, or /name'), arg: str('Argument, for a slash command') }, ['id']), run: async (a) => {
      const id = String(a.id);
      if (id.startsWith('/')) { const [n, ...rest] = id.slice(1).split(/\s+/); const s = slashCommands(app).find(x => x.name === n); if (!s) throw new Error(`No slash command ${id}`); await s.run(a.arg ?? rest.join(' ')); return { ok: true, ran: `/${n}` }; }
      const c = buildCommands(app).find(x => x.id === id || x.sc === id || x.name === id) || intentCommand(app, id);
      if (!c) throw new Error(`No command “${id}” (ams_commands lists them)`);
      app.emit('command', c.sc || c.id);
      await c.run();
      return { ok: true, ran: c.name };
    } },
    { name: 'ams_requests', description: 'The request log of the quick field: each phrase, which layer answered (phrase = instant grammar, command, model), the tool calls the model made, whether it failed, and whether it was undone within 30 s (a sign it was wrong). list {limit?, layer?, problems?: only failed or undone}; summary; clear. Use it to see where the assistant needs help.', inputSchema: S({ action: { type: 'string', enum: ['list', 'summary', 'clear'] }, limit: num('How many (latest first, default 20)'), layer: str('phrase | command | model'), problems: { type: 'boolean' } }), run: (a) => {
      const R = app.requests;
      if (a.action === 'clear') { R.clear(); return { ok: true }; }
      if (a.action === 'summary') return R.summary();
      let l = [...R.list].reverse();
      if (a.layer) l = l.filter(r => r.layer === a.layer);
      if (a.problems) l = l.filter(r => r.ok === false || r.undone);
      return { summary: R.summary(), requests: l.slice(0, a.limit || 20) };
    } },
    { name: 'ams_undo', description: 'Undo (or redo with redo:true).', inputSchema: S({ redo: { type: 'boolean' } }), run: (a) => ({ ok: a.redo ? app.store.redo() : app.store.undo() }) }
  ];
}

/** The Decide panel mounts lazily; tools open it first. */
function decide(app) {
  if (!app.decidePanel) app.docks.open('decide');
  return app.decidePanel;
}

function pendingView(app) {
  const p = app.decider?.pending;
  if (!p) return null;
  return { state: p.state, questions: Object.fromEntries(Object.entries(p.questions).map(([k, q]) => [k, { type: q.type, instructions: q.instructions, options: q.criteria }])) };
}

/** Accept [[x,y],...], a single [x,y], or a flat [x,y,x,y,...] list; reject anything else clearly. */
/** Marks named the way people name them: an id, "selected"/"it", "all", a shape ("circle", "square"), a role ("line", "point"), a color ("red"), a label, "last". */
function resolveMarks(app, spec) {
  const els = app.store.doc.elements, list = (Array.isArray(spec) ? spec : [spec]).filter(v => v != null && v !== '').map(String);
  const out = new Set();
  const hue = hex => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return null; const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 25) return mx > 200 ? 'white' : mx < 60 ? 'black' : 'grey'; const d = mx - mn, hh = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; const deg = hh * 60; return deg < 15 || deg >= 340 ? 'red' : deg < 45 ? 'orange' : deg < 70 ? 'yellow' : deg < 165 ? 'green' : deg < 200 ? 'cyan' : deg < 260 ? 'blue' : deg < 340 ? 'purple' : null; };
  for (const raw of list) {
    const w = raw.toLowerCase().replace(/^(?:the|a|an|that|this|my)\s+/, '').replace(/\s+(?:one|shape|mark)s?$/, '').trim();
    const byId = els.find(e => e.id === raw);
    if (byId) { out.add(byId.id); continue; }
    let hit = [];
    if (/^(?:selected|selection|it|this|them|these|those)$/.test(w)) hit = els.filter(e => app.canvas.selected.has(e.id));
    else if (w === 'all' || w === 'everything') hit = els;
    else if (w === 'last' || w === 'newest') hit = els.slice(-1);
    else if (/^(?:circles?|rounds?|ellipses?|ovals?|discs?|disks?)$/.test(w)) hit = els.filter(e => e.role === 'plane' && e.points.length > 6);
    else if (/^(?:squares?|rect(?:angle)?s?|boxes|box)$/.test(w)) hit = els.filter(e => e.role === 'plane' && e.points.length >= 3 && e.points.length <= 6);
    else if (/^(?:lines?|strokes?|curves?)$/.test(w)) hit = els.filter(e => e.role === 'line');
    else if (/^(?:points?|dots?)$/.test(w)) hit = els.filter(e => e.role === 'point');
    else if (/^(?:planes?|fills?)$/.test(w)) hit = els.filter(e => e.role === 'plane');
    else { const cw = w.split(' ').find(x => ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'white', 'black', 'grey', 'gray'].includes(x)); hit = cw ? els.filter(e => hue(e.fill || e.color) === (cw === 'gray' ? 'grey' : cw)) : els.filter(e => e.label && e.label.toLowerCase() === w); }
    // (a shape word plus a color: "the red circle")
    const cw2 = w.split(' ').find(x => ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'white', 'black', 'grey', 'gray'].includes(x));
    if (!hit.length && cw2) { const rest = w.split(' ').filter(x => x !== cw2).join(' '); hit = resolveMarks(app, rest).map(id => els.find(e => e.id === id)).filter(e => hue(e.fill || e.color) === (cw2 === 'gray' ? 'grey' : cw2)); }
    for (const e of hit) out.add(e.id);
  }
  return [...out];
}

function normalizePoints(pts) {
  if (Array.isArray(pts) && pts.length && pts.every(p => p && typeof p === 'object' && !Array.isArray(p) && 'x' in p && 'y' in p)) pts = pts.map(p => [Number(p.x), Number(p.y)]);   // ({x, y} objects)
  if (!Array.isArray(pts) || !pts.length) throw new Error('points must be a list like [[x, y], [x, y]]');
  if (pts.every(p => Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))) return pts.map(p => p.map(Number));
  if (pts.every(v => Number.isFinite(Number(v))) && pts.length % 2 === 0) { const out = []; for (let i = 0; i < pts.length; i += 2) out.push([Number(pts[i]), Number(pts[i + 1])]); return out; }
  throw new Error('points must be a list like [[x, y], [x, y]] (numbers in artboard units)');
}

/** A document with only one board's marks (for rendering a board's score alone). */
function boardOnly(doc, key) {
  const b = findBoard(doc, key);
  if (!b) throw new Error(`No board “${key}”`);
  return { ...doc, elements: doc.elements.filter(e => (e.board || MAIN) === b.id) };
}

function loadScore(app, source, seed, by, title) {
  // Into the active board: its marks are replaced, the other boards and the blackboard stay.
  const res = runScoreInto(app.store.doc, source, { board: app.activeBoard || 'main', seed, by });
  if (res.doc) { res.doc.title = title || app.store.doc.title; app.loadDocument(res.doc, 'agent score'); }
  return res;
}

export function initWorkbenchMCP(app) {
  const tools = workbenchTools(app);
  const byName = Object.fromEntries(tools.map(t => [t.name, t]));
  // Every tool also takes `narrate`: one sentence shown to the user while the action plays.
  const listTools = () => tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema: { ...inputSchema, properties: { ...(inputSchema.properties || {}), narrate: { type: 'string', description: 'Optional: one sentence shown to the user while this action plays' } } } }));
  app.sessions = app.sessions || new SessionRecorder(app);
  /** Run a tool the way a user would see it: guide cursor, narration, then the action. */
  const callTool = async (name, args = {}, { replay = false, quiet = false, task = false, signal } = {}) => {   // quiet: no guide cursor, no pauses (the quick command field)
    signal?.throwIfAborted();
    // Names a model is likely to guess, mapped to the real tool (and what they are called with kept as is).
    const COMMANDS = { ams_duplicate: 'edit.duplicate', ams_group: 'edit.group', ams_ungroup: 'edit.ungroup', ams_select_all: 'edit.selectAll', ams_frame: 'view.frameSelection', ams_fit: 'view.fit' };
    const ALIAS = { ams_edit: 'ams_update', ams_modify: 'ams_update', ams_change: 'ams_update', ams_set: 'ams_update', ams_remove: 'ams_delete', ams_create: 'ams_add', ams_draw: 'ams_add', ams_move: 'ams_transform', ams_scale: 'ams_transform', ams_resize: 'ams_transform', ams_rotate: 'ams_transform' };
    if (!Object.hasOwn(byName, name) && Object.hasOwn(COMMANDS, name)) { args = { id: COMMANDS[name] }; name = 'ams_command'; }
    else if (!Object.hasOwn(byName, name) && Object.hasOwn(ALIAS, name)) name = ALIAS[name];
    const t = Object.hasOwn(byName, name) && byName[name];
    if (!t) { const near = Object.keys(byName).filter(n => n.split('_').some(w => w.length > 2 && name.includes(w))).slice(0, 6); throw new Error(`Unknown tool ${name}.${near.length ? ` Did you mean: ${near.join(', ')}?` : ''} ams_add draws, ams_update changes, ams_transform moves or scales, ams_delete removes, ams_command runs things like edit.duplicate`); }
    const { narrate, ...rest } = args || {};
    const g = app.guide;
    // Lesson transport and inspections must not start agent takes, narrate over the tutor or record themselves.
    if (['ams_learn','ams_walkthrough','ams_task'].includes(name)) return t.run(rest);
    app.emit('tool-call', name, rest, { replay, quiet, summary: summarize(name, rest) });
    const inspection = (name==='ams_sketch' && (!rest.action || rest.action==='inspect')) || (name === 'ams_physics' && (!rest.action || rest.action === 'state')) ||
      (name === 'ams_toolbar' && rest.shown === undefined) || (name === 'ams_circuit' && (!rest.action || ['list','inspect'].includes(rest.action))) ||
      (name === 'ams_body' && !['type','shape','collisionMask'].some(k => k in rest));
    const visible = !inspection && (!READ_ONLY.test(name) || rest.open);
    const direct = name === 'ams_act' || name === 'ams_answer' || name === 'ams_pi';
    const tabsBefore = { ...app.docks.state.active };
    if (name === 'ams_act' && app.agentControls) app.log('Agent → ' + rest.action + ' ' + (rest.id || 'canvas'), 'agent');
    if (visible && !direct) {
      const brief = JSON.stringify(rest, (k, v) => (typeof v === 'string' && v.length > 60 ? v.slice(0, 57) + '…' : Array.isArray(v) && v.length > 4 ? `[${v.length}]` : v));
      app.log(`Agent → ${name.replace(/^ams_/, '')} ${brief === '{}' ? '' : brief}`, 'agent');
      if (!replay) app.sessions.record(name, args);
      if (!quiet) {
        app.sayAuto = !narrate;   // automatic lines label the action; only real narration becomes a caption
        g?.say(narrate || summarize(name, rest), replay ? 'Replay' : 'Agent');
        app.sayAuto = false;
        try { await SHOW[name]?.(g, rest, app); } catch { /* showing is best effort */ }
      }
    }
    try {
      signal?.throwIfAborted();
      const take = app.recorder?.take;
      const capture = take?.source === 'lesson' ? { take, index: take.clips.length, args: structuredClone(rest),boards:app.store.doc.boards.map(b=>b.id) } : null;
      const out = await t.run(rest);
      app.emit('tool-result', name, capture?.args || rest, out, capture);
      if (visible && !quiet && (name === 'ams_run_score' || (name === 'ams_exercise' && rest.load)) && !out?.error) await revealScore(g, app);
      return out;
    } catch (err) { app.log(`Agent ${name} failed: ${err.message}`, 'error'); throw err; }
    finally {
      // Showing an action may switch dock tabs; keep a conversation (Assistant) in view.
      if (!direct && !task && !['ams_panel','ams_layout','ams_command'].includes(name)) for (const [dock, id] of Object.entries(tabsBefore)) if (id === 'assistant' && app.docks.state.active[dock] !== id) { app.docks.state.active[dock] = id; app.docks.render(); }
    }
  };
  tools.push(
    { name: 'ams_show', description: 'Show something without changing it: move the guide cursor to a target (tool:<id>, panel:<id>, button:<id>, view:picture|process, stage:<name>, title, menu) and narrate.', inputSchema: S({ target: str(''), text: str('') }), run: async (a) => { if (a.text) app.guide.say(a.text, 'Agent'); if (a.target) await app.guide.moveTo(a.target); return { ok: true }; } },
    { name: 'ams_sessions', description: 'Recorded agent sessions (each starts from a baseline). action "replay" shows how a result was made, step by step with the guide; pace 0 instant, 0.5 fast, 1 normal, 2 slow.', inputSchema: S({ action: str('list | replay'), id: str('Session id (default: latest)'), pace: num('') }), run: async (a) => {
      if (a.action === 'replay') { if (a.pace !== undefined) app.guide.pace = a.pace; return app.sessions.replay(a.id, callTool); }
      return app.sessions.list();
    } }
  );
  for (const t of tools.slice(-2)) byName[t.name] = t;
  window.ams = { listTools, callTool, app, diagnostics: minutes => console.log(app.diagnostics?.(minutes)) };

  window.webmcp = window.ams;
  window.ams.learn = args => callTool('ams_learn', args);
  window.ams.state = args => callTool('ams_controls', args);
  window.ams.act = args => callTool('ams_act', args);
  window.ams.readTurn = () => callTool('ams_pending');
  window.ams.answerTurn = (id, text) => callTool('ams_answer', { id, text });
  try { window.ams.webTools = registerWebTools(globalThis.document?.modelContext || globalThis.navigator?.modelContext, listTools(), callTool); }
  catch (error) { console.warn('WebMCP unavailable', error); }

  if (!import.meta.env?.DEV) return;
  const tab = Math.random().toString(36).slice(2);
  const hello = () => fetch('/__ams/hello', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tab, title: document.title, url: location.href, tools: listTools() }) }).catch(() => {});
  const handle = async ({ id, name, args }) => {
    let body;
    try { const result = name === 'tools/list' ? listTools() : await callTool(name, args); body = { id, result: JSON.parse(JSON.stringify(result ?? null)) }; }
    catch (err) { body = { id, error: err?.message || String(err) }; }
    fetch('/__ams/result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  };
  (async function poll() {
    await hello();
    for (;;) {
      try {
        const res = await fetch(`/__ams/poll?tab=${tab}`);
        if (res.status === 404) { await hello(); continue; }
        if (res.status === 200) handle(await res.json());
      } catch { await new Promise(r => setTimeout(r, 2000)); }
    }
  })();
}

export { normalizeElement };
