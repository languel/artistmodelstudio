// Pulse sources share the GPIO net resolver with switches, LEDs and pullups.
// All delays below are in microseconds of AVR time.
const terminals = {
  'wokwi-dht22': ['SDA'],
  'wokwi-ky-040': ['CLK', 'DT', 'SW'],
  'wokwi-rotary-dialer': ['DIAL', 'PULSE'],
  'wokwi-ir-receiver': ['DAT'],
  'wokwi-hx711': ['DT', 'SCK']
};

export function pulseInputs(parts, board, net, target, powered, equal, warnings) {
  const remotes = parts.filter(p => p.type === 'wokwi-ir-remote').map(p => p.id);
  const devices = [];
  for (const { id, type } of parts) {
    const names = terminals[type];
    if (!names) continue;
    const supplied = type === 'wokwi-rotary-dialer' ? equal(id + ':GND', board + ':GND.1') : powered({ id });
    if (!supplied) { warnings.push(id + ': check power and ground.'); continue; }
    const nets = {}, pins = {};
    for (const name of names) {
      nets[name] = net(id + ':' + name);
      pins[name] = target(id + ':' + name);
    }
    devices.push({ id, type, nets, pins, remotes: type === 'wokwi-ir-receiver' ? remotes : [] });
  }
  return devices;
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0));
export function climatePacket(temperature, humidity) {
  const h = Math.round(clamp(humidity, 0, 100) * 10);
  const t = Math.round(clamp(temperature, -40, 80) * 10);
  const word = t < 0 ? 0x8000 | -t : t;
  const bytes = [h >> 8, h & 255, word >> 8, word & 255];
  return [...bytes, bytes.reduce((a, b) => a + b) & 255];
}

function bits(bytes, low, zero, one) {
  const sequence = [];
  for (const byte of bytes) for (let n = 7; n >= 0; n--) sequence.push(low, byte & (1 << n) ? one : zero);
  return sequence;
}

export class PulseInputs {
  constructor(runtime, frequency) {
    this.runtime = runtime;
    this.clock = frequency / 1e6;
    this.sources = [];
    this.devices = (runtime.topology.pulses || []).map(p => {
      const outputs = {};
      for (const [name, net] of Object.entries(p.nets)) {
        if (name === 'SCK') continue;
        outputs[name] = { net, high: p.type !== 'wokwi-hx711' };
        this.sources.push(outputs[name]);
      }
      const initial = runtime.controls[p.id];
      return { ...p, outputs, position: Number(initial?.[0]) || 0, history: new Map(
        [p.id, ...p.remotes].map(id => [id, runtime.controls[id]?.[1] ?? 0])) };
    });
  }
  later(us, fn) {
    this.runtime.cpu.addClockEvent(() => {
      fn();
      this.runtime.applyDigitalInputs();
    }, Math.round(us * this.clock));
  }
  pulse(p, output, durations, end) {
    if (p.sending) return;
    p.sending = true;
    let i = 0;
    const step = () => {
      if (i === durations.length) {
        output.high = true;
        p.sending = false;
        end?.();
        return;
      }
      output.high = !!(i & 1);
      this.later(durations[i++], step);
    };
    step();
  }
  controlsChanged() {
    for (const p of this.devices) {
      const value = this.runtime.controls[p.id];
      const out = p.outputs;
      if (p.type === 'wokwi-ky-040') {
        out.SW.high = !value?.[1];
        const steps = Math.round(clamp(value?.[0], -1e6, 1e6));
        if (p.position === steps || p.sending) continue;
        p.sending = true;
        const rotate = () => {
          const delta = Math.sign(Math.round(clamp(this.runtime.controls[p.id]?.[0], -1e6, 1e6)) - p.position);
          if (!delta) { p.sending = false; return; }
          const [first, second] = delta > 0 ? [out.CLK, out.DT] : [out.DT, out.CLK];
          first.high = false;
          this.later(1500, () => { second.high = false; });
          this.later(3000, () => { first.high = true; });
          this.later(4500, () => { second.high = true; p.position += delta; });
          this.later(6000, rotate);
        };
        rotate();
      } else if (p.type === 'wokwi-ir-receiver' || p.type === 'wokwi-rotary-dialer') {
        for (const id of p.remotes.length ? p.remotes : [p.id]) {
          const packet = this.runtime.controls[id];
          if (!Array.isArray(packet) || packet[1] === p.history.get(id)) continue;
          p.history.set(id, packet[1]);
          if (p.sending) continue;
          if (out.DAT) {
            // Wokwi remote codes are the wire-order NEC command byte.
            const code = Number(packet[0]) & 255;
            this.pulse(p, out.DAT, [9000, 4500, ...bits([0, 255, code, code ^ 255], 560, 560, 1690), 560]);
          } else {
            const n = Math.floor(clamp(packet[0], 0, 9)) || 10;
            out.DIAL.high = false;
            this.pulse(p, out.PULSE, Array(n).fill([60000, 40000]).flat(), () => { out.DIAL.high = true; });
          }
        }
      }
    }
  }
  update(states) {
    const now = this.runtime.cpu.cycles;
    for (const p of this.devices) {
      if (p.type === 'wokwi-dht22' && p.pins.SDA != null) {
        const level = states[p.pins.SDA];
        if (level === 0) p.lowSince ??= now;
        else if (p.lowSince != null) {
          if (!p.sending && now - p.lowSince >= this.clock * 800) {
            const v = this.runtime.controls[p.id] || [25, 50];
            const packet = climatePacket(v[0], v[1]);
            this.later(30, () => this.pulse(p, p.outputs.SDA, [80, 80, ...bits(packet, 50, 27, 70), 50]));
          }
          p.lowSince = null;
        }
      }
      if (p.type === 'wokwi-hx711' && p.pins.SCK != null) {
        const high = states[p.pins.SCK] === 1;
        if (high && !p.last && !p.waiting) {
          if (!p.bit) {
            p.value = Math.round(clamp(this.runtime.controls[p.id], -8388608, 8388607));
            p.bit = 24;
          }
          p.outputs.DT.high = !!(p.value & (1 << --p.bit));
          if (!p.bit) p.complete = true;
        }
        if (!high && p.last && p.complete) {
          p.complete = false;
          p.waiting = true;
          this.later(2, () => { p.outputs.DT.high = true; });
          this.later(100000, () => { p.outputs.DT.high = false; p.waiting = false; });
        }
        p.last = high;
      }
    }
    return this.sources;
  }
}
