/**
 * MIDI in as a source (docs/sources-parity.md). Like the microphone it is a picture that changes: the 128 controllers as a grid
 * of cells (the brighter, the higher) over a keyboard strip with the held notes lit. Code reads it by name:
 *
 *   const m = source('midi');
 *   m.cc(7)             controller 7 on any channel (the last one that moved it); m.cc(7, 2) on channel 2
 *   m.note(60)          the velocity held (0 when released); m.note(60, 10) on channel 10
 *   m.notes             the notes held: [{ note, velocity, channel }]
 *   m.recent(150)       the notes that started in the last 150 ms (a hit, for code that runs each frame)
 *   m.bend              the last bend, any channel; m.signal('bend.2') on channel 2
 *   m.level             the loudest held velocity
 *   m.last              the last message: { type: 'cc' | 'note' | 'off' | 'bend', channel, number, value }
 *   m.signal('cc.1.7')  by name, threeditor's topics after the kind: cc.<ch>.<n>, cc.<n>, note.<ch>.<n>, note.<n>, bend, bend.<ch>,
 *                       level (also with 'midi.' first: 'midi.cc.1.7')
 *   m.raw('cc', 7)      always MIDI's own values; m.unit('cc', 7) always 0..1 (bend -1..1)
 *   m.range             127 or 1: which the readers above give
 *   m.onNote = n => …   each note on, as it arrives ({ note, velocity, channel })
 *
 * Values are MIDI's own by default (range 127: controllers and velocities 0..127, bend -8192..8191, as threeditor's topics);
 * a source set to range 1 gives 0..1 (bend -1..1), the scale of artmost's other signals. The Sources panel switches it.
 *
 * One MIDI access is shared; a source listens to every input, or to one (`deviceId` on the source). The browser asks for
 * permission when the first MIDI source starts (from a click).
 */

const W = 512, H = 256;
let access = null, asking = null;

/** The browser's MIDI access (asked once). */
export async function midiAccess() {
  if (access) return access;
  if (!navigator.requestMIDIAccess) throw new Error('This browser has no Web MIDI (Chrome, Edge, Firefox and Opera do)');
  asking ||= navigator.requestMIDIAccess({ sysex: false }).then(a => (access = a)).catch(err => { asking = null; throw new Error(err?.name === 'SecurityError' || err?.name === 'NotAllowedError' ? 'MIDI is blocked: allow it in the address bar and try again' : `Could not open MIDI: ${err?.message || err}`); });
  return asking;
}

/** The MIDI inputs now: [{ id, name }]. */
export async function midiInputs() { const a = await midiAccess(); return [...a.inputs.values()].map(p => ({ id: p.id, name: p.name || p.id })); }

/** Parse one message into what changed (or null for what a source does not keep: clock, sysex, aftertouch…). */
export function parseMidi(data) {
  const [status = 0, a = 0, b = 0] = data || [];
  const kind = status & 0xf0, channel = (status & 0x0f) + 1;
  if (kind === 0xb0) return { type: 'cc', channel, number: a, raw: b, value: b / 127 };
  if (kind === 0x90 && b > 0) return { type: 'note', channel, number: a, raw: b, value: b / 127 };
  if (kind === 0x80 || kind === 0x90) return { type: 'off', channel, number: a, raw: 0, value: 0 };
  if (kind === 0xe0) { const raw = ((b << 7) | a) - 8192; return { type: 'bend', channel, number: 0, raw, value: raw / (raw < 0 ? 8192 : 8191) }; }
  return null;
}

