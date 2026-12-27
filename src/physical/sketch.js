import { installSerialProxy } from './shared/p5/serialProxy.js';
import { basePath } from './shared/basePath.js';

// Serialized into Studio's existing opaque p5 frame. Only byte traffic crosses the
// boundary. The host owns the port, monitor, bootloader and simulation worker.
function install(token, proxyFactory, initial) {
  const post = bytes => parent.postMessage({ amsFrame: token, type: 'serial-write', bytes: Array.from(bytes) }, '*');
  const proxy = proxyFactory(post);
  // A sketch may call selectPort in setup before the user presses Run.
  // Wait for its linked Studio board and never prompt for hardware from the sketch.
  const serial = navigator.serial;
  const request = serial.requestPort;
  serial.requestPort = async () => {
    if (!window.serialConnected) await new Promise(resolve => serial.addEventListener('connect', resolve, { once: true }));
    return request();
  };
  const signals = Object.create(null);
  const listeners = new Set();
  let sensors = [];
  window.p5compHostSerial = true;
  window.serialConnected = initial.connected;
  window.signals = signals;
  window.pins = Object.create(null);
  window.pin = name => window.pins[name];
  window.sendLine = text => post(new TextEncoder().encode(String(text) + '\n'));
  window.send = (name, value) => window.sendLine(name + ':' + Number(value));
  proxy.setConnected(initial.connected, initial.mode);
  addEventListener('message', e => {
    if (e.source !== parent || e.data?.amsFrame !== token) return;
    const { type, data } = e.data;
    if (type === 'serial-state') {
      const changed = data.connected !== window.serialConnected;
      window.serialConnected = data.connected;
      proxy.setConnected(data.connected, data.mode);
      if (changed && !data.connected) {
        sensors = [];
        for (const key of Object.keys(signals)) delete signals[key];
        Promise.resolve(window.arduinoComms?.disconnect?.()).catch(() => {});
      }
    }
    if (type === 'serial-data') {
      proxy.receive(data.bytes);
      for (const { line, values } of data.lines) {
        Object.assign(signals, values);
        const fields = line.split(/[,\s]+/);
        for (const [i, name] of (initial.names || []).entries()) {
          if (Number.isFinite(Number(fields[i]))) signals[name] = Number(fields[i]);
        }
        for (const fn of listeners) fn(line);
      }
    }
    if (type === 'circuit-sensors') {
      sensors = data.readings;
      dispatchEvent(new CustomEvent('p5comp:physics-sensors', { detail: data }));
    }
  });
  parent.postMessage({ amsFrame: token, type: 'serial-ready' }, '*');
  return Object.freeze({
    get connected() { return window.serialConnected; }, get mode() { return proxy.mode; },
    get sensors() { return sensors; }, signals, writeLine: window.sendLine,
    write: value => post(typeof value === 'string' ? new TextEncoder().encode(value) : value),
    onLine(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  });
}

export function serialSetup(token, initial) {
  return '(' + install.toString() + ')(' + JSON.stringify(token) + ',(' + installSerialProxy.toString() + '),' + JSON.stringify(initial) + ')';
}
export function physicalP5(workbench, source) {
  if (Number(workbench?.settings?.p5Major) === 1) {
    const url = new URL(basePath('libraries/p5-v1.min.js'), location.href);
    return '<script src="' + url.href + '"></script>';
  }
  return '<script>' + source.replace(/<\/script/gi, '<\\/script') + '</script>';
}
export function receiveNames(source) {
  return [...source.matchAll(/^\s*\/\/\s*@receive\s+([\w, ]+)/gm)].flatMap(m => m[1].trim().split(/[,\s]+/)).filter(Boolean);
}
export function helperFiles(workbench) {
  return Object.entries(workbench.files || {}).filter(([name]) => /\.js$/i.test(name) &&
    name !== (workbench.p5Name || 'sketch.js') && !/^p5(\.webserial)?(\.min)?\.js$/i.test(name));
}
export function sketchLibraries(workbench = {}) {
  const src = new URL(basePath('libraries/p5.webserial.js'), location.href);
  const styles = Object.entries(workbench.files || {}).filter(([name]) => /\.css$/i.test(name))
    .map(([, s]) => '<style>' + s.replace(/<\/style/gi, '<\\/style') + '</style>').join('');
  return styles + '<script src="' + src.href + '"></script>' +
    helperFiles(workbench).map(([, s]) => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>').join('');
}
