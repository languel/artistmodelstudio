// Geometry shared by placement previews, the drawing, and the physics scene.
// A spring stores only its anchors. Never feed the coils into the joint solver.
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// Turn count belongs to the spring, including during its first drag.
const DEFAULT_TURNS = 8;
const ink = width => ({ brush: 'ink', params: { width, pressure: 0, taper: 0 } });
const dot = (at, size, links) => ({ role: 'point', points: [at], realize: { brush: 'dot', params: { size } }, play: { hinge: { links } } });

export function springPath(e) {
  const a = e.points[0], b = e.points.at(-1);
  if (!a || length(a, b) === 0) return e.points;
  const d = length(a, b), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
  const at = (x, y) => [a[0] + x * ux - y * uy, a[1] + x * uy + y * ux, 0, .5];
  const n = 2 * Math.min(32, Math.max(1, Math.round(e.play.spring.turns) || DEFAULT_TURNS));
  const lead = Math.min(12, d * .12), h = Math.min(7, d * .14);
  const path = [a, at(lead, 0)];
  for (let i = 0; i < n; i++) path.push(at(lead + (d - 2 * lead) * (i + .5) / n, i % 2 ? h : -h));
  return [...path, at(d - lead, 0), b];
}

// Group-local link numbers survive duplication and keep a folded strand
// connected even when several links cross the same pivot.
export function linkMarks(kind, a, b, pinEnd = false) {
  const d = length(a, b);
  if (d < 2) return [];
  if (kind === 'spring') return [{ role: 'line', path: 'straight', points: [a, b], realize: ink(2), play: { spring: { turns: DEFAULT_TURNS } } }];
  const chain = kind === 'chain', n = Math.max(2, Math.min(64, Math.round(d / (chain ? 30 : 16))));
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]), dx = Math.cos(angle), dy = Math.sin(angle);
  const at = (i, x = 0, y = 0) => [a[0] + (i * d / n + x) * dx - y * dy, a[1] + (i * d / n + x) * dy + y * dx];
  const links = [], pins = [dot(a, 9, [0])];
  for (let i = 0; i < n; i++) {
    let points = [at(i), at(i + 1)];
    if (chain) {
      // Alternating broad and edge-on links. Each end curves around its axle.
      points = [];
      const r = Math.min(i % 2 ? 2.4 : 6, d / n * .28);
      for (const end of [0, 1]) for (let k = 0; k <= 6; k++) {
        const t = (end ? -.5 : .5) * Math.PI + k * Math.PI / 6;
        points.push(at(i + end, Math.cos(t) * r, Math.sin(t) * r));
      }
    }
    links.push({ role: 'line', closed: chain, path: 'straight', points, frameAngle: angle,
      realize: ink(chain ? 2.5 : 6), play: { phys: { type: 'dynamic', link: i, density: chain ? 1 : .6 } } });
    if (i) pins.push(dot(at(i), chain ? 4 : 6, [i - 1, i]));
  }
  if (pinEnd) pins.push(dot(b, 9, [n - 1]));
  return [...links, ...pins];
}
