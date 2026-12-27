// Pure decoders for Studio MIDI, video and telemetry sources.
/** Parse a 3-byte MIDI message into a normalized signal event. */
export function parseMidiMessage(data, inputName = "midi") {
  if (!data || data.length < 2) return null;
  const status = data[0] & 0xf0;
  const ch = (data[0] & 0x0f) + 1;
  const d1 = data[1] ?? 0;
  const d2 = data[2] ?? 0;

  if (status === 0xb0) {
    // Control Change
    const norm = d2 / 127;
    return {
      source: "midi",
      kind: "cc",
      midiChannel: ch,
      controller: d1,
      channel: `midi.cc.${d1}`,
      value: Math.round(norm * 1023),
      normalized: Number(norm.toFixed(4)),
      raw: [data[0], d1, d2],
      device: inputName,
      ts: Date.now(),
    };
  }
  if (status === 0x90 || status === 0x80) {
    const isOn = status === 0x90 && d2 > 0;
    const norm = isOn ? d2 / 127 : 0;
    return {
      source: "midi",
      kind: isOn ? "noteon" : "noteoff",
      midiChannel: ch,
      note: d1,
      velocity: isOn ? d2 : 0,
      channel: `midi.note.${d1}`,
      value: isOn ? Math.round(norm * 1023) : 0,
      normalized: Number(norm.toFixed(4)),
      raw: [data[0], d1, d2],
      device: inputName,
      ts: Date.now(),
    };
  }
  if (status === 0xe0) {
    const bend = ((d2 << 7) | d1) - 8192;
    const norm = (bend + 8192) / 16383;
    return {
      source: "midi",
      kind: "pitchbend",
      midiChannel: ch,
      channel: `midi.bend.${ch}`,
      value: Math.round(norm * 1023),
      normalized: Number(norm.toFixed(4)),
      raw: [data[0], d1, d2],
      device: inputName,
      ts: Date.now(),
    };
  }
  return null;
}

/** Parse ForgeRing (~/dev/forgering) or ESP-Vis JSON / CSV packets into normalized signals. */
export function parseExternalPacket(payload, source = "websocket") {
  const ts = Date.now();
  let obj = payload;
  if (typeof payload === "string") {
    const trimmed = payload.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("{")) {
      try {
        obj = JSON.parse(trimmed);
      } catch {
        return [{ source, channel: `${source}.line`, value: trimmed, normalized: 0, raw: trimmed, ts }];
      }
    } else {
      // CSV numeric telemetry (e.g. from ESP-Vis or serial bridge)
      const nums = trimmed.split(",").map(Number);
      if (nums.every(Number.isFinite)) {
        return nums.map((n, i) => ({
          source,
          channel: `${source}.ch${i}`,
          value: n,
          normalized: Math.max(0, Math.min(1, n / 1023)),
          raw: trimmed,
          ts,
        }));
      }
      return [{ source, channel: `${source}.line`, value: trimmed, normalized: 0, raw: trimmed, ts }];
    }
  }
  if (!obj || typeof obj !== "object") return [];

  const out = [];
  // ForgeRing IMU / optical / gesture packet fields
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  if (Number.isFinite(obj.pitch)) {
    const norm = clamp01((obj.pitch + 90) / 180);
    out.push({ source, channel: "ring.pitch", value: Math.round(norm * 1023), normalized: Number(norm.toFixed(4)), raw: obj.pitch, ts });
  }
  if (Number.isFinite(obj.roll)) {
    const norm = clamp01((obj.roll + 180) / 360);
    out.push({ source, channel: "ring.roll", value: Math.round(norm * 1023), normalized: Number(norm.toFixed(4)), raw: obj.roll, ts });
  }
  if (typeof obj.squeeze === "boolean" || Number.isFinite(obj.squeeze)) {
    const active = Boolean(obj.squeeze);
    out.push({ source, channel: "ring.squeeze", value: active ? 1 : 0, normalized: active ? 1 : 0, raw: obj.squeeze, ts });
  }
  if (typeof obj.gesture === "string" && obj.gesture) {
    out.push({ source, channel: "ring.gesture", value: obj.gesture, normalized: 1, raw: obj.gesture, ts });
  }
  if (Number.isFinite(obj.ax) && Number.isFinite(obj.ay) && Number.isFinite(obj.az)) {
    const mag = Math.hypot(obj.ax, obj.ay, obj.az);
    const norm = clamp01(mag / 4);
    out.push({ source, channel: "ring.accel", value: Math.round(norm * 1023), normalized: Number(norm.toFixed(4)), raw: [obj.ax, obj.ay, obj.az], ts });
  }
  // ESP-Vis / generic vision packet fields (e.g. { x, y, area, label, confidence })
  if (Number.isFinite(obj.x) && Number.isFinite(obj.y)) {
    const nx = obj.x > 1 ? clamp01(obj.x / (obj.width || 640)) : clamp01(obj.x);
    const ny = obj.y > 1 ? clamp01(obj.y / (obj.height || 480)) : clamp01(obj.y);
    out.push({ source, channel: `${source}.x`, value: Math.round(nx * 1023), normalized: Number(nx.toFixed(4)), raw: obj.x, ts });
    out.push({ source, channel: `${source}.y`, value: Math.round(ny * 1023), normalized: Number(ny.toFixed(4)), raw: obj.y, ts });
  }
  if (typeof obj.channel === "string" && obj.value !== undefined) {
    const num = Number(obj.value);
    out.push({
      source,
      channel: obj.channel,
      value: Number.isFinite(num) ? num : obj.value,
      normalized: Number.isFinite(obj.normalized) ? obj.normalized : Number.isFinite(num) ? clamp01(num / 1023) : 0,
      raw: obj,
      ts,
    });
  }
  return out;
}

/**
 * Pure-JS frame-difference motion & brightness centroid detector for offline webcam fallback.
 * Operates on RGBA Uint8ClampedArray buffers of size width * height * 4.
 */
export function analyzeWebcamFrame(rgba, prevRgba, width, height, threshold = 28) {
  let motionPixels = 0;
  let sumX = 0;
  let sumY = 0;
  const total = width * height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const lum = (rgba[i] * 3 + rgba[i + 1] * 6 + rgba[i + 2]) / 10;
      const prevLum = prevRgba
        ? (prevRgba[i] * 3 + prevRgba[i + 1] * 6 + prevRgba[i + 2]) / 10
        : lum;
      if (Math.abs(lum - prevLum) > threshold) {
        motionPixels++;
        sumX += x;
        sumY += y;
      }
    }
  }
  const motion = Math.min(1, motionPixels / Math.max(1, total * 0.25));
  const cx = motionPixels > 0 ? sumX / motionPixels / Math.max(1, width) : 0.5;
  const cy = motionPixels > 0 ? sumY / motionPixels / Math.max(1, height) : 0.5;
  return {
    motion: Number(motion.toFixed(4)),
    x: Number(cx.toFixed(4)),
    y: Number(cy.toFixed(4)),
    active: motion > 0.04,
  };
}
