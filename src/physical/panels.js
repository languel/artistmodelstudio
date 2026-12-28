import { icon } from '../workbench/icons.js';
import { baudRates } from './baud.js';
import { drawingReceiver, p5Receiver, htmlReceiver, threeReceiver, commsReceiver } from './receivers.js';
import { h, row, section, numberField, selectField, whyField } from '../workbench/ui.js';
import { askText } from '../workbench/dialog.js';
import { colorField } from '../workbench/colorPicker.js';
import { drawingAsset, drawingBoards, imageAttachment } from './assets.js';
import { boardsOf } from '../process/boards.js';
import { elementByType } from './sim/elements.js';
import { isAVRBoard, partPins } from './sim/circuit.js';
import { isBreadboard } from './sim/breadboard.js';
import { isPot } from './sim/inputModels.js';
import { servoVariants } from './sim/servoCatalog.js';
import { exportProject } from './project.js';
import { projectArchive } from './sim/projectArchive.js';
import { basePath } from './shared/basePath.js';

const option = (value, text, active) => h('option', { value, selected: active }, text);
const btn = (text, action, title) => h('button', { class: 'wb-btn', onclick: action, title: title || text }, text);
const defaults = {
  'wokwi-mpu6050': { temperature: 25 },
  'wokwi-ds1307': { startTime: '2000-01-01T00:00:00Z' },
  'wokwi-resistor': { value: 1000 },
  'wokwi-led': { color: 'red', brightness: 1 },
  'wokwi-rgb-led': { common: 'cathode' },
  'wokwi-7segment': { common: 'cathode' },
  'wokwi-photoresistor-sensor': { threshold: 2.5, gamma: .7, rl10: 50 },
  'wokwi-pir-motion-sensor': { delayTime: 5, inhibitTime: 1.2, retrigger: true },
  'wokwi-ntc-temperature-sensor': { beta: 3950 },
  'wokwi-flame-sensor': { threshold: 512, activeLow: true },
  'wokwi-gas-sensor': { threshold: 512, activeLow: true },
  'wokwi-small-sound-sensor': { threshold: 512 },
  'wokwi-big-sound-sensor': { threshold: 512 },
  'wokwi-led-ring': { pixels: 16 },
  'wokwi-neopixel-matrix': { rows: 8, cols: 8 },
  'wokwi-membrane-keypad': { columns: 4 },
  'wokwi-stepper-motor': { stepsPerRevolution: 200 }
};

const actions = (...buttons) => h('div', { class: 'wb-row wb-row-actions' }, ...buttons);
const field = (key, input) => {
  const label = key === 'maxResistance' ? 'Max Ω' : key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
  if (input.tagName === 'SELECT') input.className = 'wb-select';
  return row(label, input, key);
};

function transformSection(canvas, part) {
  const group = section('Transform');
  const fields = [];
  let before;
  function parameter(label, key, scale = false) {
    const read = () => scale ? (part[key] ?? 1) * 100 : part[key] ?? 0;
    const input = numberField({
      value: +read().toFixed(2), title: label, step: 1,
      ...(scale ? { min: 5, max: 2000, def: 100 } : { min: -1e9, max: 1e9, def: 0 }),
      onChange(value, { final }) {
        before ??= canvas.checkpoint();
        part[key] = scale ? value / 100 : value;
        canvas.updateTransform(new Set([part.id]), final && before);
        if (final) before = null;
      }
    });
    fields.push(() => {
      if (document.activeElement !== input && !before) input._setValue(+read().toFixed(2));
    });
    group.append(row(label, input));
  }
  parameter('X', 'left');
  parameter('Y', 'top');
  parameter('Angle °', 'rotate');
  parameter('Scale X %', 'scaleX', true);
  parameter('Scale Y %', 'scaleY', true);
  group.refresh = () => fields.forEach(sync => sync());
  return group;
}

