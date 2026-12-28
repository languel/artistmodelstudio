import { controllerOf, sketchOf as arduinoSource } from './controller.js';
/** The Arduino holds its firmware source and linked boards keep their own code. The circuit carries the
 * remaining p5comp data so a return trip also preserves helper files, assets and takes. */
import { BLINK } from './blink.js';
import { importPart, isPart } from '../process/parts.js';
import { boardById, boardDoc, boardsOf, newBoardId, nextBoardPlace } from '../process/boards.js';
import { validateProject } from './sim/validateProject.js';
import { isAVRBoard } from './sim/circuit.js';
import { boardKind as avrKind } from './sim/avrBoards.js';
import { validateCompileInput } from './shared/compile/sketch.js';

export const isSource = name => /\.(ino|h|hpp|cpp|c)$/i.test(name);
export const targetOf = diagram => {
  const targets = diagram.parts.filter(p => isAVRBoard(p.type));
  if (targets.length > 1) throw Error('Keep one AVR board per circuit.');
  return targets.length ? avrKind(targets[0].type) : null;
};
// A drawing has its own executable Studio code. Never feed it to the AVR compiler.
export function buildInput(board) {
  const { diagram, workbench } = board.circuit;
  const target = targetOf(diagram);
  if (!target) throw Error('Add an Uno, Nano or Mega to compile Arduino code.');
  const files = Object.fromEntries(Object.entries(workbench.files || {}).filter(([name]) => isSource(name)));
  const input = { board: target, source: arduinoSource(board), files };
  validateCompileInput(input);
  return input;
}
export const buildKey = ({ board, source, files }) => source + JSON.stringify(files) + (board === 'uno' ? '' : board);
export function matchingFirmware(artifact, input) {
  return artifact?.buildKey === buildKey(input) && artifact.source === input.source && /^:[\da-f]/i.test(artifact.hex || '');
}

