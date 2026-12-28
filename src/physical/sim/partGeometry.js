export const BREADBOARD_HOLE_RADIUS = 1.8;
export const CONNECTION_DOT_RADIUS = BREADBOARD_HOLE_RADIUS * 1.12;
export const usesOriginalColors = (p) =>
  !p.attrs?.tint && p.attrs?.appearance !== "gray";
// Match CSS rotate(...) scale(...) about the component body's center.
export function partPoint(p, q, size) {
  const a = ((p.rotate || 0) * Math.PI) / 180;
  const x = (q.x - size.w / 2) * (p.scaleX ?? 1) * (p.flipX ? -1 : 1);
  const y = (q.y - size.h / 2) * (p.scaleY ?? 1) * (p.flipY ? -1 : 1);
  return {
    x: p.left + size.w / 2 + x * Math.cos(a) - y * Math.sin(a),
    y: p.top + size.h / 2 + x * Math.sin(a) + y * Math.cos(a),
  };
}
export function partBounds(p, size) {
  const corners = [
    { x: 0, y: 0 },
    { x: size.w, y: 0 },
    { x: 0, y: size.h },
    { x: size.w, y: size.h },
  ].map((q) => partPoint(p, q, size));
  const x = Math.min(...corners.map((q) => q.x)),
    y = Math.min(...corners.map((q) => q.y));
  return {
    id: p.id,
    x,
    y,
    w: Math.max(...corners.map((q) => q.x)) - x,
    h: Math.max(...corners.map((q) => q.y)) - y,
  };
}
export function intersects(a, b) {
  return (
    a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y
  );
}
export function lineInBox(points, b) {
  // Liang-Barsky clipping catches lines through the box, without bounding-box false positives.
  return points.slice(1).some((q, i) => {
    const p = points[i],
      dx = q.x - p.x,
      dy = q.y - p.y;
    let lo = 0,
      hi = 1;
    for (const [u, v] of [
      [-dx, p.x - b.x],
      [dx, b.x + b.w - p.x],
      [-dy, p.y - b.y],
      [dy, b.y + b.h - p.y],
    ]) {
      if (u === 0) {
        if (v < 0) return false;
      } else {
        const t = v / u;
        if (u < 0) lo = Math.max(lo, t);
        else hi = Math.min(hi, t);
        if (lo > hi) return false;
      }
    }
    return true;
  });
}
export function freePoint(id) {
  if (typeof id !== "string" || !id.startsWith("free:")) return null;
  const coords = id.slice(5).split(",");
  if (coords.some((n) => !n.trim())) return null;
  const nums = coords.map(Number);
  return nums.length === 2 &&
    nums.every((n) => Number.isFinite(n) && Math.abs(n) <= 1e9)
    ? { x: nums[0], y: nums[1] }
    : null;
}
export const freeEnd = (p) =>
  `free:${Math.round(p.x * 1000) / 1000},${Math.round(p.y * 1000) / 1000}`;

// Drag in the part's rotated axes, keeping the opposite handle fixed.
export function scaleFromDrag(part, size, handle, dx, dy, centered, uniform) {
  const a = (part.rotate || 0) * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  const hx = handle.includes("w") ? -1 : handle.includes("e") ? 1 : 0;
  const hy = handle.includes("n") ? -1 : handle.includes("s") ? 1 : 0;
  const sx = part.scaleX ?? 1, sy = part.scaleY ?? 1;
  const factor = centered ? 2 : 1;
  let kx = 1 + factor * hx * (dx * c + dy * s) / (size.w * sx);
  let ky = 1 + factor * hy * (dy * c - dx * s) / (size.h * sy);
  if (uniform && hx && hy) kx = ky = Math.max(kx, ky);
  const scaleX = Math.max(.05, Math.min(20, sx * kx));
  const scaleY = Math.max(.05, Math.min(20, sy * ky));
  const x = centered ? 0 : hx * size.w * (scaleX - sx) / 2;
  const y = centered ? 0 : hy * size.h * (scaleY - sy) / 2;
  return { scaleX, scaleY, left: part.left + x * c - y * s, top: part.top + x * s + y * c };
}

export function rotationFromDrag(startRotation, startAngle, angle, snap = false) {
  const delta = Math.atan2(
    Math.sin(angle - startAngle),
    Math.cos(angle - startAngle),
  );
  const travel = delta * 180 / Math.PI;
  const degrees = startRotation + (snap ? Math.round(travel / 15) * 15 : travel);
  return ((degrees % 360) + 360) % 360;
}

// Catalog insertion searches the current viewport first. Right-click placement
// is deliberate (e.g. a component sitting on a breadboard) and bypasses this.
export function freePlacement({ x, y }, { w, h }, rects, view) {
  const xs = [x - w / 2], ys = [y - h / 2];
  for (const r of rects) {
    xs.push(r.x + r.w + 22, r.x - w - 22, r.x);
    ys.push(r.y + r.h + 38, r.y - h - 38, r.y);
  }
  let best, score = Infinity;
  for (const left of xs) for (const top of ys) {
    const d = Math.hypot(left + w / 2 - x, top + h / 2 - y);
    const visible = left >= view.x + 8 && top >= view.y + 24 &&
      left + w < view.x + view.w - 8 && top + h < view.y + view.h - 8;
    const cost = d + (visible ? 0 : 100000);
    if (cost >= score) continue;
    const box = { x: left - 12, y: top - 26, w: w + 24, h: h + 36 };
    if (!rects.some(r => intersects(box, r))) {
      score = cost;
      best = { left, top, fit: !visible };
    }
  }
  return best;
}
