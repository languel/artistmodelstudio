/**
 * Physics Sensors & Event Evaluator for p5comp.
 *
 * Evaluates collision/contact zones, proximity/ultrasonic rangefinders,
 * optical break-beam interrupters, and vision ROI (color/motion) sensors
 * against live 60 Hz Rapier2D body poses and contact events.
 *
 * Each sensor can optionally bind to a circuit input control (`bindControl`)
 * so physical motion closes the loop directly into Arduino inputs!
 */

function bodyPosition(body, poses) {
  const p = poses?.get?.(body.id);
  if (p) return { x: p.x, y: p.y, a: p.a ?? 0 };
  return { x: body.x || 0, y: body.y || 0, a: ((body.angle || 0) * Math.PI) / 180 };
}

function bodyRadius(body) {
  if (body.shape === "circle" || body.shape === "gear") return Number(body.r) || 16;
  if (body.shape === "box") return Math.hypot((body.w || 30) / 2, (body.h || 30) / 2);
  if (body.shape === "link") return (body.length || 60) / 2;
  return 16;
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return { dist: Math.hypot(px - x1, py - y1), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return { dist: Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)), t };
}

/**
 * Evaluate all sensors declared on `scene.sensors` plus any `type === "sensor"` bodies.
 *
 * @param {object} scene - Physics scene `{ bodies, joints, sensors? }`
 * @param {Map<string, {x:number,y:number,a:number}>} poses - Latest body poses
 * @param {Array<object>} events - Latest Rapier collision events from core.step()
 * @param {Map<string, object>} prevReadings - Previous sensor readings for edge detection & speed
 * @returns {{ readings: object[], triggered: object[], controlUpdates: Record<string, any> }}
 */