export function inspector(host, p, inputRow) {
  const info = elementByType.get(p.type);
  const pins = partPins(p);
  const heading = h('span', {}, p.label || p.id);
  const name = h('input', { class: 'wb-inline', value: p.label || '', placeholder: p.id, maxlength: 100,
    onkeydown: e => {
      e.stopPropagation();
      if (e.key === 'Escape') name.value = p.label || '';
      if (e.key === 'Enter' || e.key === 'Escape') name.blur();
    },
    onchange: () => { host.setPartLabel(p, name.value); name.value = p.label; heading.textContent = p.label || p.id; }
  });
  const type = h('button', { class: 'wb-btn pc-type', title: 'Open component definition · ' + p.type,
    onclick: () => host.openPartDocs(p.id) }, h('span', {}, info.name), h('span', { html: icon('book') }));
  const transform = transformSection(host.canvas, p);
  const out = h('div', { class: 'pc-part-properties' },
    h('div', { class: 'wb-panel-title', title: info.modelDescription }, heading,
      h('span', { class: 'wb-muted' }, ' · ' + pins.length + (pins.length === 1 ? ' terminal' : ' terminals') + (info.modeled ? '' : ' · Visual only'))),
    section('Element', true, row('Type', type), row('Name', name), row('Board', h('span', {}, host.board().title))));
  out.refresh = transform.refresh;
  if (isAVRBoard(p.type)) {
    const baud = selectField(baudRates(host.baud).map(n => [n, String(n)]), host.baud, n => host.setBaud(+n), 'Serial baud rate');
    const action = (glyph, title, label, onclick) => h('button', {
      class: 'wb-icon-btn', title, 'aria-label': label, html: icon(glyph), onclick
    });
    const connect = action('usb', 'Connect', 'Arduino connections', e => host.connectionMenu(e));
    out.append(section('Arduino', true, row('Baud rate', baud),
      actions(action('script', 'Code', 'Edit Arduino sketch', () => host.editSketch()), connect,
        action('comms', 'Serial', 'Open serial monitor', () => host.monitor.show('Serial')))));
    out.refresh = () => {
      transform.refresh();
      baud.disabled = host.session.busy;
      const connected = host.mode === 'usb';
      connect.classList.toggle('on', connected);
      connect.title = connected ? 'USB connected' : 'Connect';
      connect.setAttribute('aria-label', connected ? 'Arduino connections, USB connected' : 'Arduino connections');
    };
    out.refresh();
  }
  const settings = section('Settings');
  const attrs = { ...info.attrs, ...defaults[p.type], ...(isPot(p.type) ? { maxResistance: 10000 } : {}),
    ...(isBreadboard(p.type) ? { color: '#eeefea' } : {}), ...p.attrs };
  if (p.type.startsWith('wokwi-lcd') && attrs.pins === 'i2c') attrs.i2cAddress ??= '0x27';
  if (p.type === 'wokwi-ssd1306') attrs.i2cAddress ??= '0x3c';
  const edit = patch => host.editAttrs(p, patch);
  for (const [key, value] of Object.entries(attrs)) {
    if (['servoModel', 'continuous', 'label', 'size', 'appearance', 'tint'].includes(key) || typeof value === 'object') continue;
    const change = next => edit({ [key]: next });
    let input;
    if (typeof value === 'boolean') input = h('input', { type: 'checkbox', checked: value, onchange: e => change(e.target.checked) });
    else if (key === 'common') input = h('select', { onchange: e => change(e.target.value) }, ...['anode', 'cathode'].map(v => option(v, v, value === v)));
    else if (/^#[\da-f]{6}/i.test(value)) input = colorField(value, change, { app: host.app });
    else if (typeof value === 'number' && p.type !== 'wokwi-resistor') {
      input = numberField({ value, step: ['columns', 'rows', 'cols', 'pixels', 'stepsPerRevolution', 'maxResistance', 'beta'].includes(key) ? 1 : .01,
        def: defaults[p.type]?.[key] ?? info.attrs?.[key] ?? value,
        onChange: (v, { final }) => { if (final) change(v); } });
    } else input = h('input', { class: 'wb-inline', value: String(value), onchange: e => change(e.target.value) });
    input.setAttribute('aria-label', p.id + ' ' + key);
    settings.append(field(key, input));
  }
  if (p.type === 'wokwi-servo') {
    const a = attrs.servoAttachment;
    const drawings = drawingBoards(host.app.store.doc);
    const images = Object.entries(host.workbench.assets || {}).filter(([, asset]) => asset.src?.startsWith('data:image/'));
    settings.append(field('Model', h('select', { onchange: e => edit({ continuous: false, ...servoVariants[e.target.value].attrs }) },
      ...servoVariants.map((v, i) => option(i, v.name, v.attrs.servoModel === attrs.servoModel)))));
    settings.append(field('Attachment', h('select', { onchange: e => {
      const kind = e.target.value;
      if (kind.startsWith('image:') || kind.startsWith('board:')) {
        const name = kind.startsWith('board:') ? drawingAsset(host, drawings[Number(kind.slice(6))]) : kind.slice(6);
        edit({ servoAttachment: imageAttachment(host.workbench, name) });
        return;
      }
      edit({ servoAttachment: kind ? { kind, length: 120, color: '#4e8da6', trace: kind === 'pen' } : null });
    } }, ...['', 'arm', 'arc', 'pen'].map(k => option(k, k || 'None', k === (a?.kind || ''))), ...images.map(([name]) => option('image:' + name, name, a?.asset === name)),
      ...drawings.map((b, i) => option('board:' + i, 'Copy · ' + b.title, false)))));
    if (a) {
      for (const key of ['length', 'offset', ...(a.kind === 'drawing' ? ['pivotX', 'pivotY', 'aspect'] : [])]) {
        const value = a[key] ?? (key === 'pivotY' ? .5 : key === 'aspect' ? 1 : 0);
        settings.append(field(key, numberField({ value, step: key === 'length' ? 1 : .01,
          onChange: (v, { final }) => { if (final) edit({ servoAttachment: { ...a, [key]: v } }); } })));
      }
      settings.append(field('Trace', h('input', { type: 'checkbox', checked: a.trace, onchange: e => edit({ servoAttachment: { ...a, trace: e.target.checked } }) })));
    }
  }
  if (host.mechanisms.pivots().has(p.id)) settings.append(btn('Attach mechanism…', e => host.mechanisms.menu(e, p.id)));
  if (settings.childElementCount > 1) out.append(settings);
  if (inputRow) out.append(section('Input', true, inputRow));
  out.append(transform);
  if (pins.length) out.append(section('Terminals', false, h('div', { class: 'wb-muted' }, pins.join(' · '))));
  out.append(section('Reason', true, whyField(p.why, value => { p.why = value; host.commit(); })));
  out.append(section('Part', false, actions(
    btn('Save part preset…', async () => {
      const name = await askText('Part preset name', p.label || info.name);
      if (!name?.trim()) return;
      (host.workbench.components ||= []).push({ name: name.trim(), base: p.type, attrs: structuredClone(p.attrs || {}) });
      host.commit(); host.status('Saved to Parts · Custom');
    }),
    btn('Edit attributes…', async () => {
      const value = await askText('Part attributes · JSON', JSON.stringify(p.attrs || {}));
      if (value === null) return;
      try {
        const obj = JSON.parse(value);
        if (!obj || Array.isArray(obj) || typeof obj !== 'object') throw Error('Expected an object.');
        edit({ ...Object.fromEntries(Object.keys(p.attrs || {}).map(key => [key, null])), ...obj });
      } catch (e) { host.status(e.message, true); }
    }),
    btn('Delete part', () => { host.canvas.selectPart(p.id); host.canvas.deleteSelection(); host.closePanel(); }))));
  return out;
}

function download(data, name, type) {
  const a = h('a', { download: name, href: URL.createObjectURL(new Blob([data], { type })) });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export function exportItems(host) {
  const get = () => {
    host.flush();
    host.commit(true);
    return exportProject(host.app.store.doc, host.board());
  };
  const name = (host.workbench.name || 'Arduino').replace(/[^\w.-]+/g, '-');
  return [
    ...['png', 'svg'].map(format => ({ label: 'Circuit diagram (.' + format + ')', run: async () => {
      try {
        const { circuitSVG, circuitPNG } = await import('./exportCircuit.js');
        const drawing = circuitSVG(host);
        if (format === 'svg') download(drawing.svg, name + '.svg', 'image/svg+xml');
        else download(await circuitPNG(drawing), name + '.png', 'image/png');
      } catch (err) { host.status(err.message, true); }
    } })),
    { label: 'Arduino sketch (.ino)', run: () => download(get().arduino, host.workbench.arduinoName || 'sketch.ino', 'text/plain') },
    { label: 'p5comp project (.json)', run: () => download(JSON.stringify(get(), null, 2), name + '.json', 'application/json') },
    { label: 'Project with sketches (.zip)', run: async () => {
      try {
        const project = get();
        const { standaloneFiles } = await import('./standalone.js');
        const library = async file => {
          const response = await fetch(basePath('libraries/' + file));
          if (!response.ok) throw Error('Missing ' + file);
          return response.text();
        };
        const libraries = {
          'p5.js': Number(project.workbench.settings?.p5Major) === 1
            ? await library('p5-v1.min.js') : await host.app.frames.p5Text(),
          'p5.webserial.js': await library('p5.webserial.js'),
          ...standaloneFiles(project, host.baud)
        };
        download(projectArchive(project, libraries), name + '.zip', 'application/zip');
      } catch (e) { host.status(e.message, true); }
    } }
  ];
}

export function fileItems(host) {
  const { app, id, workbench: w } = host;
  const open = name => host.editSketch(name);
  return [
    { label: w.arduinoName || 'sketch.ino', run: () => host.editSketch() },
    ...Object.keys(w.files || {}).map(name => ({ label: name, run: () => open(name) })),
    { label: 'New file…', run: async () => {
      const name = await askText('New sketch file', 'helpers.h');
      if (!name) return;
      if (!/^[\w-][\w.-]*\.(ino|h|hpp|cpp|c|js|html|css)$/i.test(name) || name.includes('..') || ['StudentSketch.ino', w.arduinoName || 'sketch.ino', w.p5Name || 'sketch.js'].includes(name)) {
        host.status('Choose a different sketch filename.', true); return;
      }
      if (!Object.hasOwn(w.files || {}, name)) {
        (w.files ||= {})[name] = '';
        host.commit();
      }
      open(name);
    } },
    ...Object.keys(w.files || {}).length ? [{ label: 'Remove file', items: Object.keys(w.files).map(name => ({ label: name, run: () => {
      delete w.files[name];
      app.store.beginStep();
      for (const b of boardsOf(app.store.doc)) if (b.of === id && b.codeFile === name) app.store.removeBoard(b.id);
      host.commit(); app.store.endStep();
    } })) }] : []
  ];
}
export function linkItems(host) {
  const { app, id } = host;
  function create(kind, label, code) {
    host.flush();
    app.store.beginStep();
    let b;
    try {
      b = app.store.addBoard({ title: 'Serial · ' + label, width: 480, height: 360, ground: '#222426', adopt: false });
      app.store.updateBoard(b.id, { kind, code, arduinoId: id, arduinoPart: app.physical.controller(id)?.id });
      app.setBoardLive(b.id, true);
      if (kind === 'drawing') app.setBoardFollow(b.id, true);
    } finally { app.store.endStep(); }
    app.goToBoard(b.id);
  }
  const existing = boardsOf(app.store.doc).filter(b => ['p5', 'html', 'three'].includes(b.kind));
  const channels = [...new Set([...Object.keys(host.signals), 'led', 'ch0'])];
  return [
    { label: 'New linked drawing', run: () => create('drawing', 'Drawing', drawingReceiver(id)) },
    { label: 'New linked p5 board', run: () => create('p5', 'p5', p5Receiver) },
    { label: 'p5 comms templates', items: [['native', 'Web Serial'], ['webserial', 'p5.webserial']].map(([api, label]) => ({
      label, run: async () => create('p5', label, await commsReceiver(api, host.baud))
    })) },
    { label: 'New linked HTML board', run: () => create('html', 'HTML', htmlReceiver) },
    { label: 'New linked Three.js board', run: () => create('three', 'Three.js', threeReceiver) },
    { label: 'Copy Studio signal', items: channels.map(name => ({
      label: name, run: async () => {
        const expr = 'source(' + JSON.stringify('pcomp_' + id) + ').signal(' + JSON.stringify(name) + ')';
        try { await navigator.clipboard.writeText(expr); app.log('Copied ' + expr); }
        catch { app.log(expr); }
      }
    })) },
    { label: 'Input links', run: () => { host.links.show(); } },
    ...(existing.length ? ['-'] : []),
    ...existing.map(b => ({
      label: b.title, hint: b.kind, active: app.physical.linkedId(b) === id, run: () => {
        app.physical.link(b.id, app.physical.linkedId(b) === id ? null : id);

      }
    }))
  ];
}

const colors = ['#58b3a6', '#ce884c', '#889bdc', '#c2779c', '#a2b567', '#b69ed9'];
export class SerialPanel {
  constructor(host) {
    this.host = host;
    this.buffers = { Serial: [], Build: [], Plot: [] };
    this.tabs = ['Serial', 'Plot', 'Build'].map(label => btn(label, () => this.display(label),
      label === 'Build' ? 'Compiler and upload log' : label));
    this.baud = h('select', { title: 'Baud rate', 'aria-label': 'Baud rate', onchange: e => host.setBaud(+e.target.value) },
      ...baudRates(host.baud).map(n => option(n, n, n === host.baud)));
    this.text = h('pre', { class: 'pc-log', tabindex: 0 });
    this.graph = h('canvas', { width: 960, height: 144, class: 'pc-plot' });
    this.entry = h('input', { type: 'text', placeholder: 'Send to board', 'aria-label': 'Serial message' });
    this.ending = h('select', { title: 'Line ending', 'aria-label': 'Line ending' },
      ...[['\n', 'LF'], ['\r\n', 'CRLF'], ['\r', 'CR'], ['', 'None']].map(([k, t]) => option(k, t, k === '\n')));
    this.submit = h('button', { class: 'wb-btn', type: 'submit' }, 'Send');
    this.form = h('form', { class: 'pc-bar', onsubmit: e => {
      e.preventDefault();
      if (host.connected) host.write(new TextEncoder().encode(this.entry.value + this.ending.value));
      this.entry.select();
    } }, this.entry, this.ending, this.submit);
    this.hold = btn('Freeze', () => { this.frozen = !this.frozen; this.hold.classList.toggle('on', this.frozen); if (!this.frozen) this.draw(); });
    this.el = h('section', { class: 'pc-monitor', hidden: true },
      h('div', { class: 'pc-bar' }, ...this.tabs, h('span', { class: 'pc-space' }), this.baud, this.hold,
        btn('Clear', () => { this.buffers[this.tab] = []; this.draw(); }), btn('Code', () => host.editSketch(), 'Open controller code')),
      this.text, this.graph, this.form);
    this.tab = 'Serial';
  }
  sync() { this.submit.disabled = !this.host.connected; this.baud.disabled = this.host.session.busy; this.baud.value = String(this.host.baud); }
  show(tab) { this.host.studio.openMonitor(this.host, tab); }
  display(tab) {
    this.tab = tab;
    this.el.hidden = false;
    this.form.hidden = tab !== 'Serial';
    this.graph.hidden = tab !== 'Plot';
    this.text.hidden = tab === 'Plot';
    this.tabs.forEach(b => b.classList.toggle('on', b.textContent === tab));
    this.draw();
  }
  append(tab, text, values) {
    const lines = this.buffers[tab];
    lines.push(text); if (lines.length > 400) lines.shift();
    if (values) {
      if (!Object.keys(values).length) {
        const numbers = text.slice(2).split(/[,\s]+/).map(Number);
        values = Object.fromEntries(numbers.map((n, i) => ['ch' + i, n]).filter(([, n]) => Number.isFinite(n)));
      }
      this.buffers.Plot.push(values);
      if (this.buffers.Plot.length > 300) this.buffers.Plot.shift();
    }
    if (this.el.isConnected && !this.el.hidden && !this.frozen && !this.scheduled) {
      this.scheduled = requestAnimationFrame(() => { this.scheduled = null; this.draw(); });
    }
  }
  draw() {
    const rows = this.buffers[this.tab];
    if (this.tab !== 'Plot') {
      this.text.textContent = rows.join('\n');
      this.text.scrollTop = this.text.scrollHeight;
      return;
    }
    const ctx = this.graph.getContext('2d'), { width, height } = this.graph;
    ctx.clearRect(0, 0, width, height);
    if (!rows.length) return;
    const keys = [...new Set(rows.flatMap(row => Object.keys(row)))].slice(0, 8);
    const vals = rows.flatMap(row => keys.map(key => row[key])).filter(Number.isFinite);
    const min = Math.min(...vals, 0), max = Math.max(...vals, min + 1);
    ctx.font = '16px monospace'; ctx.lineWidth = 2;
    keys.forEach((key, i) => {
      ctx.strokeStyle = ctx.fillStyle = colors[i % colors.length];
      ctx.fillText(key + ' ' + (rows.at(-1)[key] ?? '–'), i * width / keys.length + 5, 17);
      ctx.beginPath();
      rows.forEach((row, x) => {
        if (Number.isFinite(row[key])) ctx.lineTo(width * x / Math.max(1, rows.length - 1), height - 5 - (height - 32) * (row[key] - min) / (max - min));
      });
      ctx.stroke();
    });
  }
}
