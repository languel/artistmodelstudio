// Only written into the downloaded p5 folder. A standalone page has no Studio
// host, so a deliberate click is required to open a real device.
import connectionSource from './shared/serial/SerialConnection.js?raw';
import signalSource from './shared/serial/signals.js?raw';
import { receiveNames, helperFiles } from './sketch.js';

function connectUI(Port, parse, baudRate, names) {
  const port = new Port();
  const signals = Object.create(null);
  const button = document.createElement('button');
  button.textContent = 'Connect USB';
  const message = document.createElement('span');
  document.body.prepend(button, message);
  const report = error => { message.textContent = error.message; };
  button.onclick = async () => {
    message.textContent = '';
    button.disabled = true;
    try {
      if (port.connected) await port.disconnect();
      else await port.connect({ baudRate });
    } catch (error) { report(error); }
    finally { button.disabled = false; }
  };
  port.addEventListener('connect', () => { button.textContent = 'Disconnect USB'; });
  port.addEventListener('disconnect', () => {
    button.textContent = 'Connect USB';
    for (const key of Object.keys(signals)) delete signals[key];
  });
  port.addEventListener('ended', () => port.disconnect().catch(report));
  port.addEventListener('error', e => report(e.detail));
  port.addEventListener('line', e => {
    Object.assign(signals, parse(e.detail));
    const fields = e.detail.split(/[,\s]+/);
    names.forEach((name, i) => {
      if (Number.isFinite(Number(fields[i]))) signals[name] = Number(fields[i]);
    });
  });
  let writes = Promise.resolve();
  function write(value) {
    if (port.connected) writes = writes.then(() => port.write(value)).catch(report);
    return writes;
  }
  window.ams = { ...window.ams, serial: {
    get connected() { return port.connected; },
    mode: 'usb', signals, sensors: [], write,
    writeLine: text => write(String(text) + '\n'),
    onLine(fn) {
      const listener = e => fn(e.detail);
      port.addEventListener('line', listener);
      return () => port.removeEventListener('line', listener);
    }
  } };
}

export function standaloneFiles(project, baud) {
  const w = project.workbench || {};
  const main = w.p5Name || 'sketch.js';
  const code = project.p5?.[project.api] || '';
  const files = {};
  const bridge = /\bams\s*\.\s*serial\b/.test(code) || helperFiles(w).some(([, text]) => /\bams\.serial\b/.test(text));
  if (bridge) {
    const source = [connectionSource, signalSource].join('\n').replace(/^export /gm, '');
    files['studio-serial.js'] = '(() => {\n' + source + '\n(' + connectUI.toString() +
      ')(SerialConnection, parseSignals, ' + (Number(baud) || 9600) + ', ' + JSON.stringify(receiveNames(code)) + ');\n})();';
  }
  const script = name => '<script src="' + name.split('/').map(encodeURIComponent).join('/') + '"></script>';
  const css = Object.keys(w.files || {}).filter(name => /\.css$/i.test(name));
  if (!w.files?.['index.html']) {
    files['index.html'] = ['<!doctype html><meta charset="utf-8"><title>p5 sketch</title>',
      ...css.map(name => '<link rel="stylesheet" href="' + encodeURI(name) + '">'),
      '<body>', script('p5.js'), script('p5.webserial.js'), bridge ? script('studio-serial.js') : '',
      ...helperFiles(w).map(([name]) => script(name)), script(main)].join('\n');
  } else if (bridge && !w.files['index.html'].includes('studio-serial.js')) {
    // Keep the original HTML in p5comp.json. Only adapt the executable copy.
    const html = w.files['index.html'];
    const at = html.search(/<body\b[^>]*>/i);
    const start = at < 0 ? 0 : html.indexOf('>', at) + 1;
    files['index.html'] = html.slice(0, start) + script('studio-serial.js') + html.slice(start);
  }
  return files;
}
