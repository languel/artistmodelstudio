import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveCircuit } from "../sim/circuit.js";
import { UnoRuntime } from "../sim/runtime.js";

function loadExample(slug) {
  return JSON.parse(readFileSync(new URL(`../../../public/physical/examples/${slug}.json`, import.meta.url), "utf8"));
}

test("Relay AC lamp isolates 120V AC loop from Arduino 5V/GND and switches lamp on COM->NO", () => {
  const proj = loadExample("relay-ac-lamp");
  const rt = new UnoRuntime(proj.artifact.hex, resolveCircuit(proj.diagram), proj.controls);
  rt.advance(16e6 * 0.25); // HIGH phase (0..1.5s)
  let parts = rt.snapshot().parts;
  assert.equal(parts.relay.energized, true);
  assert.equal(parts.lamp.lit, true);
  assert.equal(parts.lamp.warning, "");

  rt.advance(16e6 * 1.5); // LOW phase (1.5..3.0s)
  parts = rt.snapshot().parts;
  assert.equal(parts.relay.energized, false);
  assert.equal(parts.lamp.lit, false);
});

test("Relay AC thermostat switches between NC heater lamp and NO cooling fan cleanly", () => {
  const proj = loadExample("relay-thermostat-fan");
  const rt = new UnoRuntime(proj.artifact.hex, resolveCircuit(proj.diagram), { temp: 100 }); // cold (<25C)
  rt.advance(16e6 * 0.15);
  let parts = rt.snapshot().parts;
  assert.equal(parts.relay.energized, false);
  assert.equal(parts.heater.lit, true);
  assert.equal(parts.fan.lit, false);

  rt.setControls({ temp: 900 }); // hot (>25C)
  rt.advance(16e6 * 0.15);
  parts = rt.snapshot().parts;
  assert.equal(parts.relay.energized, true);
  assert.equal(parts.fan.lit, true);
  assert.equal(parts.heater.lit, false);
});

test("Relay AC porch lamp energizes only when dark AND motion detected", () => {
  const proj = loadExample("relay-night-lamp");
  const rt = new UnoRuntime(proj.artifact.hex, resolveCircuit(proj.diagram), { light: 900, motion: false });
  rt.advance(16e6 * 0.15);
  assert.equal(rt.snapshot().parts.lamp.lit, false);

  rt.setControls({ light: 10, motion: true });
  rt.advance(16e6 * 0.15);
  assert.equal(rt.snapshot().parts.lamp.lit, true);
});
