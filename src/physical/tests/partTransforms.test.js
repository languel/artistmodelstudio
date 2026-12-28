import { expect, test } from 'vitest';
import { partPoint, rotationFromDrag, scaleFromDrag } from '../sim/partGeometry.js';
import { actuatorPivot, servoHornTip } from '../sim/physics/actuators.js';
import { validateDiagram } from '../sim/circuit.js';

const size = { w: 120, h: 80 };
const part = { id: 'servo', type: 'wokwi-servo', left: 10, top: 20, rotate: 31, attrs: {} };

test('resizing a rotated device keeps the opposite pin fixed', () => {
  const scaled = { ...part, ...scaleFromDrag(part, size, 'se', 60, 55, false, false) };
  const origin = { x: 0, y: 0 };
  const pin = partPoint(part, origin, size);
  const anchor = partPoint(scaled, origin, size);
  expect(anchor.x).toBeCloseTo(pin.x);
  expect(anchor.y).toBeCloseTo(pin.y);
  expect(scaled.scaleX).not.toBeCloseTo(scaled.scaleY);
  validateDiagram({ parts: [scaled], connections: [] });
  expect(rotationFromDrag(0, 0, Math.PI / 5)).toBeCloseTo(36);
  expect(rotationFromDrag(0, 0, Math.PI / 5, true)).toBe(30);
});

test('centered proportional scaling moves the servo shaft and horn with its artwork', () => {
  const resize = scaleFromDrag(part, size, 'nw', -50, -36, true, true);
  expect(resize.left).toBe(part.left);
  expect(resize.top).toBe(part.top);
  expect(resize.scaleX).toBe(resize.scaleY);
  const before = actuatorPivot(part), after = actuatorPivot({ ...part, ...resize });
  const tip = servoHornTip(after, 90);
  expect(Math.hypot(tip.x - after.x, tip.y - after.y)).toBeCloseTo(before.hornTipRadius * resize.scaleX);
  expect(after.x).not.toBeCloseTo(before.x);
});
