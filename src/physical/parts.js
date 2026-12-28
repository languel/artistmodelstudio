import { paintRange } from '../workbench/rangeInput.js';
// Wokwi components and p5comp's classroom-specific devices. Only loaded when a
// circuit is visible. Each board owns its own elements, controls and wiring.
import '@wokwi/elements';
import './sim/extraElements.js';
import './sim/simpleElements.js';
import './sim/foundationElements.js';
import './sim/instrumentElements.js';
import { h } from '../workbench/ui.js';
import { ROTATE_CURSOR } from '../workbench/icons.js';
import { isBreadboard, breadboardSVG, breadboardPins } from './sim/breadboard.js';
import { isAVRBoard, isMomentarySwitch } from './sim/circuit.js';
import { resistance } from './sim/passiveStates.js';
import { isPot, isSensorInput } from './sim/inputModels.js';
import { elementByType } from './sim/elements.js';
import { dipCount } from './sim/switchTypes.js';
import { paintScreen } from './sim/screens.js';
import { paintRGBGlow } from './sim/ledAppearance.js';

const toggle = type => ['wokwi-slide-switch', 'p5comp-slide-switch', 'p5comp-toggle-switch'].includes(type);
const stick = 'wokwi-analog-joystick', tilt = 'wokwi-tilt-switch', ntc = 'wokwi-ntc-temperature-sensor';
const sonar = 'wokwi-hc-sr04', photo = 'p5comp-photoresistor', pir = 'wokwi-pir-motion-sensor', keypad = 'wokwi-membrane-keypad';
export function inputDefault({ type, attrs = {} }) {
  if (isPot(type)) return Number(attrs.value ?? 512);
  if (type === sonar) return 100;
  if (type === photo) return Number(attrs.value ?? 100);
  if (dipCount(type)) return attrs.values || Array(dipCount(type)).fill(0);
  if (type === keypad) return [];
  if (type === 'wokwi-dht22') return [Number(attrs.temperature ?? 25), Number(attrs.humidity ?? 50)];
  if (type === 'wokwi-ky-040') return [0, false];
  if (type === 'wokwi-rotary-dialer' || type === 'wokwi-ir-remote') return [0, 0];
  if (type === 'wokwi-hx711') return Number(attrs.raw ?? 0);
  if (type === 'wokwi-mpu6050') return [0, 0, 1, 0, 0, 0];
  if (type === stick) return [512, 512, false];
  if (type === ntc) return Number(attrs.temperature ?? 25);
  if (type === pir || type === tilt) return 0;
  if (isSensorInput(type)) return type.includes('photo') ? Number(attrs.lux ?? 500) : Number(attrs.level || 0);
  if (isMomentarySwitch(type)) return !!attrs.pressed;
  if (toggle(type)) return Number(attrs.value || 0);
}

export function applyAttrs(el, part) {
  for (const [key, value] of Object.entries(part.attrs || {})) {
    if (/^(on|innerHTML|outerHTML|style|src|href|id$|class|slot|textContent|__|constructor)/i.test(key) || ['tint', 'appearance'].includes(key)) continue;
    if (!(key in el) || typeof el[key] === 'function') continue;
    if (!['string', 'number', 'boolean'].includes(typeof value) && !Array.isArray(value)) continue;
    el[key] = typeof el[key] === 'number' ? Number(value) : typeof el[key] === 'boolean' ? value === true || value === 'true' : value;
  }
  if (part.type === 'wokwi-resistor') el.value = String(resistance(part.attrs?.value));
}

export function setInput(element, value) {
  if (!element) return;
  const type = element.localName;
  if (isPot(type) || type === photo || toggle(type)) element.value = value;
  if (type === 'wokwi-ky-040' && Array.isArray(value)) element.angle = value[0] * (element.stepSize || 18);
  if (type === stick && Array.isArray(value)) {
    element.xValue = (value[0] - 512) / 512;
    element.yValue = (value[1] - 512) / 512;
    element.pressed = !!value[2];
  }
  if (isMomentarySwitch(type)) element.pressed = Boolean(value);
  if (dipCount(type) && Array.isArray(value)) element.values = [...value];
}

