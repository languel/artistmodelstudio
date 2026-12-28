import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { ProcessStore, normalizeDocument } from '../../process/document.js';
import { scenePart, importPart } from '../../process/parts.js';
import { boardById, boardsOf } from '../../process/boards.js';
import { addProject, blankProject, buildInput, exportProject, matchingFirmware, readProject, splitProject } from '../project.js';
import { projectArchive } from '../sim/projectArchive.js';
import { resolveCircuit } from '../sim/circuit.js';
import { freePlacement, intersects } from '../sim/partGeometry.js';
import { UnoRuntime } from '../sim/runtime.js';
import { sensorReading } from '../sim/inputModels.js';
import { diagnostic } from '../session.js';
import examples from '../examples.json' with { type: 'json' };

const project = path => JSON.parse(readFileSync(new URL('../../../public/physical/' + path, import.meta.url)));
const blink = project('examples/one-led.json');
describe('Studio physical projects', () => {
  test('copying a scene keeps its relative layout and binds editors only to the copy', () => {
    const { doc } = new ProcessStore();
    const store = new ProcessStore(doc);
    const { arduino, p5 } = addProject(store, structuredClone(blink));
    const scene = scenePart(store.doc);
    const copy = importPart(store.doc, scene);
    const boards = copy.boards.map(id => boardById(store.doc, id));
    const physical = boards.find(b => b.kind === 'arduino');
    const sketch = boards.find(b => b.kind === 'p5');
    expect(physical.id).not.toBe(arduino.id);
    expect(sketch.arduinoId).toBe(physical.id);
    expect([sketch.x - physical.x, sketch.y - physical.y]).toEqual([p5.x - arduino.x, p5.y - arduino.y]);
    expect(boards.filter(b => b.kind === 'code').map(b => b.of)).toEqual([physical.id, sketch.id]);
  });
  test('legacy servo garden opens editable Studio notes and marks, including on a copied slide', () => {
    const store = new ProcessStore();
    const garden = project('examples/servo-garden.json');
    const { arduino } = addProject(store, garden);
    const links = arduino.circuit.materials;
    expect(links).toHaveLength(3);
    const note = links.find(link => link.index === 0);
    store.updateBoard(note.id, { code: 'Edited lesson' });
    const drawing = links.find(link => link.drawing);
    expect(store.doc.elements.some(e => e.board === drawing.id)).toBe(true);
    const data = exportProject(store.doc, boardById(store.doc, arduino.id));
    expect(data.workbench.references[0].source).toBe('Edited lesson');
    expect(data.workbench.drawing.elements[0].points[0][0]).toBeCloseTo(garden.workbench.drawing.elements[0].points[0][0]);
    const copy = importPart(store.doc, scenePart(store.doc));
    const target = copy.boards.map(id => boardById(store.doc, id)).find(b => b.circuit);
    expect(target.circuit.materials.every(link => copy.boards.includes(link.id))).toBe(true);
  });
  test('archives reject platform-specific path traversal', () => {
    for (const name of ['../secret', '..\\secret', 'C:/secret']) {
      expect(() => projectArchive({ workbench: { files: { [name]: 'x' } } })).toThrow(/filename/);
    }
  });
  test('all catalog projects split, restore and retain their selected source and board targets', () => {
    for (const path of new Set(examples.map(entry => entry.project))) {
      const data = project(path);
      const { code, circuit, sketch } = splitProject(data);
      expect(code).toBe(data.arduino || '');
      expect(sketch).toBe(data.p5?.[data.api] ?? '');
      if (resolveCircuit(circuit.diagram).board) {
        expect(matchingFirmware(circuit.artifact, buildInput({ code, circuit })), path).toBe(true);
      }
    }
  });
  test('one undo step, native code boards, helper edits, serialized scene and ZIP round trip', async () => {
    const store = new ProcessStore();
    const data = structuredClone(blink);
    data.workbench.files['helpers.h'] = '#define DELAY 50';
    const { arduino, p5 } = addProject(store, data);
    expect(boardsOf(store.doc).filter(b => b.kind === 'code').map(b => b.of)).toEqual([arduino.id, p5.id]);
    store.undo();
    expect(boardById(store.doc, arduino.id)).toBeNull();
    store.redo();
    const helper = store.addBoard({ title: 'helpers.h' });
    store.updateBoard(helper.id, { kind: 'code', of: arduino.id, codeFile: 'helpers.h' });
    store.updateBoard(p5.id, { code: 'function setup() {}' });
    const doc = normalizeDocument(JSON.parse(JSON.stringify(store.doc)));
    expect(boardById(doc, helper.id).codeFile).toBe('helpers.h');
    expect(boardById(doc, p5.id).arduinoId).toBe(arduino.id);
    const out = exportProject(doc, boardById(doc, arduino.id));
    expect(out.arduino).toBe(data.arduino);
    expect(out.p5[out.api]).toBe('function setup() {}');
    expect(out.workbench.files['helpers.h']).toBe('#define DELAY 50');
    expect(out.artifact).toBeUndefined();
    const archive = new File([projectArchive(out)], 'example.zip');
    expect(await readProject(archive)).toEqual(JSON.parse(JSON.stringify(out)));
    store.removeBoard(arduino.id);
    expect(boardById(store.doc, p5.id).arduinoId).toBeUndefined();
  });
  test('edited source and changing MCU cannot reuse a cached program', () => {
    const { code, circuit } = splitProject(blink);
    const input = buildInput({ code, circuit });
    expect(matchingFirmware(circuit.artifact, input)).toBe(true);
    expect(matchingFirmware(circuit.artifact, { ...input, board: 'mega' })).toBe(false);
    expect(matchingFirmware(circuit.artifact, { ...input, source: code + ' ' })).toBe(false);
    expect(diagnostic(Error('helpers.h:9:12: error: expected identifier'))).toEqual({ file: 'helpers.h', line: 9, message: 'expected identifier' });
  });
  test('toolbar insertion avoids existing parts within the viewport', () => {
    const box = { x: 50, y: 50, w: 200, h: 100 };
    const size = { w: 24, h: 52 };
    const spot = freePlacement({x:150,y:100}, size, [box], {x:0,y:0,w:500,h:340});
    expect(spot.fit).toBe(false);
    expect(intersects({ x: spot.left, y: spot.top, ...size }, box)).toBe(false);
  });
});

