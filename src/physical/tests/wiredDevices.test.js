import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolveCircuit } from '../sim/circuit.js';
import { UnoRuntime, F_CPU } from '../sim/runtime.js';
import { digitalLevels } from '../sim/inputModels.js';
import { ELEMENTS } from '../sim/elements.js';

function circuit(parts) {
  const diagram = { version: 1, parts: [], connections: [] };
  for (const [id, type, pins] of [['board', 'arduino-uno', {}], ...parts]) {
    diagram.parts.push({ id, type: 'wokwi-' + type, left: 50, top: 50, attrs: {} });
    for (const [pin, target] of Object.entries(pins))
      diagram.connections.push(['board:' + target, id + ':' + pin, '#888888']);
  }
  return resolveCircuit(diagram);
}

const hex = name => readFileSync(new URL('./fixtures/' + name + '.hex', import.meta.url), 'utf8');
const power = { VCC: '5V', GND: 'GND.1' };

test('the only layout-only catalog entries are unsupported controller targets', () => {
  expect(ELEMENTS.filter(item => !item.modeled).map(item => item.type).sort()).toEqual([
    'wokwi-esp32-devkit-v1', 'wokwi-franzininho', 'wokwi-nano-rp2040-connect'
  ]);
});

test('compiled SPI + Wire code writes OLED and TFT pixels then saves and reopens a file with SD.h', () => {
  const topology = circuit([
    ['oled', 'ssd1306', { GND: 'GND.1', VIN: '5V', DATA: 'A4', CLK: 'A5' }],
    ['tft', 'ili9341', { ...power, CS: '8', 'D/C': '9', MOSI: '11', SCK: '13' }],
    ['sd', 'microsd-card', { ...power, DI: '11', DO: '12', CS: '10', SCK: '13' }]
  ]);
  let out = '';
  const run = new UnoRuntime(hex('spi'), topology, {}, b => { out += String.fromCharCode(b); });
  run.advance(F_CPU * .65);
  expect(out.trim().split(/\s+/)).toEqual(['0', 'Card', 'ready', 'Studio']);
  const { tft, oled } = run.snapshot().parts;
  expect(tft.displayOn && oled.displayOn).toBe(true);
  expect([...tft.tft.slice(241, 243)]).toEqual([0xf800, 0x07e0]);
  expect([...oled.oled.slice(0, 2)]).toEqual([126, 255]);
  expect(run.snapshot().parts.tft).toBeUndefined();
});

test('EEPROM, load cell, DHT sign and checksum, quadrature, dial, IR and switch through compiled GPIO code', () => {
  const topology = circuit([
    ['dht', 'dht22', { ...power, SDA: '4' }],
    ['hx', 'hx711', { ...power, DT: '5', SCK: '6' }],
    ['dial', 'rotary-dialer', { GND: 'GND.1', PULSE: '7', DIAL: '8' }],
    ['enc', 'ky-040', { ...power, CLK: '2', DT: '10', SW: '9' }],
    ['ir', 'ir-receiver', { ...power, DAT: '3' }],
    ['remote', 'ir-remote', {}]
  ]);
  let out = '';
  const controls = { dht: [-12.5, 62.5], hx: 123457, dial: [0, 0], enc: [0, false], remote: [0, 0] };
  const run = new UnoRuntime(hex('pulse'), topology, controls, b => { out += String.fromCharCode(b); });
  run.advance(F_CPU * .05);
  expect(out.trim().split(/\s+/).map(Number)).toEqual([42, 255, 123457, 2, 113, 128, 125, 112]);
  run.setControls({ ...controls, enc: [3, true], dial: [3, 1], remote: [162, 1] });
  run.advance(F_CPU * .5);
  expect(out.trim().endsWith('3,3,34,0')).toBe(true);
});

test('both changeover contacts switch together, including with the coil open', () => {
  for (const active of [true, false]) {
    const t = circuit([['relay', 'ks2e-m-dc5', {
      COIL1: '5V', ...(active ? { COIL2: 'GND.1' } : {}),
      P1: '5V', NO1: '2', NC1: '3', P2: '5V', NO2: '4', NC2: '5'
    }]]);
    const run = new UnoRuntime(hex('pulse'), t);
    expect(run.snapshot().parts.relay.energized).toBe(active);
    const levels = digitalLevels(t, Array(20).fill(2), run.runtimeControls);
    expect(levels.slice(2, 6)).toEqual([active, !active, active, !active]);
  }
});
