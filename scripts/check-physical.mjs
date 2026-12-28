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
  async function circuitCommand(label) {
    await page.click('.wb-pcomp [aria-label="PComp settings"]');
    await page.evaluate(label => [...document.querySelectorAll('.wb-menu button')].find(el => el.textContent === label).click(), label);
  }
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
    await circuitCommand('Run simulation');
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
  await circuitCommand('Pause simulation');
  await page.waitForFunction(() => window.circuit.session.paused);
  const time = () => page.evaluate(() => window.circuit.latest.seconds);
  await new Promise(resolve => setTimeout(resolve, 120));
  const paused = await time();
  await new Promise(resolve => setTimeout(resolve, 240));
  assert.equal(await time(), paused);
  await circuitCommand('Run simulation');
  await page.waitForFunction(t => window.circuit.latest.seconds > t, {}, paused);
  await circuitCommand('Stop or disconnect');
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
  await page.click('[data-guide="tool:hand"]', { button: 'right' });
  await page.evaluate(() => [...document.querySelectorAll('.wb-menu button')].find(el => el.innerText.includes('Manipulate')).click());
  await page.waitForFunction(() => window.__ams.tool === 'manipulate');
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
  await page.keyboard.press('v');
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
    if (await page.$eval(toggle, b => b.getAttribute("aria-pressed") !== "true")) await page.click(toggle);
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
  const tools = () => page.$$eval('.wb-pcomp button.wb-tool:not(.wb-toolbar-close)', bs => bs.map(b => b.ariaLabel));
  assert.deepEqual(await tools(), ['Add a part', 'Wire', 'PComp settings']);
  await page.click('.wb-pcomp [aria-label="Add a part"]');
  const uno = await page.waitForSelector('.element-option[aria-label*="Uno"]', { visible: true });
  await uno.hover();
  await page.mouse.down();
  await page.mouse.move(620, 375, { steps: 8 });
  const preview = await (await page.waitForSelector('.pc-placement', { timeout: 2000 })).boundingBox();
  assert(Math.abs(preview.x + preview.width / 2 - 620) < 1);
  assert(Math.abs(preview.y + preview.height / 2 - 375) < 1);
  assert.equal(await page.$('.pc-layer .part'), null);
  await page.mouse.up();
  await page.waitForSelector('.pc-layer .part.selected', { timeout: 2000 });
  assert.equal(await page.$('.pc-placement'), null);
  const placed = await (await page.$('.pc-layer .part.selected .part-body')).boundingBox();
  for (const key of ['x', 'y', 'width', 'height']) assert(Math.abs(placed[key] - preview[key]) < 1);
  console.log('Verified drag preview, release to place and immediate selection');
  await page.waitForSelector('.pc-layer .pc-port');
  assert.deepEqual(await tools(), ['Add a part', 'Wire', 'PComp settings']);
  const panel = '.pc-part-properties';
  assert.deepEqual(await page.$$eval(panel + ' summary', nodes => nodes.map(n => n.textContent)),
    ['Element', 'Arduino', 'Transform', 'Terminals', 'Reason', 'Part']);
  for (const angle of [30, 0]) {
    await page.click(panel + ' input[title="Angle °"]');
    await page.keyboard.type(String(angle));
    await page.keyboard.press('Enter');
    assert.equal(await page.$eval('.pc-layer .part.selected .part-body', el => el.style.transform.split(' ')[0]), `rotate(${angle}deg)`);
  }
  await page.click(panel + ' .pc-type');
  await page.waitForSelector('.wb-docs-article a[href="https://docs.wokwi.com/parts/wokwi-arduino-uno"]', { visible: true });
  assert.equal(await page.$eval('.wb-docs-article h2', el => el.textContent), 'Arduino Uno R3');
  await page.evaluate(() => window.__ams.docks.open('properties'));
  console.log('Verified native component properties, type reference and rotation edits');
  // The transparent area of a mixed board belongs to Studio selection.
  const marks = await page.evaluate(() => {
    const { canvas, store } = window.__ams;
    const r = canvas.canvas.getBoundingClientRect();
    const pt = (x, y) => canvas.toWorld(x - r.left, y - r.top);
    return [
      store.addElement({ role: 'line', points: [pt(830, 320), pt(940, 320)] }).id,
      store.addElement({ role: 'plane', closed: true, points: [pt(830, 440), pt(940, 440), pt(940, 550), pt(830, 550)] }).id
    ];
  });
  for (const [i, y] of [320, 495].entries()) {
    await page.mouse.click(885, y);
    assert.deepEqual(await page.evaluate(() => [...window.__ams.canvas.selected]), [marks[i]]);
    assert.equal(await page.evaluate(() => window.__ams.physical.selection), null);
  }
  await page.evaluate(() => window.__ams.canvas.selectBoard('main'));
  await page.click('.pc-layer .part-body');
  assert.deepEqual(await page.evaluate(() => {
    const { canvas, physical } = window.__ams;
    return [canvas.selected.size, canvas.selectedBoard, canvas.boardSet.size, physical.selection?.partId];
  }), [0, null, 0, 'part1']);
  const corners = await page.$$('.pc-layer .selected .part-rotate');
  assert.equal(corners.length, 4);
  for (const corner of corners) {
    await corner.hover();
    assert(await corner.evaluate(el => el.matches(':hover') && getComputedStyle(el).opacity === '0' &&
      getComputedStyle(el).cursor.includes('image/svg+xml')));
  }
  // A wire on a mixed board is above the drawing, but blank clicks go to Studio.
  const wirePoint = await page.evaluate(() => {
    const c = window.__ams.physical.mounted.get('main').canvas;
    const a = c.pins.get('part1:13'), b = c.pins.get('part1:2');
    c.diagram.connections.push(['part1:13', 'part1:2', '#888888', [{ x: a.x, y: a.y - 90 }, { x: b.x, y: a.y - 90 }]]);
    c.render();
    const rect = c.wires.querySelector('.wire-hit').getBoundingClientRect();
    return [rect.x + rect.width / 2, rect.y];
  });
  for (const method of ['Escape', 'blank', 'Escape outside stage']) {
    await page.mouse.click(...wirePoint);
    assert(await page.$('.pc-layer .wire-line.selected'));
    if (method === 'blank') await page.mouse.click(490, 517);
    else {
      if (method === 'Escape outside stage') await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press('Escape');
    }
    assert.deepEqual(await page.evaluate(() => {
      const c = window.__ams.physical.mounted.get('main').canvas;
      return [c.selectedWire, c.selectedBend, c.selectedWires.size, c.diagram.connections.length,
        c.wires.querySelectorAll('.wire-line.selected, .wire-end-hit').length, window.__ams.physical.selection];
    }), [-1, -1, 0, 1, 0, null]);
  }
  await page.evaluate(() => {
    const c = window.__ams.physical.mounted.get('main').canvas;
    c.diagram.connections.pop();
    c.render();
  });
  console.log('Verified wire deselection by blank click and Escape');
  await page.keyboard.press('w');
  await page.waitForSelector('.wb-pcomp [aria-pressed="true"]');
  assert(await page.evaluate(() => !!document.elementFromPoint(885, 390).closest('.pc-stage')));
  await page.click('.wb-pcomp [aria-label="Wire"]', { button: 'right' });
  assert.match(await page.$eval('.wb-menu', el => el.innerText), /Autoroute selected wire/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('h');
  await page.waitForFunction(() => window.__ams.tool === 'hand');
  const panStart = await page.evaluate(() => window.__ams.canvas.cam.x);
  await page.mouse.move(620, 375);
  await page.mouse.down();
  await page.mouse.move(670, 375, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await page.evaluate(() => window.__ams.canvas.cam.x), panStart);
  await page.keyboard.press('v');
  await page.waitForSelector('.pc-layer.pc-editing');
  await page.click('[aria-label="PComp settings"]');
  const settings = await page.$eval('.wb-menu', m => m.innerText);
  assert(settings.includes('Baud rate') && !settings.includes('example') && !settings.includes('templates'));
  await page.keyboard.press('Escape');
  await page.waitForSelector('.wb-menu', { hidden: true, timeout: 1500 });
  const cameraState = () => page.evaluate(() => {
    const host = window.__ams.physical.mounted.get('main');
    const board = host.stage.getBoundingClientRect(), part = host.parts.querySelector('.part-body').getBoundingClientRect();
    return { circuit: { ...host.canvas.camera }, studio: { ...window.__ams.canvas.cam }, page: visualViewport.scale,
      width: board.width, partWidth: part.width, x: (part.left - board.left) / board.width, y: (part.top - board.top) / board.height };
  });
  const input = await page.createCDPSession();
  for (const [sel, fraction] of [['.pc-layer .part-body', .5], ['.pc-layer .pc-stage', .75]]) {
    const rect = await (await page.waitForSelector(sel)).boundingBox();
    const point = { x: rect.x + rect.width * fraction, y: rect.y + rect.height * fraction };
    const target = sel.endsWith('.pc-stage') ? '.wb-canvas' : sel;
    assert(await page.evaluate(({ x, y }, target) => !!document.elementFromPoint(x, y)?.closest(target), point, target));
    for (const [deltaX, deltaY, modifiers] of [[0, -32, 2], [0, 32, 2], [24, 16, 0], [-24, -16, 0]]) {
      const before = await cameraState();
      await input.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...point, deltaX, deltaY, modifiers });
      const factor = modifiers ? Math.exp(-deltaY * .01) : 1;
      await page.waitForFunction(({ studio }, factor, dx, dy) => {
        const c = window.__ams.canvas.cam;
        return factor !== 1 ? Math.abs(c.z - studio.z * factor) < .0001 :
          Math.abs(c.x - studio.x + dx) < .001 && Math.abs(c.y - studio.y + dy) < .001;
      }, { timeout: 3000 }, before, factor, deltaX, deltaY);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const after = await cameraState();
      assert.deepEqual(after.circuit, before.circuit);
      assert.equal(after.page, before.page);
      for (const key of ['width', 'partWidth']) assert(Math.abs(after[key] - before[key] * factor) < .1);
      for (const key of ['x', 'y']) assert(Math.abs(after[key] - before[key]) < .001);
    }
  }
  await input.detach();
  console.log('Verified canvas pinch and two-finger pan over the Uno and blank drawing space');
  await page.click('.wb-toolbar-toggles [aria-label="Physics toolbar"]');
  await page.click('[title="Mechanisms and sensors"]');
  await page.waitForFunction(() => document.querySelector('.wb-menu')?.innerText.includes('Free mechanism'));
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__ams.openCode('score'));
  await page.click('.pc-layer .part-body');
  await page.click('[data-guide="tab:script"]');
  await page.waitForSelector('.pc-code-link [aria-label="Verify"]', { visible: true });
  assert.equal(await page.evaluate(() => {
    const app = window.__ams, layer = app.physical.mounted.get('main');
    app.boardCode.editor.value = '// layer edit\n' + app.boardCode.editor.value;
    layer.flush();
    const doc = app.store.doc;
    return doc.boards.length === 0 && doc.artboard.code === '// original drawing' &&
      doc.artboard.circuit.diagram.parts[0].sketch.startsWith('// layer edit');
  }), true);
  await page.waitForSelector('.pc-code-link [aria-label="Upload"]', { visible: true });
  assert.deepEqual(await page.$$eval('.pc-code-link button', buttons =>
    buttons.slice(-4).map(b => !b.textContent && b.querySelector('svg') && b.title === b.getAttribute('aria-label') && b.title)),
    ['Verify', 'Upload', 'Connect', 'Serial']);
  await circuitCommand('Run simulation');
  await page.waitForFunction(() => Number.isFinite(window.__ams.sources.sampler('pcomp_main', {}).signal('led')) &&
    window.__ams.physical.mounted.get('main').signals.led === 1);
  for (const label of ['New linked HTML board', 'New linked drawing']) {
    await page.evaluate(() => window.__ams.goToBoard('main'));
    await page.click('.pc-layer .part-body');
    await page.click('[data-guide="tab:script"]');
    await page.click('.pc-code-link .wb-btn');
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
  await page.evaluate(() => {
    const app = window.__ams;
    app.setTool('select');
    app.goToBoard('main');
  });
  await page.click('.pc-layer .pc-port');
  await page.waitForFunction(() => document.querySelector('.wb-menu')?.innerText.includes('Connect USB'));
  await page.keyboard.press('Escape');
  assert.deepEqual(await page.$$eval('.pc-properties .wb-row-actions .wb-icon-btn', buttons =>
    buttons.map(b => !b.textContent && b.querySelector('svg') && b.title)), ['Code', 'Connect', 'Serial']);
  await page.click('.pc-properties [aria-label="Edit Arduino sketch"]');
  await page.waitForFunction(() => window.__ams.boardCode.editor.value.startsWith('// layer edit'));
  await page.click('.pc-code-link .wb-btn:last-child');
  await page.waitForSelector('.pc-serial-box .pc-log', { visible: true });
  await page.waitForFunction(() => document.querySelector('.pc-serial-box .pc-log').textContent.length > 0);
  await new Promise(resolve => setTimeout(resolve, 350));
  await page.click('.pc-serial-box [title="Plot"]');
  await page.waitForSelector('.pc-plot', { visible: true });
  await page.click('.pc-serial-box [title="Compiler and upload log"]');
  await page.waitForSelector('.pc-serial-box .pc-log', { visible: true });
  assert.equal(await page.evaluate(() => {
    const app = window.__ams, host = app.physical.mounted.get('main');
    host.monitor.show('Serial');
    return app.store.doc.boards.filter(b => b.kind === 'serial' && b.of === 'main').length === 1 &&
      host.monitor.buffers.Plot.length > 0 && !document.querySelector('.pc-top,.pc-bottom');
  }), true);
  console.log('Verified USB shortcut, component Properties, native Code and standalone Serial / Plot / Build');
  await page.evaluate(() => {
    const app = window.__ams;
    const board = app.store.addBoard({ title: 'Test p5' });
    app.store.updateBoard(board.id, { kind: 'p5', code: 'function setup() { noCanvas(); }' });
    app.goToBoard(board.id);
    app.openCode('board', board.id);
  });
  const select = '.pc-code-link [aria-label="Linked Arduino"]';
  await page.waitForSelector(select, { visible: true });
  await page.select(select, 'main');
  assert.equal(await page.evaluate(() => {
    const app = window.__ams;
    const b = app.physical.board(app.activeBoard);
    return b.arduinoId === 'main' && b.arduinoPart === app.physical.controller('main').id;
  }), true);
  await page.select(select, '');
  assert.equal(await page.evaluate(() => {
    const app = window.__ams;
    const b = app.physical.board(app.activeBoard);
    return !b.arduinoId && !b.arduinoPart;
  }), true);
  console.log('Verified explicit p5 controller link and unlink');
  assert.deepEqual(errors, []);
  assert.equal(await page.$('vite-error-overlay'), null);
} finally {
  await browser.close();
}