/** The state a stream of messages leaves (shared by the studio's source and a sketch's `midi`). */
export function midiState() {
  const st = {
    cc: new Map(), ccAny: new Array(128).fill(0), held: new Map(), bendBy: new Map(), bendAny: 0, last: null, hits: [],
    apply(m, now = performance.now()) {
      if (!m) return false;
      st.last = { type: m.type, channel: m.channel, number: m.number, value: m.value, raw: m.raw };
      if (m.type === 'cc') { st.cc.set(`${m.channel}.${m.number}`, m.raw); st.ccAny[m.number] = m.raw; }
      else if (m.type === 'note') { st.held.set(`${m.channel}.${m.number}`, { note: m.number, velocity: m.value, channel: m.channel, raw: m.raw }); st.hits.push({ note: m.number, velocity: m.value, raw: m.raw, channel: m.channel, at: now }); if (st.hits.length > 64) st.hits.shift(); }
      else if (m.type === 'off') st.held.delete(`${m.channel}.${m.number}`);
      else if (m.type === 'bend') { st.bendBy.set(m.channel, m.raw); st.bendAny = m.raw; }
      return true;
    }
  };
  return st;
}

/** What code reads, over a state (the live source, or a sketch's copy). */
export function midiReader(st, live = {}) {
  // Everything is kept as it came (0..127, bend -8192..8191) and scaled on reading: range 1 → 0..1 (bend -1..1).
  const unitOn = () => Number(live.range) === 1;
  const ccRaw = (n, ch) => (ch ? st.cc.get(`${ch}.${n}`) || 0 : st.ccAny[n] || 0);
  const noteRaw = (n, ch) => { if (ch) return st.held.get(`${ch}.${n}`)?.raw || 0; let v = 0; for (const h of st.held.values()) if (h.note === n) v = Math.max(v, h.raw); return v; };
  const bendRaw = ch => (ch ? st.bendBy.get(ch) || 0 : st.bendAny);
  const unit = (kind, v) => (kind === 'bend' ? v / (v < 0 ? 8192 : 8191) : v / 127);
  const out = (kind, v) => (unitOn() ? unit(kind, v) : v);
  const vel = h => (unitOn() ? h.velocity : h.raw);
  const r = {
    get range() { return unitOn() ? 1 : 127; },
    cc: (n, ch) => out('cc', ccRaw(Number(n), ch && Number(ch))),
    note: (n, ch) => out('note', noteRaw(Number(n), ch && Number(ch))),
    get notes() { return [...st.held.values()].map(h => ({ note: h.note, velocity: vel(h), channel: h.channel })); },
    recent: (ms = 150) => { const t = performance.now() - ms; return st.hits.filter(h => h.at >= t).map(h => ({ note: h.note, velocity: vel(h), channel: h.channel })); },
    get bend() { return out('bend', bendRaw()); },
    get level() { let v = 0; for (const h of st.held.values()) v = Math.max(v, h.raw); return out('note', v); },
    get last() { const m = st.last; return m && { type: m.type, channel: m.channel, number: m.number, value: unitOn() ? m.value : m.raw }; },
    raw: (kind, n, ch) => (kind === 'cc' ? ccRaw(Number(n), ch && Number(ch)) : kind === 'note' ? noteRaw(Number(n), ch && Number(ch)) : kind === 'bend' ? bendRaw(n && Number(n)) : 0),
    unit: (kind, n, ch) => unit(kind, r.raw(kind, n, ch)),
    signal(name) {
      const p = String(name || '').replace(/^midi\./, '').split('.');
      if (p[0] === 'cc') return p.length > 2 ? r.cc(p[2], p[1]) : r.cc(p[1]);
      if (p[0] === 'note') return p.length > 2 ? r.note(p[2], p[1]) : r.note(p[1]);
      if (p[0] === 'bend') return out('bend', bendRaw(p[1] && Number(p[1])));
      if (p[0] === 'level') return r.level;
      return 0;
    },
    get onNote() { return live.onNote || null; },
    set onNote(f) { live.onNote = typeof f === 'function' ? f : null; }
  };
  return r;
}