export function splitProject(data) {
  const project = structuredClone(validateProject(data));
  const { arduino = '', p5 = {}, diagram = project, canvas = {}, controls = {}, workbench = {}, artifact, api = 'webserial' } = project;
  const sketch = p5[api] ?? p5.webserial ?? p5.native ?? '';
  delete p5[api];
  // The old camera belongs to a different viewport. Fit the circuit on first view.
  const { camera, ...view } = canvas;
  const circuit = { diagram, controls, workbench, api, p5, canvas: view, baud: Number(arduino.match(/Serial\.begin\(\s*(\d+)/)?.[1]) || (api === 'firmata' ? 57600 : 9600) };
  if (artifact) {
    try { if (matchingFirmware(artifact, buildInput({ code: arduino, circuit }))) circuit.artifact = artifact; }
    catch { /* A diagram or sketch can still be edited before it builds. */ }
  }
  return { code: arduino, sketch, circuit };
}

// Keep original p5comp layout and media metadata, but let students edit the
// drawing and lesson notes on real Studio boards. Resolve IDs again on export.
function materialBoards(doc, circuit) {
  const { drawing, references } = circuit.workbench;
  const links = [];
  if (Array.isArray(references)) {
    let y = 0;
    const x = nextBoardPlace(doc).x;
    for (const [index, note] of references.entries()) {
      if (note?.kind !== 'note' || typeof note.source !== 'string') continue;
      const id = newBoardId(doc);
      const height = Math.min(1400, Math.max(180, Number(note.height) || 320));
      doc.boards.push({ kind: 'markdown', id, title: note.name || 'Circuit notes', code: note.source,
        x, y, width: Math.min(900, Math.max(360, Number(note.width) || 420)), height,
        ground: /^#[0-9a-f]{6}$/i.test(note.background) ? note.background : doc.artboard.ground });
      links.push({ id, index });
      y += height + 60;
    }
  }
  if (isPart(drawing) && drawing.elements?.length && !drawing.boards?.length) {
    const copy = { ...drawing, meta: { ...drawing.meta, part: 'board' } };
    const [id] = importPart(doc, copy).boards;
    const board = doc.boards.find(b => b.id === id);
    board.title = (circuit.workbench.name || 'Circuit') + ' · drawing';
    links.push({ id, drawing: true });
  }
  if (links.length) circuit.materials = links;
}

function exportWorkbench(doc, circuit) {
  if (!circuit.materials?.length) return circuit.workbench;
  const result = { ...circuit.workbench };
  if (result.references) result.references = [...result.references];
  for (const link of circuit.materials) {
    const b = boardById(doc, link.id);
    if (!b) continue;
    if (link.drawing) {
      const { artboard, elements, brushes, stages, groups, lines } = boardDoc(doc, link.id);
      result.drawing = { ...result.drawing, artboard, elements, brushes, stages, groups, lines };
    } else if (result.references?.[link.index]) {
      result.references[link.index] = { ...result.references[link.index], name: b.title, source: b.code || '' };
    }
  }
  return result;
}

export function exportProject(doc, board) {
  const { diagram, controls, p5, api, canvas, artifact } = board.circuit;
  const workbench = exportWorkbench(doc, board.circuit);
  const sketch = boardsOf(doc).find(b => b.kind === 'p5' && b.arduinoId === board.id);
  const portable = structuredClone(diagram);
  const controller = controllerOf({ diagram: portable });
  if (controller) delete controller.sketch;
  const data = { version: 2, diagram: portable, controls, workbench, canvas, api, arduino: arduinoSource(board), p5: { ...p5, [api]: sketch?.code || '' } };
  try { if (matchingFirmware(artifact, buildInput(board))) data.artifact = artifact; }
  catch { /* Preserve unfinished work with no stale firmware. */ }
  return data;
}

/** One undo step adds a slide of independent, editable native boards. */
export function addProject(store, data, title) {
  const { code, sketch, circuit } = splitProject(data);
  const name = title || circuit.workbench.name || 'Arduino';
  const size = /createCanvas\(\s*(\d+)\s*,\s*(\d+)/.exec(sketch);
  const pw = Math.min(960, Math.max(320, Number(size?.[1]) || 480));
  const ph = Math.min(720, Math.max(220, Number(size?.[2]) || 340));
  const cw = circuit.workbench.physics?.bodies?.length ? 940 : 730;
  const ch = Math.max(490, ph);
  const right = Math.max(490, pw);
  const width = cw + right + 100, height = ch + 468;
  return store.change('add physical computing project', doc => {
    const origin = nextBoardPlace(doc, width, height, 140);
    const add = (kind, title, left, top, w, h, fields = {}) => {
      const board = { id: newBoardId(doc), title, kind, x: origin.x + left, y: top, width: w, height: h, ground: '#1e1e1e', ...fields };
      doc.boards.push(board);
      return board;
    };
    const frame = add('frame', name, 0, 0, width, height, { ground: 'transparent' });
    const controller = controllerOf(circuit);
    if (controller) controller.sketch = code;
    const arduinoPart = controller?.id;
    const arduino = add('arduino', name + ' · circuit', 30, 56, cw, ch, { code, circuit });
    const p5 = add('p5', name + ' · p5', cw + 70 + (right - pw) / 2, 56, pw, ph, { arduinoId: arduino.id, arduinoPart, code: sketch, live: true });
    add('code', circuit.workbench.arduinoName || 'sketch.ino', 30, ch + 108, cw, 330, { of: arduino.id, arduinoPart, codeFontSize: 16 });
    add('code', circuit.workbench.p5Name || 'sketch.js', cw + 70, ph + 108, right, ch - ph + 330, { of: p5.id, codeFontSize: 16 });
    materialBoards(doc, circuit);
    return { frame, arduino, p5 };
  });
}

export async function readProject(file) {
  if (/\.zip$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import('fflate');
    let matched = false;
    const data = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter(item) {
        if (matched || !/(^|\/)p5comp\.json$/i.test(item.name) || item.originalSize >= 64 * 1024 * 1024) return false;
        matched = true;
        return true;
      }
    });
    const entry = Object.values(data)[0];
    if (!entry) throw Error('This ZIP has no p5comp.json project under 64 MB.');
    return JSON.parse(strFromU8(entry));
  }
  if (/\.ino$/i.test(file.name)) {
    const data = blankProject('uno');
    data.arduino = await file.text();
    data.workbench.arduinoName = file.name;
    data.workbench.name = file.name.slice(0, -4);
    return data;
  }
  return JSON.parse(await file.text());
}

export function blankProject(type = 'uno') {
  const basic = type !== 'analog';
  return {
    workbench: { name: basic ? 'Arduino ' + ({ uno: 'Uno', mega: 'Mega', nano: 'Nano' })[type] : 'Analog circuit' },
    diagram: { version: 1, parts: basic ? [{ id: type, type: 'wokwi-arduino-' + type, left: 50, top: 60, attrs: {} }] : [], connections: [] },
    arduino: basic ? BLINK : '', api: 'native',
    p5: { native: `function setup() {
  createCanvas(440, 340);
}

function draw() {
  background(32);
  noStroke();
  fill(ams.serial.signals.led ? '#f6bc60' : '#484848');
  circle(width / 2, height / 2, 140);
}

function mousePressed() {
  ams.serial.writeLine("toggle");
}` }
  };
}
