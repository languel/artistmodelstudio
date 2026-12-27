// Reuse the Studio's camera, microphone, audio and MIDI sessions. The circuit
// stores mappings, never device handles, WebSocket addresses or live readings.
import { h } from '../workbench/ui.js';
import { askText } from '../workbench/dialog.js';
import { inputDefault, setInput } from './parts.js';
import { analyzeWebcamFrame, parseExternalPacket } from './sim/externalStreams.js';

const button = (text, fn) => h('button', { class: 'wb-btn', onclick: fn }, text);
const row = (text, control) => h('label', { class: 'pc-field' }, h('span', {}, text), control);
const select = (pairs, value, onchange) => h('select', { onchange: e => onchange(e.target.value) },
  ...pairs.map(([key, label]) => h('option', { value: key, selected: key === value }, label)));
const rect = { x: 0, y: 0, width: 1, height: 1 };

function scale(part, n) {
  const u = Math.min(1, Math.max(0, n));
  if (part.type === 'wokwi-hc-sr04') return Math.round(2 + 398 * u);
  if (part.type === 'wokwi-ntc-temperature-sensor') return Math.round(u * 165 - 40);
  if (part.type.includes('photo')) return Math.round(u * 10000);
  if (part.type.includes('switch') || typeof inputDefault(part) === 'boolean') return Number(u >= .5);
  return Math.round(u * 1023);
}

