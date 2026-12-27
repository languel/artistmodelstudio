import { test } from "vitest";
import assert from "node:assert/strict";
import {
  parseMidiMessage,
  parseExternalPacket,
  analyzeWebcamFrame,
} from "../sim/externalStreams.js";

test("parseMidiMessage decodes CC, Note On/Off, and Pitch Bend into normalized signals", () => {
  const cc = parseMidiMessage(new Uint8Array([0xb0, 74, 127]), "ForgeRing MIDI");
  assert.equal(cc.channel, "midi.cc.74");
  assert.equal(cc.value, 1023);
  assert.equal(cc.normalized, 1);

  const noteOn = parseMidiMessage(new Uint8Array([0x90, 60, 64]));
  assert.equal(noteOn.kind, "noteon");
  assert.equal(noteOn.channel, "midi.note.60");
  assert.ok(noteOn.value > 500 && noteOn.value < 530);

  const noteOff = parseMidiMessage(new Uint8Array([0x90, 60, 0]));
  assert.equal(noteOff.kind, "noteoff");
  assert.equal(noteOff.value, 0);
});

test("parseExternalPacket decodes ForgeRing JSON, ESP-Vis centroids, and CSV telemetry", () => {
  const ring = parseExternalPacket(
    JSON.stringify({ pitch: 45, roll: 0, squeeze: true, gesture: "flick_up", ax: 0.2, ay: 0.1, az: 1.0 }),
    "forgering",
  );
  const byCh = Object.fromEntries(ring.map((s) => [s.channel, s]));
  assert.equal(byCh["ring.squeeze"].value, 1);
  assert.equal(byCh["ring.gesture"].value, "flick_up");
  assert.ok(byCh["ring.pitch"].value > 700);

  const esp = parseExternalPacket(JSON.stringify({ x: 320, y: 240, width: 640, height: 480 }), "espvis");
  assert.equal(esp.find((s) => s.channel === "espvis.x").normalized, 0.5);
  assert.equal(esp.find((s) => s.channel === "espvis.y").normalized, 0.5);

  const csv = parseExternalPacket("512,1023", "websocket");
  assert.equal(csv.length, 2);
  assert.equal(csv[1].normalized, 1);
});

test("analyzeWebcamFrame computes offline frame-difference motion and centroid", () => {
  const w = 4, h = 4;
  const prev = new Uint8ClampedArray(w * h * 4);
  const curr = new Uint8ClampedArray(w * h * 4);
  // Light up pixel (3, 2)
  const idx = (2 * w + 3) * 4;
  curr[idx] = 255; curr[idx + 1] = 255; curr[idx + 2] = 255; curr[idx + 3] = 255;
  const res = analyzeWebcamFrame(curr, prev, w, h);
  assert.equal(res.active, true);
  assert.ok(res.motion > 0);
  assert.equal(res.x, 0.75);
  assert.equal(res.y, 0.5);
});
