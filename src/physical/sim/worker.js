// The AVR (or analog solver) owns elapsed time. Advance Studio physics to that
// exact sample time, then apply any sensor feedback to the next circuit slice.
import { AnalogRuntime } from './analogRuntime.js';
import { UnoRuntime, F_CPU } from './runtime.js';

let runtime, timer, mechanics, controls, feedback = {}, paused = false, tx = [];
let pending = [], nextTick = 0;
const interval = 1000 / 60;
function turn() {
  if (!runtime || paused) return;
  try {
    // Follow a steady clock without adding postMessage and timer latency
    // to each frame. Limit catch-up after suspension or a slow solver step.
    const now = performance.now();
    if (!nextTick || now - nextTick > interval * 4) nextTick = now;
    nextTick += interval;
    runtime.advance(F_CPU / 60);
    if (tx.length) { postMessage({ type: 'serial', bytes: tx }); tx = []; }
    const state = runtime.snapshot();
    if (mechanics) {
      const { core, scene, evaluate, previous } = mechanics;
      core.updateActuators(state.parts);
      const frame = core.to(state.seconds * (scene.world.speed || 1));
      const sensors = evaluate(scene, frame.poses, frame.events, previous);
      for (const reading of sensors.readings) previous.set(reading.id, reading);
      feedback = sensors.controlUpdates;
      if (Object.keys(feedback).length) runtime.setControls({ ...controls, ...feedback });
      state.physics = { poses: frame.poses, sensors };
    }
    postMessage({ type: 'state', ...state });
    timer = setTimeout(turn, Math.max(0, nextTick - performance.now()));
  } catch (e) { postMessage({ type: 'error', message: e.message }); }
}

async function start(d) {
  controls = d.controls;
  if (d.physics?.scene?.bodies.length) {
    const [{ loadRapier, createPhysicsCore }, { evaluatePhysicsSensors }] = await Promise.all([
      import('./physics/core.js'), import('./physics/sensors.js')
    ]);
    const { scene, pivots } = d.physics;
    const core = createPhysicsCore(await loadRapier(), scene, pivots);
    mechanics = { core, scene, evaluate: evaluatePhysicsSensors, previous: new Map() };
  }
  runtime = d.topology.board === null ? new AnalogRuntime(d.topology, controls)
    : new UnoRuntime(d.hex, d.topology, controls, b => tx.push(b));
  for (const data of pending) command(data);
  pending = [];
  turn();
}
function command(d) {
  if (d.type === 'controls') { controls = d.controls; runtime.setControls({ ...controls, ...feedback }); }
  if (d.type === 'write') runtime.write(d.bytes);
  if (d.type === 'grab') mechanics?.core.grab(d.id, d.point);
  if (d.type === 'impulse') mechanics?.core.impulse(d.id, d.vector);
  if (d.type === 'pause') {
    paused = d.paused;
    clearTimeout(timer);
    if (!paused) { nextTick = 0; timer = setTimeout(turn, 0); }
  }
}
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'start') await start(data);
    else if (runtime) command(data);
    else pending.push(data);
  } catch (e) { postMessage({ type: 'error', message: e.message }); }
};