function setup(type, pins) {
  const { diagram } = blankProject();
  diagram.parts.push({ id: 'input', type: 'wokwi-' + type, left: 480, top: 50, attrs: {} });
  for (const [pin, target] of Object.entries({ VCC: '5V', GND: 'GND.1', ...pins }))
    diagram.connections.push(['uno:' + target, 'input:' + pin, 'red', []]);
  return new UnoRuntime(blink.artifact.hex, resolveCircuit(diagram), {}, () => {});
}
test('joystick axes drive separate ADC channels, select grounds when pressed', () => {
  const r = setup('analog-joystick', { HORZ: 'A0', VERT: 'A1', SEL: '2' });
  r.setControls({ input: [0, 1023, true] });
  expect(r.adc.channelValues[0]).toBe(0);
  expect(r.adc.channelValues[1]).toBe(5);
  expect(r.snapshot().parts.input.digital).toBe(false);
  r.setControls({ input: [1023, 0, false] });
  expect(r.adc.channelValues[0]).toBe(5);
  expect(r.adc.channelValues[1]).toBe(0);
  expect(r.snapshot().parts.input.digital).toBe(true);
});
test.each(['gas-sensor', 'flame-sensor', 'heart-beat-sensor', 'tilt-switch', 'ntc-temperature-sensor'])('%s drives an AVR input', type => {
  const r = setup(type, ['gas-sensor','flame-sensor'].includes(type) ? { AOUT: 'A0', DOUT: '2' } : { OUT: 'A0' });
  const ntc = type.startsWith('ntc');
  r.setControls({ input: ntc ? 25 : 1023 });
  expect(r.adc.channelValues[0]).toBeCloseTo(ntc ? 2.5 : 5, 3);
  r.setControls({ input: ntc ? 60 : 0 });
  expect(r.adc.channelValues[0]).toBeLessThan(2.5);
  expect(sensorReading({ type: 'wokwi-' + type }, ntc ? 25 : 1023).high).toBe(true);
});

test('a drawing layer compiles and exports only its Arduino sketch and survives a scene copy', () => {
  const store = new ProcessStore();
  const { circuit, code } = splitProject(blankProject('uno'));
  const drawing = "line([[40, 50], [120, 90]])";
  store.updateBoard('main', { code: drawing });
  store.updateBoard('main', { circuit: { ...circuit, layer: true, sketch: code } });
  expect(boardsOf(store.doc)).toHaveLength(1);
  store.undo();
  expect(store.doc.artboard.code).toBe(drawing);
  expect(store.doc.artboard.circuit).toBeUndefined();
  store.redo();
  const reader = store.addBoard({ title: 'Receiver' });
  store.updateBoard(reader.id, { arduinoId: 'main', code: "source('pcomp_main').signal('led')" });
  const doc = normalizeDocument(JSON.parse(JSON.stringify(store.doc)));
  const main = boardById(doc, 'main');
  expect(main.code).toBe(drawing);
  expect(buildInput(main).source).toBe(code);
  expect(exportProject(doc, main).arduino).toBe(code);
  const copy = importPart(doc, scenePart(doc));
  const [layer, receiver] = copy.boards.map(id => boardById(doc, id));
  expect(layer.circuit.sketch).toBe(code);
  expect(layer.code).toBe(drawing);
  expect(receiver.arduinoId).toBe(layer.id);
  expect(receiver.code).toBe("source('pcomp_" + layer.id + "').signal('led')");
});

test('component source, receiver and serial monitor stay together across save and scene copy', () => {
  const store = new ProcessStore();
  const { circuit } = splitProject(blankProject('uno'));
  const controller = circuit.diagram.parts[0];
  controller.sketch = 'void setup() {}\nvoid loop() {}';
  store.updateBoard('main', { code: '// Studio', circuit: { ...circuit, layer: true, sketch: '// legacy' } });
  const reader = store.addBoard({ title: 'Receiver' });
  store.updateBoard(reader.id, { kind: 'p5', arduinoId: 'main', arduinoPart: controller.id });
  const monitor = store.addBoard({ title: 'Monitor' });
  store.updateBoard(monitor.id, { kind: 'serial', of: 'main', arduinoPart: controller.id });
  const doc = normalizeDocument(JSON.parse(JSON.stringify(store.doc)));
  const ids = importPart(doc, scenePart(doc)).boards;
  const [layer, receiver, serial] = ids.map(id => boardById(doc, id));
  expect(layer.code).toBe('// Studio');
  expect(buildInput(layer).source).toBe(controller.sketch);
  const portable = exportProject(doc, layer);
  expect(portable.arduino).toBe(controller.sketch);
  expect(portable.diagram.parts[0].sketch).toBeUndefined();
  expect(receiver).toMatchObject({ arduinoId: layer.id, arduinoPart: controller.id });
  expect(serial).toMatchObject({ kind: 'serial', of: layer.id, arduinoPart: controller.id });
});
