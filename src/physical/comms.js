import parser from './firmata/FirmataParser.js?raw';
import client from './firmata/FirmataClient.js?raw';
import { embedComms } from './sim/commsCode.js';
import { basePath } from './shared/basePath.js';
import { fetchJSON } from './shared/loadJSON.js';
import { buildInput, buildKey } from './project.js';

// Keep the selected adapter editable with the student's source, including when
// the sketch leaves Studio as a p5comp archive or standalone p5 folder.
export const adapter = (source, api) => embedComms(source, api, { parser, client });

const firmataSketch = `// StandardFirmata · turn the A0 knob to change the disk.
function setup() {
  createCanvas(440, 340);
  arduinoComms.onReady = async board => {
    await board.setPinMode('A0', 'ANALOG');
    await board.setPinMode('D13', 'OUTPUT');
  };
}

function draw() {
  const input = arduinoComms.board?.pins.find(pin => pin.id === 'A0');
  const value = input?.value;
  background('#222426');
  noStroke();
  fill('#72c9bd');
  circle(width / 2, 145, 20 + (value ?? 0) / 5);
  textAlign(CENTER);
  textSize(18);
  text(value == null ? 'Waiting for Firmata' : 'A0   ' + value, width / 2, 294);
}

function mousePressed() {
  const board = arduinoComms.board;
  const led = board?.pins.find(pin => pin.id === 'D13');
  if (led) board.write('D13', led.value ? 0 : 1);
}`;

export async function firmataProject(type) {
  const text = async path => {
    const r = await fetch(basePath(path));
    if (!r.ok) throw Error('Missing ' + path);
    return r.text();
  };
  const [demo, arduino, hex] = await Promise.all([
    fetchJSON(basePath('examples/servo-knob.json'), 'Knob circuit'),
    text('examples/StandardFirmata.ino'), text('firmata/firmware/firmata-' + type + '.hex')
  ]);
  const diagram = {
    version: 1,
    parts: demo.diagram.parts.filter(p => p.id !== 'servo').map(p => p.id === 'board'
      ? { ...p, type: 'wokwi-arduino-' + type, label: type === 'uno' ? 'Uno' : 'Mega' }
      : { ...p, left: type === 'uno' ? 476 : 620, top: 170 }),
    connections: demo.diagram.connections.filter(([a, b]) => ![a, b].some(pin => pin.startsWith('servo:')))
      .map(([a, b, color]) => [a, b, color, []])
  };
  const workbench = { name: 'Firmata · ' + type.toUpperCase(), arduinoName: 'StandardFirmata.ino' };
  const input = buildInput({ code: arduino, circuit: { diagram, workbench } });
  return { diagram, arduino, workbench, api: 'firmata', p5: { firmata: adapter(firmataSketch, 'firmata') },
    artifact: { source: arduino, buildKey: buildKey(input), hex, compiler: 'Bundled StandardFirmata' } };
}
