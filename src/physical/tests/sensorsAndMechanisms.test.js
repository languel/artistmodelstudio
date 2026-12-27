import { test } from "vitest";
import assert from "node:assert/strict";
import { loadRapier, createPhysicsCore } from "../sim/physics/core.js";
import {
  buildRubeGoldberg,
  buildPulleySystem,
  buildPinballMachine,
  buildVendingMachine,
} from "../sim/physics/mechanisms.js";
import { evaluatePhysicsSensors } from "../sim/physics/sensors.js";
import { WORLD_DEFAULTS } from "../sim/physics/model.js";

test("all 4 new mechanism presets (Rube Goldberg, pulley, pinball, vending) build and step cleanly in Rapier2D", async () => {
  const R = await loadRapier();
  for (const [name, fn] of [
    ["rube-goldberg", buildRubeGoldberg],
    ["pulley-system", buildPulleySystem],
    ["pinball-machine", buildPinballMachine],
    ["vending-machine", buildVendingMachine],
  ]) {
    const built = fn({ origin: [400, 200] });
    assert.ok(built.bodies.length >= 3, `${name} bodies`);
    assert.ok(built.joints.length >= 1, `${name} joints`);
    assert.ok(built.sensors.length >= 1, `${name} sensors`);
    const core = createPhysicsCore(R, { world: WORLD_DEFAULTS, ...built }, new Map());
    for (let i = 0; i < 10; i++) core.step();
    assert.equal(core.n, 10);
    core.free();
  }
});

test("evaluatePhysicsSensors handles collision, proximity, break-beam, vision ROI, and circuit control bindings", () => {
  const scene = {
    bodies: [
      { id: "ball1", type: "dynamic", shape: "circle", x: 100, y: 100, r: 15, color: "#e8bd53" },
      { id: "zone1", type: "sensor", sensor: true, shape: "circle", x: 105, y: 100, r: 20, bindControl: "btnGoal" },
    ],
    sensors: [
      { id: "prox1", kind: "proximity", x: 180, y: 100, maxRange: 200, maxCm: 100, bindControl: "potDist", controlMode: "analog" },
      { id: "beam1", kind: "beam", x: 50, y: 100, angleDeg: 0, range: 120, bindControl: "pirBeam" },
      { id: "cam1", kind: "vision", x: 100, y: 100, w: 80, h: 80 },
    ],
  };
  const poses = new Map([["ball1", { x: 100, y: 100, a: 0 }]]);
  const out = evaluatePhysicsSensors(scene, poses, [{ type: "collide", a: "ball1", b: "zone1", speed: 120 }], new Map());

  const byId = Object.fromEntries(out.readings.map((r) => [r.id, r]));
  assert.equal(byId.zone1.active, true);
  assert.equal(byId.zone1.risingEdge, true);
  assert.equal(byId.prox1.active, true);
  assert.ok(byId.prox1.distancePx < 80);
  assert.equal(byId.beam1.broken, true);
  assert.equal(byId.beam1.hitBody, "ball1");
  assert.equal(byId.cam1.active, true);
  assert.equal(byId.cam1.dominantColor, "#e8bd53");

  // Bound circuit controls updated automatically
  assert.equal(out.controlUpdates.btnGoal, true);
  assert.equal(out.controlUpdates.pirBeam, true);
  assert.ok(out.controlUpdates.potDist > 500);
});