export function mountPart(host, p) {
  const { id, type } = p;
  const info = elementByType.get(type);
  if (!info) throw Error('Unknown part ' + type);
  const wrapper = h('div', { class: 'part', 'data-id': id, style: { left: p.left + 'px', top: p.top + 'px' } });
  const body = h('div', { class: 'part-body' });
  wrapper.append(
    h('div', { class: 'part-frame' },
      ...['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(edge => h('button', {
        class: 'part-scale', 'data-edge': edge, 'aria-label': 'Scale ' + id + ' ' + edge,
        title: 'Scale · Shift for proportions · Option from center',
        style: { left: edge.includes('w') ? '0' : edge.includes('e') ? '100%' : '50%',
          top: edge.includes('n') ? '0' : edge.includes('s') ? '100%' : '50%', cursor: edge + '-resize' }
      })),
      ...['nw', 'ne', 'sw', 'se'].map(corner => h('button', {
        class: 'part-rotate', 'aria-label': 'Rotate ' + id + ' ' + corner,
        style: { cursor: ROTATE_CURSOR,
          left: corner.endsWith('w') ? 'calc(-13 * var(--pc-unit))' : 'calc(100% + 13 * var(--pc-unit))',
          top: corner.startsWith('n') ? 'calc(-13 * var(--pc-unit))' : 'calc(100% + 13 * var(--pc-unit))' }
      })),
      h('button', { class: 'part-handle', title: info.name + ' · Drag to move, double-click to rename' }, p.label || p.attrs?.label || id)), body);
  let el;
  if (isBreadboard(type)) {
    body.innerHTML = breadboardSVG(p);
    el = body.firstElementChild;
    el.pinInfo = breadboardPins(p);
  } else {
    el = document.createElement(type);
    applyAttrs(el, p);
    body.append(el);
    const set = value => host.setControl(id, value);
    const initial = inputDefault(p);
    if (initial !== undefined) host.controls[id] ??= initial;
    if (isAVRBoard(type)) {
      el.ledPower = host.connected;
      const usb = h('button', { class: 'pc-port ' + type, type: 'button', title: 'USB · Arduino connections',
        'aria-label': 'USB connections for ' + id,
        onpointerdown: e => e.stopPropagation(),
        onclick: e => { host.canvas.selectPart(id); host.connectionMenu(e); }
      });
      body.append(usb);
    }
    if (isPot(type)) { el.min = 0; el.max = 1023; }
    if (type === sonar) host.controls[id] ??= 100;
    if (isMomentarySwitch(type)) {
      el.color = p.attrs?.color || 'green';
      el.addEventListener('button-press', () => set(true));
      el.addEventListener('button-release', () => set(false));
    }
    setInput(el, host.controls[id]);
    if (type === 'wokwi-ky-040') {
      for (const [event, delta] of [['rotate-cw', 1], ['rotate-ccw', -1]])
        el.addEventListener(event, () => set([host.controls[id][0] + delta, host.controls[id][1]]));
      for (const event of ['button-press', 'button-release'])
        el.addEventListener(event, () => set([host.controls[id][0], event === 'button-press']));
    }
    if (type === 'wokwi-rotary-dialer') el.addEventListener('dial', e => set([Number(e.detail.digit), host.controls[id][1] + 1]));
    if (type === 'wokwi-ir-remote') el.addEventListener('button-press', e => set([e.detail.irCode, host.controls[id][1] + 1]));
    if (type === stick) {
      const axis = f => Math.max(0, Math.min(1023, Math.round((f + 1) * 512)));
      for (const event of ['input', 'button-press', 'button-release'])
        el.addEventListener(event, () => set([axis(el.xValue), axis(el.yValue), el.pressed]));
    }
    if (isPot(type) || type === photo || toggle(type)) el.addEventListener('input', () => set(Number(el.value)));
    if (dipCount(type)) el.addEventListener('switch-change', () => set([...el.values]));
    if (type === 'p5comp-multimeter') el.addEventListener('mode-change', e => host.editAttrs(p, { mode: e.detail }));
    if (type === keypad) {
      for (const event of ['button-press', 'button-release']) el.addEventListener(event, e => {
        const key = e.detail.row + ',' + e.detail.column, keys = new Set(host.controls[id]);
        if (event === 'button-press') keys.add(key); else keys.delete(key);
        set([...keys]);
      });
    }
  }
  host.parts.append(wrapper);
  return el;
}

