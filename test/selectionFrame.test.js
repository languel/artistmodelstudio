import { expect, test } from 'vitest';
import { frameAxes, frameBounds } from '../src/process/selectionFrame.js';
import { normalizeElement } from '../src/process/document.js';
import { resizeCursor } from '../src/workbench/icons.js';

test('rotated artwork retains local dimensions and orientation after a document round trip', () => {
  const angle = Math.PI / 5;
  const axes = frameAxes(angle);
  const points = [[0, 0], [100, 0], [100, 40], [0, 40]].map(([x, y]) => axes.world(x + 20, y + 80));
  const mark = normalizeElement(JSON.parse(JSON.stringify({ role: 'plane', points, frameAngle: angle })), 'drawing');
  expect(mark.frameAngle).toBe(angle);
  const b = frameBounds([mark], mark.frameAngle);
  expect(b.x1 - b.x0).toBeCloseTo(100);
  expect(b.y1 - b.y0).toBeCloseTo(40);
  expect(frameBounds([mark]).y1 - frameBounds([mark]).y0).toBeGreaterThan(40);
  expect(resizeCursor(1, 1, angle)).toBe('ns-resize');
});
