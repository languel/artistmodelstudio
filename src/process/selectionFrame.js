import { noteCorners } from './notes.js';

// Geometry is already in world coordinates. The angle records the axes used
// by the editing frame, so it must never rotate the artwork a second time.
export const frameAngle = e => e.role === 'note' ? e.note?.angle || 0 : e.frameAngle || 0;

export function frameAxes(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    local: (x, y) => [x * c + y * s, y * c - x * s],
    world: (x, y) => [x * c - y * s, y * c + x * s]
  };
}

export function frameBounds(marks, angle = 0) {
  const { local } = frameAxes(angle);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of marks) {
    for (const point of e.role === 'note' ? noteCorners(e) : e.points) {
      const [x, y] = angle ? local(point[0], point[1]) : point;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y);
      x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null;
}