export function evaluatePhysicsSensors(scene, poses, events = [], prevReadings = new Map()) {
  const bodies = scene?.bodies || [];
  const dynamicBodies = bodies.filter((b) => b.type === "dynamic");

  // Collect explicit scene.sensors AND implicit sensor bodies (type === "sensor" or sensor === true).
  const declared = Array.isArray(scene?.sensors) ? scene.sensors : [];
  const implicit = bodies
    .filter((b) => (b.type === "sensor" || b.sensor) && !declared.some((s) => s.id === b.id || s.bodyId === b.id))
    .map((b) => ({
      id: b.id,
      kind: b.sensorKind || "collision",
      label: b.label || b.id,
      bodyId: b.id,
      x: b.x,
      y: b.y,
      r: b.r || Math.max(b.w || 32, b.h || 32) / 2,
      w: b.w,
      h: b.h,
      bindControl: b.bindControl || null,
      controlMode: b.controlMode || "digital",
    }));

  const allSensors = [...declared, ...implicit];
  const readings = [];
  const triggered = [];
  const controlUpdates = {};

  for (const s of allSensors) {
    const kind = s.kind || "collision";
    const prev = prevReadings.get(s.id);
    const sx = Number(s.x) || 0;
    const sy = Number(s.y) || 0;
    const filter = Array.isArray(s.targetIds) && s.targetIds.length ? new Set(s.targetIds) : null;
    const candidates = filter ? dynamicBodies.filter((b) => filter.has(b.id)) : dynamicBodies;

    let reading = { id: s.id, kind, label: s.label || s.id, active: false };

    if (kind === "collision") {
      const bodyId = s.bodyId || s.id;
      const hits = new Set();
      let maxSpeed = 0;
      for (const ev of events || []) {
        if (ev.a === bodyId || ev.b === bodyId) {
          const other = ev.a === bodyId ? ev.b : ev.a;
          if (!filter || filter.has(other)) {
            hits.add(other);
            if (Number(ev.speed) > maxSpeed) maxSpeed = Number(ev.speed);
          }
        }
      }
      // Also support overlap check against sensor zone radius/box so resting contact stays active.
      const sr = Number(s.r) || Math.max(Number(s.w) || 0, Number(s.h) || 0) / 2 || 24;
      for (const b of candidates) {
        if (b.id === bodyId) continue;
        const p = bodyPosition(b, poses);
        const dist = Math.hypot(p.x - sx, p.y - sy);
        if (dist <= sr + bodyRadius(b) * 0.85) {
          hits.add(b.id);
        }
      }
      const list = [...hits];
      const active = list.length > 0;
      const count = (prev?.count || 0) + (active && !prev?.active ? 1 : 0);
      reading = {
        ...reading,
        active,
        bodies: list,
        count,
        impactSpeed: Math.round(maxSpeed),
        risingEdge: active && !prev?.active,
      };
    } else if (kind === "proximity") {
      const maxRange = Number(s.maxRange) || 260;
      const hasCone = Number.isFinite(s.angleDeg) && Number.isFinite(s.fovDeg);
      const halfFov = hasCone ? ((s.fovDeg / 2) * Math.PI) / 180 : Math.PI;
      const dirRad = hasCone ? (s.angleDeg * Math.PI) / 180 : 0;
      let nearest = Infinity;
      let nearestId = null;
      for (const b of candidates) {
        const p = bodyPosition(b, poses);
        const dx = p.x - sx;
        const dy = p.y - sy;
        const centerDist = Math.hypot(dx, dy);
        if (hasCone && centerDist > 1e-3) {
          let diff = Math.atan2(dy, dx) - dirRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) > halfFov) continue;
        }
        const surfaceDist = Math.max(0, centerDist - bodyRadius(b));
        if (surfaceDist < nearest && surfaceDist <= maxRange) {
          nearest = surfaceDist;
          nearestId = b.id;
        }
      }
      const detected = nearest <= maxRange;
      const distPx = detected ? Math.round(nearest) : maxRange;
      const normalized = Number((1 - distPx / maxRange).toFixed(3));
      const cm = Math.round((distPx / maxRange) * (Number(s.maxCm) || 200));
      const analog = Math.round(normalized * 1023);
      reading = {
        ...reading,
        active: detected,
        distancePx: distPx,
        distanceCm: cm,
        normalized,
        analog,
        nearestBody: nearestId,
        risingEdge: detected && !prev?.active,
      };
    } else if (kind === "beam") {
      const range = Number(s.range) || 200;
      const rad = ((Number(s.angleDeg) || 0) * Math.PI) / 180;
      const x2 = sx + Math.cos(rad) * range;
      const y2 = sy + Math.sin(rad) * range;
      let bestT = 2;
      let hitBody = null;
      for (const b of candidates) {
        const p = bodyPosition(b, poses);
        const { dist, t } = pointToSegmentDist(p.x, p.y, sx, sy, x2, y2);
        if (dist <= bodyRadius(b) && t < bestT) {
          bestT = t;
          hitBody = b.id;
        }
      }
      const broken = hitBody !== null;
      const count = (prev?.count || 0) + (broken && !prev?.active ? 1 : 0);
      reading = {
        ...reading,
        active: broken,
        broken,
        hitBody,
        distancePx: broken ? Math.round(bestT * range) : range,
        count,
        risingEdge: broken && !prev?.active,
      };
    } else if (kind === "vision") {
      const w = Number(s.w) || 120;
      const h = Number(s.h) || 120;
      const inside = [];
      let cx = 0;
      let cy = 0;
      for (const b of candidates) {
        const p = bodyPosition(b, poses);
        if (Math.abs(p.x - sx) <= w / 2 && Math.abs(p.y - sy) <= h / 2) {
          inside.push({ id: b.id, color: b.color || "#e8bd53", x: p.x, y: p.y });
          cx += p.x;
          cy += p.y;
        }
      }
      const detected = inside.length > 0;
      const centroid = detected
        ? [Math.round(cx / inside.length), Math.round(cy / inside.length)]
        : null;
      const prevCentroid = prev?.centroid;
      const motionSpeed =
        centroid && prevCentroid
          ? Math.round(Math.hypot(centroid[0] - prevCentroid[0], centroid[1] - prevCentroid[1]) * 60)
          : 0;
      reading = {
        ...reading,
        active: detected,
        detectedCount: inside.length,
        bodies: inside.map((x) => x.id),
        dominantColor: inside[0]?.color || null,
        centroid,
        motionSpeed,
        risingEdge: detected && !prev?.active,
      };
    }

    readings.push(reading);
    if (reading.risingEdge) triggered.push(reading);

    if (s.bindControl) {
      if (s.controlMode === "analog" || (kind === "proximity" && !s.controlMode)) {
        controlUpdates[s.bindControl] =
          kind === "proximity" ? reading.analog : reading.active ? 1023 : 0;
      } else if (s.controlMode === "cm" && kind === "proximity") {
        controlUpdates[s.bindControl] = reading.distanceCm;
      } else {
        controlUpdates[s.bindControl] = Boolean(reading.active);
      }
    }
  }

  return { readings, triggered, controlUpdates };
}