export async function midiLive({ deviceId = '', range = 127 } = {}) {
  const a = await midiAccess();
  const st = midiState();
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  let dirty = true;
  const live = { kind: 'midi', canvas, ready: true, version: 0, mirror: false, deviceId, range: Number(range) === 1 ? 1 : 127, onNote: null, onMessage: null };
  const onmidimessage = ev => {
    const m = parseMidi(ev.data);
    if (!st.apply(m)) return;
    dirty = true;
    live.onMessage?.(Array.from(ev.data), m);
    if (m.type === 'note') { try { live.onNote?.({ note: m.number, velocity: live.range === 1 ? m.value : m.raw, channel: m.channel }); } catch (err) { console.error(err); } }
  };
  const bound = new Set();
  const bind = () => {
    for (const p of bound) if (p.onmidimessage === onmidimessage) p.onmidimessage = null;
    bound.clear();
    for (const p of a.inputs.values()) if (!live.deviceId || p.id === live.deviceId) { p.onmidimessage = onmidimessage; bound.add(p); }
    live.ports = [...bound].map(p => p.name || p.id);
  };
  bind();
  a.addEventListener?.('statechange', bind);
  // (descriptors, not values: the reader's getters stay live)
  const { range: _r, onNote: _o, ...readers } = Object.getOwnPropertyDescriptors(midiReader(st, live));   // (range and onNote stay plain fields of live, which the reader reads)
  Object.defineProperties(live, readers);
  Object.assign(live, {
    /** Listen to one input (its id), or to all (''). */
    setDevice(id) { live.deviceId = id || ''; bind(); dirty = true; },
    /** 127: MIDI's own values (the default); 1: 0..1. */
    setScale(v) { live.range = Number(v) === 1 ? 1 : 127; },
    /** Feed a message as if it came from a device (tests, recordings played back). */
    feed(data) { onmidimessage({ data }); },
    tick() {
      if (!dirty) return;
      dirty = false;
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      // The controllers: 16 × 8 cells, controller n at column n % 16, row n / 16.
      const cw = W / 16, ch = (H * 0.62) / 8;
      g.font = '9px ui-monospace, monospace'; g.textBaseline = 'top';
      for (let n = 0; n < 128; n++) {
        const v = (st.ccAny[n] || 0) / 127, x = (n % 16) * cw, y = Math.floor(n / 16) * ch;
        g.fillStyle = v ? `hsl(${200 - v * 160} 80% ${12 + v * 48}%)` : '#111';
        g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        if (v) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText(String(n), x + 3, y + 3); }
      }
      // The keyboard: 128 keys, the black ones shorter; held notes lit by their velocity.
      const ky = H * 0.66, kh = H - ky, kw = W / 128, black = [1, 3, 6, 8, 10];
      const vel = new Map(); for (const h of st.held.values()) vel.set(h.note, Math.max(vel.get(h.note) || 0, h.velocity));
      for (let n = 0; n < 128; n++) {
        const isBlack = black.includes(n % 12), v = vel.get(n) || 0;
        g.fillStyle = v ? `hsl(${40 - v * 40} 90% ${45 + v * 20}%)` : isBlack ? '#333' : '#bbb';
        g.fillRect(n * kw, ky + (isBlack ? 0 : 0), Math.max(1, kw - 0.5), isBlack ? kh * 0.6 : kh);
      }
      // The bend, a line across the top of the keyboard from the middle.
      const b = live.unit('bend');
      if (b) { g.fillStyle = '#f2b84b'; g.fillRect(W / 2 + Math.min(0, b) * W / 2, ky - 6, Math.abs(b) * W / 2, 3); }
      live.version++;
    },
    // (the controls a clip has; MIDI has none)
    setRate() {}, setVolume() {}, setLoop() {}, setRange() {}, hasAudio: () => false,
    stop() {
      live.ready = false;
      for (const p of bound) if (p.onmidimessage === onmidimessage) p.onmidimessage = null;
      bound.clear();
      a.removeEventListener?.('statechange', bind);
    }
  });
  return live;
}
