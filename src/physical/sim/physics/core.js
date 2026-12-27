/** Adapt the p5comp mechanism format to Studio's existing fixed-step physics engine.
 * No separate clock or Rapier version. An actuator pin is just a kinematic body. */
import { createCore, DT } from '../../../physics/core.js';
import { collidersForBody, collisionGroupForBody, bodyLocalToWorld, worldToBodyLocal, projectPointToPolyline, WORLD_DEFAULTS } from './model.js';
import { actuatorCommand } from './actuators.js';

let rapier;
export function loadRapier() {
  return rapier ||= import('@dimforge/rapier2d-deterministic-compat').then(async ({ default: R }) => {
    await R.init({});
    return R;
  });
}

const radians = degrees => (degrees || 0) * Math.PI / 180;
export function createPhysicsCore(R, scene, actuators = new Map()) {
  const world = { ...WORLD_DEFAULTS, ...scene.world, walls: false };
  const bodies = scene.bodies.map(b => ({
    ...b, c: [b.x, b.y], rotation: radians(b.angle), sensor: b.type === 'sensor' || b.sensor,
    shapes: collidersForBody(b), groups: collisionGroupForBody(b)
  }));
  if (world.floor) bodies.push({
    id: '#floor', type: 'static', c: [500, world.floorY + 20], friction: .6,
    shapes: [{ kind: 'cuboid', hx: 4000, hy: 20, at: [0, 0] }]
  });
  const joints = [], drives = [], guides = [];
  for (const source of scene.joints || []) {
    const j = { ...source };
    if (!j.a && !j.b) continue;
    if (j.a && !j.b) { j.b = j.a; j.a = null; [j.pa, j.pb] = [j.pb, j.pa]; }
    if (j.kind === 'curve') {
      const b = bodies.find(b => b.id === j.b);
      if (b && j.pts?.length > 1) guides.push({ ...j, local: worldToBodyLocal({ x: b.x, y: b.y, a: b.rotation }, ...(j.anchor || b.c)) });
      continue;
    }
    if (j.kind === 'spring') {
      j.rest ??= Math.hypot(j.pb[0] - j.pa[0], j.pb[1] - j.pa[1]);
      j.stiffness ??= 40; j.damping ??= 2;
    }
    if (j.motor?.on === false || j.actuatorId) delete j.motor;
    const pivot = actuators.get(j.actuatorId);
    if (j.kind === 'hinge' && pivot) {
      const pin = j.mount === 'horn-tip' && pivot.hornTip ? '#pin-' + j.id : null;
      const at = pin ? pivot.hornTip : pivot;
      j.anchor ||= [at.x, at.y];
      if (pin) {
        bodies.push({ id: pin, type: 'kinematic', c: j.anchor, shapes: [] });
        j.a = pin;
      }
      drives.push({ joint: j, pivot, pin });
    }
    joints.push(j);
  }
  function projectGuides(bodyOf, ppm, step) {
    for (const guide of guides) {
      const body = bodyOf(guide.b);
      if (!body?.isDynamic()) continue;
      const p = body.translation();
      const [x, y] = bodyLocalToWorld({ x: p.x * ppm, y: p.y * ppm, a: body.rotation() }, ...guide.local);
      const q = projectPointToPolyline(x, y, guide.pts, guide.closed);
      if (!q) continue;
      const v = body.linvel(), tangent = v.x * q.tx + v.y * q.ty;
      const speed = (q.atStart && tangent < 0) || (q.atEnd && tangent > 0) ? 0 : tangent * Math.max(0, 1 - (guide.friction ?? .04) * step);
      const correction = .85 / (ppm * step);
      body.setLinvel({ x: q.tx * speed + (q.x - x) * correction, y: q.ty * speed + (q.y - y) * correction }, true);
    }
  }
  const core = createCore(R, { world, bodies, joints }, { beforeStep: guides.length ? projectGuides : null });
  const poses = new Map();
  const to = t => {
    const frame = core.to(t);
    core.moving.forEach((id, i) => {
      const k = i * 3;
      poses.set(id, { x: frame.poses[k], y: frame.poses[k + 1], a: frame.poses[k + 2] });
    });
    return { ...frame, poses };
  };
  to(0);
  return {
    get n() { return core.n; },
    poses: () => new Map(poses), to,
    step: () => to((core.n + 1) * DT),
    reset: () => to(0),
    updateActuators(parts) {
      for (const { joint, pivot, pin } of drives) {
        const cmd = actuatorCommand(pivot, parts[pivot.id]);
        if (!cmd) continue;
        if (pin) { if (cmd.hornTip) core.movePin(pin, cmd.hornTip); continue; }
        if (cmd.mode === 'position') cmd.targetRad += radians(joint.offsetDeg);
        core.drive(joint.id, cmd);
      }
    },
    grab: core.grab, impulse: core.impulse, motor: core.motor, free: core.free
  };
}