export function paintParts(host, d) {
  const { elements, diagram, avr } = host;
  if (avr) { avr.led13 = d.led; avr.dataset.led13 = String(d.led); }
  for (const [id, el] of elements) if (el.localName === 'p5comp-oscilloscope') el.ingest(d.analogFrames || [], id);
  for (const [id, state] of Object.entries(d.parts || {})) {
    const el = elements.get(id);
    if (!el) continue;
    const type = el.localName;
    if (state.oled || state.tft) { paintScreen(el, state); continue; }
    if (['p5comp-multimeter', 'p5comp-signal-probe', 'p5comp-plotter'].includes(type)) {
      el.measurement = { ...state, seconds: d.seconds };
      el.title = state.warning || state.reading || 'Plotter · voltage history';
      continue;
    }
    if (type.startsWith('p5comp-') && el.constructor.elementProperties?.has('measurement')) {
      el.measurement = state;
      continue;
    }
    if (type === 'wokwi-led') {
      el.value = state.lit;
      el.brightness = state.brightness * Number(diagram.parts.find(p => p.id === id)?.attrs?.brightness ?? 1);
    }
    for (const prop of ['angle', 'rpm', 'hasSignal', 'characters', 'values', 'ledRed', 'ledGreen', 'ledBlue',
      'energized', 'active', 'ledPower', 'ledDO', 'ledD0', 'ledSignal', 'outerHandAngle', 'innerHandAngle'])
      if (state[prop] != null) el[prop] = state[prop];
    if (type === 'wokwi-rgb-led') paintRGBGlow(el, state);
    if (type === 'wokwi-stepper-motor' && state.steps != null) { el.value = state.steps.toFixed(1); el.units = 'steps'; }
    if (state.pixels) {
      if (type === 'wokwi-neopixel') Object.assign(el, state.pixels[0] || { r: 0, g: 0, b: 0 });
      else state.pixels.forEach((color, i) => type === 'wokwi-neopixel-matrix'
        ? el.setPixel(Math.floor(i / Number(el.cols)), i % Number(el.cols), color) : el.setPixel(i, color));
    }
    const text = reading(state);
    if (text && el.title !== text) el.title = text;
  }
}

export function reading(state) {
  if (!state) return '';
  if (state.warning || state.reading) return state.warning || state.reading;
  if (state.powered === false) return 'Check supply and ground';
  if (state.energized != null) return state.energized ? 'COM → NO' : 'COM → NC';
  if (state.rpm != null) return Number(state.rpm).toFixed(0) + ' rpm';
  if (state.angle != null) return Number(state.angle).toFixed(1) + '°';
  if (state.digital != null) return 'AO ' + state.analog + ' · DO ' + Number(state.digital);
  if (state.frequency != null) return Number(state.frequency).toFixed(1) + ' Hz';
  if (state.pixels) return state.pixels.length + ' pixels';
  if (state.current != null) return (state.current * 1000).toFixed(2) + ' mA';
  if (state.closed != null) return state.closed ? 'Closed' : 'Open';
  return '';
}

