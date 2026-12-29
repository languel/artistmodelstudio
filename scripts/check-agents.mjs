// Against a fresh, dedicated Vite dev server. No provider or device permissions required.
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import puppeteer from 'puppeteer-core';

const url = process.argv[2] || 'http://127.0.0.1:3017/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync) });
const mcp = spawn(process.execPath, ['src/mcp/mcpServer.js'], { env: { ...process.env, AMS_STUDIO_URL: new URL(url).origin } });
const lines = createInterface({ input: mcp.stdout })[Symbol.asyncIterator]();
let id = 0;
async function rpc(method, params) {
  mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
  const response = JSON.parse((await lines.next()).value);
  assert.equal(response.id, id);
  assert.ok(!response.error, response.error?.message);
  return response.result;
}
async function call(name, args = {}) {
  const out = await rpc('tools/call', { name, arguments: args });
  assert.ok(!out.isError, out.content[0].text);
  return JSON.parse(out.content[0].text);
}
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('ams_assistant_engine', 'agent'));
  await page.goto(url);
  await page.waitForFunction(() => window.ams?.act);
  assert.equal(await page.evaluate(async () => (await ams.state()).enabled), false);
  await page.goto(new URL('?agent=1', url).href);
  await page.waitForFunction(() => window.ams?.act);
  await page.waitForFunction(async () => (await (await fetch('/__ams/tabs')).json()).at(-1)?.url.includes('agent=1'));
  await rpc('initialize', {});
  const tools = (await rpc('tools/list', {})).tools;
  assert.ok(tools.some(t => t.name === 'ams_controls'));
  const toggle = (await call('ams_controls', { query: 'Physics toolbar' })).controls[0];
  assert.equal((await call('ams_act', { action: 'click', id: toggle.id })).toolbars.physics, true);
  await call('ams_physics', { action: 'enable', clock: 'free' });
  await call('ams_physics', { action: 'place', joint: 'rope' });
  const result = await call('ams_act', { action: 'gesture', points: [[200,200],[350,350],[500,500]] });
  assert.ok(result.marks > 2);
  await page.waitForFunction(async () => (await ams.callTool('ams_physics', {})).ready);
  await call('ams_physics', { action: 'step', frames: 10 });
  await page.waitForFunction(async () => (await ams.callTool('ams_physics', {})).frame === 10);
  const mark = await call('ams_add', { shape: 'circle', box: [10,10,60,60] });
  assert.equal((await call('ams_body', { ids: [mark.id], type: 'dynamic', collisionMask: 5 }))[0].body.collisionMask, 5);
  await page.evaluate(() => {
    ams.app.docks.open('assistant');
    window.task = ams.app.assistantAsk('Show the modular toolbar');
  });
  const turn = await call('ams_pending');
  assert.equal(turn.kind, 'chat');
  const text = JSON.stringify({ actions: [{ tool: 'ams_toolbar', args: { id: 'modular', shown: true } }], say: 'Shown', done: true });
  assert.equal((await call('ams_answer', { id: 'wrong', text })).delivered, false);
  assert.equal((await call('ams_answer', { id: turn.id, text })).delivered, true);
  assert.equal((await call('ams_answer', { id: turn.id, text })).delivered, false);
  assert.equal((await page.evaluate(() => window.task)).say, 'Shown');
  assert.equal((await call('ams_toolbar')).modular, true);
  const { board } = await call('ams_circuit', { action: 'create', controller: 'uno' });
  const source = 'void setup() {}\nvoid loop() {}';
  assert.equal((await call('ams_circuit', { action: 'sketch', board, source })).source, source);
  assert.deepEqual(errors, []);
  console.log('Chrome and stdio MCP passed with', tools.length, 'advertised tools');
} finally {
  mcp.kill();
  await browser.close();
}
