import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync) });
try {
  const p = await browser.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(process.argv[2] || 'http://127.0.0.1:3032/');
  await p.waitForFunction(() => window.ams?.app?.scenes);
  const before = await p.evaluate(() => {
    ams.app.docks.open('assistant');
    return ams.app.scenes.all.length;
  });
  const input = '.wb-compose-input';
  await p.waitForSelector(input, { visible: true });
  await p.type(input, 'start a new scene and set pen stroke to red pls');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.wb-chat .bot') || document.querySelector('.wb-chat .error'), { timeout: 5000 });
  const state = await p.evaluate(() => ({
    count: ams.app.scenes.all.length, title: ams.app.store.doc.title, brush: ams.app.brush.id,
    tool: ams.app.tool, stroke: ams.app.paint.stroke, chat: document.querySelector('.wb-chat').innerText
  }));
  console.log(state);
  assert.equal(state.count, before + 1);
  assert.ok(state.chat.includes(state.title));
  assert.equal(state.brush, 'pen');
  assert.equal(state.tool, 'brush');
  assert.equal(state.stroke, '#c8322d');
  const { x, y } = await p.evaluate(() => {
    const rect = ams.app.canvas.canvas.getBoundingClientRect();
    const [x, y] = ams.app.canvas.toScreen(500, 500);
    return { x: rect.left + x, y: rect.top + y };
  });
  await p.mouse.move(x - 80, y - 30);
  await p.mouse.down();
  await p.mouse.move(x + 80, y + 30, { steps: 20 });
  await p.mouse.up();
  const mark = await p.evaluate(() => {
    const e = ams.app.store.doc.elements.at(-1);
    return { brush: e?.realize.brush, color: e?.color };
  });
  console.log(mark);
  assert.deepEqual(mark, { brush: 'pen', color: state.stroke });
  const where = await p.evaluate(() => ams.app.assistantAsk('where'));
  assert.ok(where.say.includes(state.title));
  assert.equal(await p.evaluate(() => ams.app.docks.state.active.left), 'scenes');

  if (process.env.AMS_ASSISTANT_SCREENSHOT) await p.screenshot({ path: process.env.AMS_ASSISTANT_SCREENSHOT });
  const failure = await p.evaluate(async () => {
    const app = ams.app;
    const engine = app.artists.get('ollama');
    let calls = 0;
    engine.complete = async () => JSON.stringify({ say: 'Imaginary success', done: true, actions: [
      { tool: 'ams_scene', args: { action: 'new' } },
      { tool: 'ams_active_brush', args: { action: 'set', id: 'unknown' + (++calls) } }
    ] });
    const result = await app.assistantAsk('Prepare a workspace for drawing');
    return { result, count: app.scenes.all.length, chat: document.querySelector('.wb-chat').innerText, calls };
  });
  console.log(failure);
  assert.equal(failure.count, before + 2);
  assert.equal(failure.calls, 2);
  assert.match(failure.result.error, /Unknown brush/);
  assert.doesNotMatch(failure.chat, /Imaginary success/);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
