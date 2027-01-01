import { beforeAll, describe, expect, it } from 'vitest';
import R from '@dimforge/rapier2d-deterministic-compat';
import { linkMarks, springPath } from './links.js';
import { physicsScene, placeAt } from './model.js';
import { createCore } from './core.js';
import { normalizeElement } from '../process/document.js';

beforeAll(async () => { await R.init({}); });

const sceneOf = elements => physicsScene({
  artboard: { width: 800, height: 600, physics: { on: true } },
  elements: elements.map(e => normalizeElement(e, 'marks'))
})[0];
const strand = (kind, start, end, pinned = false) => linkMarks(kind, start, end, pinned).map(mark => ({ ...mark, group: kind }));

describe('physics connections', () => {
  it('stretches the same coils throughout placement and on legacy springs', () => {
    for (const d of [12, 60, 160, 480]) {
      const [preview] = linkMarks('spring', [0, 0], [d, 0]);
      const path = springPath(preview);
      expect(path).toHaveLength(20);
      expect(springPath({ ...preview, play: { spring: true } })).toEqual(path);
      expect(springPath({ ...preview, play: { spring: { turns: 5 } } })).toHaveLength(14);
    }
  });

  it('renders an oriented zigzag with a stable coil count and two true anchors', () => {
    const [spring] = linkMarks('spring', [0, 0], [100, 0]);
    const path = springPath(spring);
    expect(path[0]).toEqual([0, 0]);
    expect(path.at(-1)).toEqual([100, 0]);
    expect(path[2][1] * path[3][1]).toBeLessThan(0);
    spring.points[1] = [0, 300];
    const extended = springPath(spring);
    expect(extended.length).toBe(path.length);
    expect(extended[2][0] * extended[3][0]).toBeLessThan(0);
    expect(spring.points).toHaveLength(2);
  });

  for (const kind of ['rope', 'chain']) {
    it(kind + ' supports a heavy swinging load pinned inside its outline without gaps', () => {
      const start = [350, 60], end = [470, 410];
      const scene = sceneOf([
        { id: 'weight', role: 'plane', points: [[340, 350], [600, 350], [600, 610], [340, 610]],
          play: { phys: { type: 'dynamic' } } },
        ...strand(kind, start, end, true)
      ]);
      const core = createCore(R, scene);
      let gap = 0, reach = 0;
      try {
        for (let frame = 1; frame <= 180; frame++) {
          const p = core.to(frame / 60).poses;
          const at = (id, anchor) => {
            if (!id) return anchor;
            const i = core.moving.indexOf(id);
            return placeAt({ x: p[3 * i], y: p[3 * i + 1], a: p[3 * i + 2] }, scene.bodies[i].c, ...anchor);
          };
          const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);
          for (const j of scene.joints) gap = Math.max(gap, distance(at(j.a, j.anchor), at(j.b, j.anchor)));
          reach = Math.max(reach, distance(start, at('weight', end)));
        }
        expect(gap).toBeLessThan(1);
        expect(reach).toBeCloseTo(370, 0);
        expect(core.to(1).poses[0]).toBeLessThan(end[0] - 20);
      } finally { core.free(); }
    });

    it(kind + ' swings from one pin and keeps neighbouring links joined', () => {
      const scene = sceneOf(strand(kind, [100, 100], [340, 100]));
      expect(scene.bodies.length).toBeGreaterThan(2);
      expect(scene.joints.length).toBe(scene.bodies.length);
      expect(scene.joints[0].b).toBeNull();
      for (const [i, j] of scene.joints.slice(1).entries()) {
        expect([j.a, j.b]).toEqual([scene.bodies[i].id, scene.bodies[i + 1].id]);
      }
      const core = createCore(R, scene);
      const pos = core.to(.6).poses;
      expect(pos.at(-2)).toBeGreaterThan(130);
      expect(Math.hypot(pos[0] - 100, pos[1] - 100)).toBeLessThan(22);
      core.free();
    });
  }

  for (const live of [true, false]) {
    it('keeps a loaded rope together during a fast ' + (live ? 'live' : 'paused') + ' drag around a wheel', () => {
      const scene = sceneOf([
        { id: 'weight', role: 'plane', points: [[220, 320], [260, 320], [260, 380], [220, 380]],
          play: { phys: { type: 'dynamic' } } },
        ...strand('rope', [240, 110], [240, 350], true),
        { id: 'wheel', role: 'plane', play: { phys: { type: 'static', shape: 'circle' } },
          points: Array.from({ length: 24 }, (_, i) => [190 + 50 * Math.cos(i * Math.PI / 12), 110 + 50 * Math.sin(i * Math.PI / 12)]) }
      ]);
      const core = createCore(R, scene), link = scene.bodies.find(b => b.link === 7);
      const centres = new Map(scene.bodies.map(b => [b.id, b.c]));
      let gap = 0, travel = 0;
      try {
        core.grab(link.id, link.c);
        for (let f = 1; f <= 70; f++) {
          const point = [240 - 200 * Math.sin(f / 12), link.c[1] - 200 * (1 - Math.cos(f / 12))];
          if (live) core.grab(link.id, point);
          else core.adjust(point, f === 70);
          const p = core.to(live ? f / 60 : 0).poses;
          const at = (id, anchor) => {
            const i = core.moving.indexOf(id);
            if (i < 0) return anchor;
            return placeAt({ x: p[3 * i], y: p[3 * i + 1], a: p[3 * i + 2] }, centres.get(id), ...anchor);
          };
          const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);
          travel = Math.max(travel, distance(link.c, at(link.id, link.c)));
          for (const j of scene.joints) gap = Math.max(gap, distance(at(j.a, j.anchor), at(j.b, j.anchor)));
        }
        core.grab(link.id, null);
        expect(travel).toBeGreaterThan(50);
        expect(gap).toBeLessThan(1);
      } finally { core.free(); }
    });
  }

  it('keeps crossing strands separate and can pin both ends', () => {
    const scene = sceneOf([...strand('rope', [100, 100], [340, 100], true),
      ...strand('chain', [228, 40], [228, 220])]);
    expect(scene.joints.filter(j => !j.b)).toHaveLength(3);
    expect(scene.joints.filter(j => j.anchor[0] === 228 && j.anchor[1] === 100)).toHaveLength(2);
    const cross = scene.joints.filter(j => j.anchor[0] === 228 && j.anchor[1] === 100);
    expect(new Set(cross.flatMap(j => [j.a, j.b])).size).toBe(4);
  });

  it('collides only when a layer is shared', () => {
    const scene = sceneOf([
      { role: 'line', points: [[0, 300], [800, 300]], play: { phys: { type: 'static', collisionMask: 2 } } },
      ...[1, 3, 0].map((collisionMask, i) => ({ role: 'point', points: [[200 + i * 100, 200]],
        play: { phys: { type: 'dynamic', collisionMask } } }))
    ]);
    const core = createCore(R, scene);
    const p = core.to(1).poses;
    expect(p[1]).toBeGreaterThan(300);
    expect(p[4]).toBeLessThan(300);
    expect(p[7]).toBeGreaterThan(300);
    core.free();
  });
});