export class InputLinks {
  constructor(host) {
    this.host = host;
    this.values = {};
    this.prev = new Map();
    this.telemetry = new Map();
    this.unsubscribe = host.app.sources?.on(name => {
      if (!name && host.panel === 'Input links') this.show();
      if (name && host.running && this.links.some(link => link.source === name)) this.sample(name);
    });
  }
  get links() { return this.host.workbench.inputLinks || []; }
  get controls() { return { ...this.host.controls, ...this.values }; }
  reset() { this.values = {}; this.prev.clear(); }
  start() { for (const name of new Set(this.links.map(l => l.source))) this.sample(name); }
  sample(name) {
    const { host } = this;
    const source = host.app.sources?.sampler(name, rect);
    if (!source && name !== '@telemetry') return;
    let motion;
    for (const link of this.links) {
      if (link.source !== name) continue;
      const part = host.diagram.parts.find(p => p.id === link.part);
      if (!part) continue;
      let value;
      if (name === '@telemetry') value = this.telemetry.get(link.channel);
      else if (link.channel === 'brightness') value = source.value(.5, .5);
      else if (link.channel.startsWith('vision.')) {
        if (!motion) {
          const entry = host.app.sources.entries.get(name);
          const previous = this.prev.get(name);
          motion = analyzeWebcamFrame(entry.data, previous?.length === entry.data.length ? previous : null, entry.frame.width, entry.frame.height);
          this.prev.set(name, entry.data);
        }
        value = motion[link.channel.slice(7)];
      } else if (link.channel === 'hand.x' || link.channel === 'hand.y') value = source.hands[0]?.[8]?.[link.channel.at(-1)];
      else if (link.channel === 'cc' || link.channel === 'note') value = source.unit(link.channel, link.number);
      else value = source.signal(link.channel) / (source.range || 1);
      if (!Number.isFinite(value)) continue;
      const next = scale(part, link.reverse ? 1 - value : value);
      if (this.values[part.id] === next) continue;
      this.values[part.id] = next;
      host.inputRows?.get(part.id)?.update(next);
      setInput(host.elements.get(part.id), next);
      if (host.running) host.session.controlsChanged();
    }
  }
  push(data, source) {
    for (const signal of parseExternalPacket(data, source)) {
      if (this.telemetry.size >= 128 && !this.telemetry.has(signal.channel)) continue;
      if (typeof signal.value === 'number') this.telemetry.set(signal.channel, signal.normalized);
    }
    if (this.host.running) this.sample('@telemetry');
    if (this.list) this.list.textContent = [...this.telemetry.keys()].slice(0, 12).join(' · ');
  }
  disconnect() {
    this.link?.close();
    this.link = null;
    this.telemetry.clear();
    if (this.list) this.list.textContent = '';
    for (const l of this.links) if (l.source === '@telemetry') delete this.values[l.part];
    if (this.host.running) this.host.session.controlsChanged();
  }
  async connect(kind) {
    try {
      const url = kind === 'socket' ? await askText('WebSocket address', 'ws://127.0.0.1:8765') : null;
      if (this.host.disposed || (kind === 'socket' && !url)) return;
      if (url && !/^wss?:\/\//i.test(url)) throw Error('Enter a ws:// or wss:// address.');
      this.disconnect();
      const stream = this.link = url ? new WebSocket(url) : new BroadcastChannel('forgering-telemetry');
      stream.onmessage = e => { if (stream === this.link) this.push(e.data, url ? 'websocket' : 'forgering'); };
      stream.onclose = () => { if (stream === this.link) { this.disconnect(); this.host.status('Telemetry closed'); } };
      stream.onerror = () => this.host.status('Telemetry connection failed.', true);
      this.show();
    } catch (err) { this.host.status(err.message, true); }
  }
  show() {
    const host = this.host, sources = host.app.sources;
    const body = h('div', { class: 'pc-rows' });
    const choices = [['', 'Manual'], ...sources.list.map(d => [d.name, d.name]), ['@telemetry', 'Telemetry']];
    for (const p of host.diagram.parts) {
      const input = inputDefault(p);
      if (input === undefined || Array.isArray(input)) continue;
      const link = this.links.find(l => l.part === p.id) || { part: p.id, source: '' };
      const save = patch => {
        const next = { ...link, ...patch };
        host.workbench.inputLinks = this.links.filter(l => l.part !== p.id);
        if (next.source) host.workbench.inputLinks.push(next);
        delete this.values[p.id];
        if (host.running) { this.start(); host.session.controlsChanged(); }
        host.commit(); this.show();
      };
      const fields = name => {
        switch (sources.def(name)?.kind) {
          case 'mic': return ['level'];
          case 'midi': return ['cc', 'note', 'level'];
          case 'sound': case 'audio': return ['level', 'onset', 'bass', 'mid', 'treble', 'pitch'];
          default: return ['brightness', 'vision.motion', 'vision.x', 'vision.y', 'hand.x', 'hand.y'];
        }
      };
      body.append(row(p.label || p.id, select(choices, link.source, source => save({
        source, channel: source === '@telemetry' ? 'ring.pitch' : fields(source)[0], number: 1
      }))));
      if (!link.source) continue;
      body.append(row('Signal', link.source === '@telemetry'
        ? h('input', { value: link.channel, onchange: e => save({ channel: e.target.value.trim() }) })
        : select(fields(link.source).map(v => [v, v]), link.channel, channel => save({ channel }))));
      if (['cc', 'note'].includes(link.channel)) body.append(row('Number', h('input', { type: 'number', min: 0, max: 127,
        value: link.number, onchange: e => save({ number: Number(e.target.value) }) })));
      body.append(row('Invert', h('input', { type: 'checkbox', checked: !!link.reverse, onchange: e => save({ reverse: e.target.checked }) })));
    }
    this.list = h('small', {}, [...this.telemetry.keys()].join(' · '));
    body.append(button('Studio sources…', () => host.app.docks.open('sources')),
      ...(this.link ? [button('Disconnect telemetry', () => { this.disconnect(); this.show(); })] :
        [button('Connect WebSocket…', () => this.connect('socket')), button('Listen to ForgeRing', () => this.connect('ring'))]),
      this.list);
    host.show('Input links', body);
  }
  destroy() { this.unsubscribe?.(); this.disconnect(); this.reset(); }
}
