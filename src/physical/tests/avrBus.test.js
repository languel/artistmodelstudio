import { test, expect } from 'vitest';
import { resolveCircuit } from '../sim/circuit.js';
import { UnoRuntime } from '../sim/runtime.js';
import project from '../../../public/physical/examples/i2c-clock.json' with { type: 'json' };

test('compiled Wire sketch drives a backpack and reads live acceleration and simulated seconds', () => {
  let serial = '';
  const runtime = new UnoRuntime(project.artifact.hex, resolveCircuit(project.diagram), project.controls,
    byte => { serial += String.fromCharCode(byte); });
  runtime.advance(5e6);
  expect(serial).toContain('0,500');
  runtime.setControls({ imu: [-.75, 0, 1, 0, 0, 0] });
  runtime.advance(17e6);
  expect(serial).toContain('1,-750');
  expect(String.fromCharCode(...runtime.snapshot().parts.lcd.characters)).toMatch(/Seconds +01 +X +-750 mg/);
});

test('missing clock wire and conflicting addresses prevent acknowledgement', () => {
  const d = structuredClone(project.diagram);
  d.connections = d.connections.filter(([, pin]) => !['imu:AD0', 'lcd:SCL'].includes(pin));
  const t = resolveCircuit(d);
  expect(t.i2c.every(device => !device.wired)).toBe(true);
  expect(t.warnings.join(' ')).toMatch(/address conflict/);
  let out = '';
  const runtime = new UnoRuntime(project.artifact.hex, t, project.controls, b => { out += String.fromCharCode(b); });
  runtime.advance(5e6);
  expect(out).toContain('0,0');
  expect(runtime.snapshot().parts.lcd.characters.every(n => n === 32)).toBe(true);
});

test('secondary SDA/SCL headers and Mega bus pins are electrically equivalent', () => {
  for (const [type, data, clock] of [['uno', 'A4.2', 'A5.2'], ['mega', 'SDA', 'SCL'], ['nano', 'A4', 'A5']]) {
    const d = structuredClone(project.diagram);
    d.parts[0].type = 'wokwi-arduino-' + type;
    for (const wire of d.connections) wire[0] = wire[0].replace('A4', data).replace('A5', clock);
    expect(resolveCircuit(d).i2c.filter(device => device.wired)).toHaveLength(3);
  }
});
