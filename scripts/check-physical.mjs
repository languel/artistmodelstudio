// Browser smoke test against a local Studio dev server. A fresh, disposable
// profile runs imported firmware. No physical device permissions are requested.
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import examples from '../src/physical/examples.json' with { type: 'json' };

const chrome = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync);
if (!chrome) throw Error('Set CHROME to the path of Chrome or Chromium.');
const url = process.argv.find(arg => /^https?:/.test(arg)) || 'http://127.0.0.1:3186/';
const all = process.argv.includes('--all');
const browser = await puppeteer.launch({ headless: true, executablePath: chrome, defaultViewport: { width: 1550, height: 980 } });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ams?.physical);
  assert.equal(await page.title(), 'Artist Model Studio');
  async function open(name) {
    await page.evaluate(async name => {
      const app = window.__ams;
      if (window.circuit) {
        await window.circuit.stop();
        app.store.change('Clear test scene', doc => { doc.boards = []; });
        app.frames.update();
      }
      const result = await app.physical.example(name);
      if (!result) throw Error('Failed to import ' + name);
      window.project = result;
    }, name);
    await page.waitForFunction(() => window.__ams.physical.mounted.has(window.project.arduino.id));
    await page.evaluate(() => { window.circuit = window.__ams.physical.mounted.get(window.project.arduino.id); });
    await page.click('.pc-top button:first-child');
    await page.waitForFunction(() => window.circuit.latest?.seconds > .3 || window.circuit.message.classList.contains('error'));
    const result = await page.evaluate(() => {
      const c = window.circuit;
      return { running: c.running, message: c.message.textContent, seconds: c.latest?.seconds, bodies: c.latest?.physics?.poses?.size };
    });
    assert(result.running && result.seconds > .3, name + ': ' + result.message);
    console.log(name, result.message, result.bodies ? '(' + result.bodies + ' moving bodies)' : '');
  }
  await open('examples/one-led.json');
  await page.waitForFunction(() => window.circuit.monitor.buffers.Serial.length >= 3);
  const p5 = page.frames().find(f => f.parentFrame());
  assert(p5);
  await p5.waitForFunction(() => window.ams?.serial.connected && Number.isFinite(window.ams.serial.signals.led));
  await page.click('.pc-top button:nth-child(2)');
  await page.waitForFunction(() => window.circuit.session.paused);
  const time = () => page.evaluate(() => window.circuit.latest.seconds);
  await new Promise(resolve => setTimeout(resolve, 120));
  const paused = await time();
  await new Promise(resolve => setTimeout(resolve, 240));
  assert.equal(await time(), paused);
  await page.click('.pc-top button:first-child');
  await page.waitForFunction(t => window.circuit.latest.seconds > t, {}, paused);
  await page.click('.pc-top button:nth-child(3)');
  const result = await page.evaluate(async () => {
    const app = window.__ams;
    const editor = [...app.frames.frames.values()].find(f => f.of === window.circuit.id).editor;
    const source = editor.value;
    const { formatSource } = await import('/src/workbench/codeTools.js');
    const pretty = await formatSource('void setup(){int x=1;}', 'arduino');
    const view = editor.view;
    view.dispatch({ changes: { from: 0, insert: '// native edit\n' } });
    window.circuit.flush();
    const saved = app.physical.board(window.circuit.id);
    return { edited: saved.code === '// native edit\n' + source, pretty };
  });
  assert(result.edited);
  assert(result.pretty.text?.includes('int x = 1;'), JSON.stringify(result.pretty));
  await open('examples/ball-to-servo.json');
  const initial = await page.evaluate(() => window.circuit.latest.physics.sensors.controlUpdates.pot);
  const ball = await page.waitForSelector('[data-body="target"]');
  const box = await ball.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - box.width * 1.3, y, { steps: 12 });
  await page.waitForFunction(n => window.circuit.latest.physics.sensors.controlUpdates.pot > n + 70, {}, initial);
  await page.waitForFunction(() => window.circuit.latest.parts.servo.angle > 90);
  await page.mouse.up();
  console.log('Verified sensor → ADC → servo on drag');
  await open('examples/i2c-clock.json');
  await page.evaluate(() => {
    window.__ams.goToBoard(window.circuit.id);
    window.circuit.setControl('imu', [-.75, 0, 1, 0, 0, 0]);
  });
  await page.waitForFunction(() => String.fromCharCode(...window.circuit.latest.parts.lcd.characters).includes('-750 mg'));
  const iframe = await page.waitForSelector('iframe[title*="Clock and motion"]');
  const linked = await iframe.contentFrame();
  assert(linked);
  await linked.waitForFunction(() => window.ams?.serial.signals.mg === -750 && window.ams.serial.signals.seconds >= 1, { polling: 100, timeout: 6000 });
  console.log('Verified Wire → LCD and offscreen p5 serial');
  const rest = all ? examples.map(x => x.project) : ['examples/gear-motor-spur-gears.json', 'examples/mega-gpio.json', 'examples/lc-resonance.json'];
  for (const file of new Set(rest)) {
    if (['examples/one-led.json', 'examples/ball-to-servo.json', 'examples/i2c-clock.json'].includes(file)) continue;
    await open(file);
  }
  // Test the independent PComp layer after the template suite in the same profile.
  await page.evaluate(async () => {
    await window.circuit.stop();
    const app = window.__ams;
    app.store.change('Clear template', doc => { doc.boards = []; doc.artboard.code = '// original drawing'; });
    app.goToBoard('main');
    app.frames.update();
  });
  for (const name of ['Physics', 'PComp', 'Modular']) {
    const toggle = '.wb-toolbar-toggles [aria-label="' + name + ' toolbar"]';
    await page.click(toggle);
    assert.equal(await page.$eval(toggle, b => b.getAttribute('aria-pressed')), 'true');
  }
  const positions = () => page.$$eval('.wb-toolbar-stack > .wb-phys', bars =>
    bars.map(b => ({ x: b.offsetLeft, y: b.offsetTop, bottom: b.offsetTop + b.offsetHeight })));
  const stacked = await positions();
  assert(stacked[0].bottom <= stacked[1].y && stacked[1].bottom <= stacked[2].y);
  for (const key of ['modular', 'physics']) {
    const grip = await page.waitForSelector('[data-guide="' + key + '"] > .wb-grip');
    const rect = await grip.boundingBox();
    await page.mouse.move(rect.x + 3, rect.y + 5);
    await page.mouse.down();
    await page.mouse.move(rect.x + 28, rect.y + 125, { steps: 5 });
    await page.mouse.up();
    await page.click('[data-guide="' + key + '"] .wb-toolbar-close');
    assert.equal(await page.$eval('[data-guide="tool:' + key + '"]', b => b.getAttribute('aria-pressed')), 'false');
  }
  const places = await page.evaluate(() => JSON.parse(localStorage.ams_island_places));
  assert(places.modular.y > stacked[2].y && places.physics.y > stacked[0].y);
  console.log('Verified toolbar toggles, stacking and independent drag positions');
  await page.click('.wb-pcomp [aria-label="Add Uno to this drawing"]');
  await page.waitForSelector('.pc-layer.pc-editing');
  await page.click('[aria-label="PComp settings"]');
  const settings = await page.$eval('.wb-menu', m => m.innerText);
  assert(settings.includes('Baud rate') && !settings.includes('example') && !settings.includes('templates'));
  await page.keyboard.press('Escape');
  await page.waitForSelector('.wb-menu', { hidden: true, timeout: 1500 });
  const zoomState = () => page.evaluate(() => ({
    circuit: window.__ams.physical.mounted.get('main').canvas.camera.zoom,
    studio: { ...window.__ams.canvas.cam }, page: visualViewport.scale, ratio: devicePixelRatio
  }));
  const before = await zoomState();
  const stage = await (await page.waitForSelector('.pc-layer .pc-stage')).boundingBox();
  const input = await page.createCDPSession();
  for (const deltaY of [-32, 32]) {
    await input.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel', x: stage.x + stage.width * .33, y: stage.y + stage.height * .45,
      deltaX: 0, deltaY, modifiers: 2
    });
    const expected = before.circuit * (deltaY < 0 ? Math.exp(.32) : 1);
    await page.waitForFunction(z => Math.abs(window.__ams.physical.mounted.get('main').canvas.camera.zoom - z) < .0001, {}, expected);
    assert.deepEqual({ ...await zoomState(), circuit: before.circuit }, before);
  }
  await input.detach();
  console.log('Verified pinch zoom stays inside the circuit');
  await page.click('.wb-pcomp [aria-label="Edit Arduino sketch"]');
  assert.equal(await page.evaluate(() => {
    const app = window.__ams, layer = app.physical.mounted.get('main');
    layer.editor.value = '// layer edit\n' + layer.editor.value;
    layer.flush();
    const doc = app.store.doc;
    return doc.boards.length === 0 && doc.artboard.code === '// original drawing' &&
      doc.artboard.circuit.sketch.startsWith('// layer edit');
  }), true);
  await page.click('.pc-sketch [aria-label="Close sketch"]');
  await page.click('.wb-pcomp [aria-label="Run simulation"]');
  await page.waitForFunction(() => Number.isFinite(window.__ams.sources.sampler('pcomp_main', {}).signal('led')) &&
    window.__ams.physical.mounted.get('main').signals.led === 1);
  for (const label of ['New linked HTML board', 'New linked drawing']) {
    await page.click('.wb-pcomp [aria-label="Connect to boards and sources"]');
    await page.evaluate(label => Array.from(document.querySelectorAll('.wb-menu button')).find(el => el.textContent === label).click(), label);
  }
  await page.waitForFunction(() => {
    const doc = window.__ams.store.doc;
    return doc.elements.some(e => e.board === doc.boards[1].id);
  });
  const html = await page.waitForSelector('iframe[title*="Serial · HTML"]');
  await (await html.contentFrame()).waitForFunction(() => /^led [01]/.test(document.body.innerText));
  await page.click('.wb-pcomp [aria-label="Close PComp toolbar"]');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.pc-layer .pc-stage')).pointerEvents), 'none');
  console.log('Verified PComp layer, separate code, Studio drawing and HTML serial');
  assert.deepEqual(errors, []);
  assert.equal(await page.$('vite-error-overlay'), null);
} finally {
  await browser.close();
}