export function inputRow(host, p, standalone = false) {
  const { type, id } = p;
  const read = () => host.controls[id];
  const set = value => host.setControl(id, value);
  const label = h('button', { class: 'pc-link', title: p.label || id, onclick: () => host.canvas.selectPart(id) }, p.label || id);
  const row = h('div', { class: 'pc-input' }, standalone ? null : label);
  const button = (text, attrs = {}) => h('button', { class: 'wb-btn', ...attrs }, text);
  const output = h('output', { 'data-value': id });
  if (type === 'wokwi-mpu6050' || type === 'wokwi-dht22') {
    const climate = type === 'wokwi-dht22';
    const axes = climate ? ['°C', '% RH'] : ['X · g', 'Y · g', 'Z · g', 'X · °/s', 'Y · °/s', 'Z · °/s'];
    const sliders = axes.map((axis, i) => {
      const max = climate ? (i ? 100 : 80) : i < 3 ? 2 : 250;
      const min = climate ? (i ? 0 : -40) : -max;
      const input = h('input', { type: 'range', class: standalone ? 'wb-range' : '', min, max, step: climate ? .1 : i < 3 ? .01 : 1, 'aria-label': id + ' ' + axis,
        oninput: e => { const next = [...read()]; next[i] = Number(e.target.value); set(next); } });
      const value = h('output', {});
      row.append(h('label', { class: 'pc-axis' }, axis, input, value));
      return { input, value };
    });
    row.update = values => sliders.forEach(({ input, value }, i) => { input.value = values[i]; paintRange(input); value.textContent = values[i]; });
    row.update(read());
    return row;
  }
  if (type === 'wokwi-ky-040') {
    for (const delta of [-1, 1]) row.append(button(delta < 0 ? '↶' : '↷', { onclick: () => set([read()[0] + delta, read()[1]]) }));
    row.append(button('Press', { onclick: () => set([read()[0], !read()[1]]) }));
  } else if (type === 'wokwi-hx711') {
    row.append(h('input', { type: 'range', class: standalone ? 'wb-range' : '', min: -8388608, max: 8388607, 'aria-label': id + ' raw', oninput: e => set(Number(e.target.value)) }));
  } else if (type === 'wokwi-rotary-dialer' || type === 'wokwi-ir-remote') {
    const dial = type === 'wokwi-rotary-dialer';
    const number = h('input', { type: 'number', class: 'wb-num', min: 0, max: dial ? 9 : 255, value: read()[0], 'aria-label': dial ? 'Digit' : 'NEC byte' });
    row.append(number, button(dial ? 'Dial' : 'Send', { onclick: () => set([Number(number.value), read()[1] + 1]) }));
  } else if (isMomentarySwitch(type)) {
    const release = () => set(false);
    row.append(button('Hold', { 'aria-label': 'Hold ' + id, onpointerdown: e => { e.target.setPointerCapture(e.pointerId); set(true); },
      onpointerup: release, onlostpointercapture: release, onblur: release,
      onkeydown: e => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); set(true); } }, onkeyup: release }));
  } else if (type === stick) {
    for (const [i, axis] of ['X', 'Y'].entries()) row.append(h('input', { type: 'range', class: standalone ? 'wb-range' : '', min: 0, max: 1023, 'aria-label': id + ' ' + axis,
      oninput: e => { const next = [...read()]; next[i] = Number(e.target.value); set(next); } }));
    row.append(button('Select', { onclick: () => set([read()[0], read()[1], !read()[2]]) }));
  } else if (toggle(type) || type === pir || type === tilt) {
    row.append(button('Toggle', { 'aria-label': 'Toggle ' + id, onclick: () => set(read() ? 0 : type === pir ? 1023 : 1) }));
  } else if (dipCount(type)) {
    const bank = h('div', { class: 'pc-bank' });
    for (let i = 0; i < dipCount(type); i++) bank.append(button(i + 1, { 'data-bit': i, onclick: () => {
      const bits = [...read()]; bits[i] = +!bits[i]; set(bits);
    } }));
    row.append(bank);
  } else if (type !== keypad) {
    const range = h('input', { type: 'range', class: standalone ? 'wb-range' : '', 'aria-label': id + (type === sonar ? ' distance cm' : ' analog value'),
      min: type === ntc ? -40 : type === sonar ? 2 : 0, max: type === ntc ? 125 : type === sonar ? 400 : type.includes('photo') ? 10000 : 1023,
      oninput: e => set(+e.target.value) });
    row.append(range);
    if (type === sonar) row.append(h('input', { type: 'checkbox', title: 'No echo', 'aria-label': id + ' no echo', onchange: e => set(e.target.checked ? -1 : 100) }));
  }
  row.append(output);
  row.update = value => {
    const range = row.querySelector('input[type=range]');
    if (type === stick) {
      row.querySelectorAll('input').forEach((el, i) => { el.value = value[i]; paintRange(el); });
      row.querySelector('.wb-btn').classList.toggle('on', !!value[2]);
    } else if (range) {
      range.disabled = type === sonar && value === -1;
      if (!range.disabled) range.value = value;
      paintRange(range);
      const check = row.querySelector('input[type=checkbox]');
      if (check) check.checked = value === -1;
    }
    for (const bit of row.querySelectorAll('[data-bit]')) bit.classList.toggle('on', !!value?.[bit.dataset.bit]);
    output.textContent = type === ntc ? value + ' °C' : type === sonar && value === -1 ? 'No echo' : Array.isArray(value) ? value.join(' ') : String(value) + (type === sonar ? ' cm' : type.includes('photo') ? ' lx' : '');
  };
  row.update(read());
  return row;
}
