// Against a fresh, dedicated Vite dev server. No provider or device permissions required.
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import puppeteer from 'puppeteer-core';

const url = process.argv[2] || 'http://127.0.0.1:3017/';
const browser = await puppeteer.launch({ args: process.env.AMS_WEBMCP ? ['--enable-experimental-web-platform-features'] : [], executablePath: process.env.CHROME || [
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
  assert.match(await page.evaluate(()=>ams.callTool('ams_task',{action:'start',goal:'Test'}).then(()=>'',e=>e.message)),/Enable Agent controls/);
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
  // A focus task can span several external turns. Stale answers, including answers to a paused request, must not edit the drawing.
  assert.ok(tools.some(t=>t.name==='ams_task') && tools.some(t=>t.name==='ams_learn'));
  const web=await page.evaluate(async()=>{
    const c=document.modelContext || navigator.modelContext;
    const registration={hasContext:!!c,registered:ams.webTools};
    if(!c)return registration;
    const list=await c.getTools?.();
    const test=navigator.modelContextTesting;
    if(!c.executeTool && !test?.executeTool)return registration;
    const run=async(name,args)=>{
      const tool=list?.find(t=>t.name===name);
      const raw=c.executeTool ? await c.executeTool(tool,args) : await test.executeTool(name,JSON.stringify(args));
      const reply=typeof raw==='string' ? JSON.parse(raw) : raw;
      if(reply.isError) throw Error(reply.content[0].text);
      return JSON.parse(reply.content[0].text);
    };
    const state=await run('ams_learn',{action:'state'});
    const task=await run('ams_task',{action:'status'});
    await run('ams_command',{id:'tool.line'});
    const tool=(await run('ams_wb_state',{})).tool;
    return {...registration,state,task,tool};
  });
  if(web.hasContext) assert.ok(web.registered.includes('ams_task') && web.registered.includes('ams_learn'));
  if (process.env.AMS_WEBMCP) {
    assert.equal(web.state?.status,'idle');
    assert.equal(web.task?.status,'idle');
    assert.equal(web.tool,'line');
    console.log('Executed lesson, task, command and readback through browser WebMCP.');
  }
  console.log('WebMCP registered',web.registered?.length || 0,'tools in',await browser.version());
  await call('ams_scene',{action:'new',title:'Task rehearsal'});
  const waitTurn=async()=>{
    await page.waitForFunction(()=>ams.app.artists.get('agent').asking);
    const turn=await call('ams_pending');
    assert.equal(turn.kind,'task');
    return turn;
  };
  const reply=(id,actions,done=true)=>call('ams_answer',{id,text:JSON.stringify({actions,done})});
  const draw={tool:'ams_add',args:{shape:'circle',box:[300,200,400,300],fill:'#114499'}};
  const select={tool:'ams_select',args:{id:'circle'}};
  await call('ams_task',{action:'start',show:false,steps:[
    {goal:'Draw one blue circle next to the point.',checks:{marks:2,hasMarks:[{fill:'#114499'}]}},
    {goal:'Select the circle.',checks:{selected:1}}
  ]});
  const stale=await waitTurn();
  await call('ams_add',{role:'point',points:[[120,440]]});
  assert.ok((await reply(stale.id,[draw])).delivered);
  const next=await waitTurn();
  assert.notEqual(next.id,stale.id);
  assert.equal((await call('ams_wb_state')).elements,1);
  assert.match(JSON.parse(next.user).feedback,/document changed/);
  assert.ok((await reply(next.id,[draw])).delivered);
  const interrupted=await waitTurn();
  assert.equal((await call('ams_wb_state')).elements,2);
  await call('ams_task',{action:'pause'});
  assert.equal((await reply(interrupted.id,[select])).delivered,false);
  await page.waitForFunction(()=>!ams.app.tasks.controller);
  await page.evaluate(async()=>{await ams.app.scenes.persist();ams.app.saveDoc();});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.ams?.app?.tasks);
  await page.evaluate(()=>ams.app.walkthroughs.ready.then(()=>true));
  const checkpoint=await call('ams_task',{action:'status'});
  assert.equal(checkpoint.status,'paused');
  assert.equal(checkpoint.index,1);
  assert.equal(checkpoint.items[0].status,'verified');
  await call('ams_task',{action:'resume',guidance:'Select by shape name.'});
  const resumed=await waitTurn();
  assert.match(resumed.user,/Select by shape name/);
  assert.ok((await reply(resumed.id,[select])).delivered);
  await page.waitForFunction(()=>!ams.app.tasks.controller);
  const job=await call('ams_task',{action:'status'});
  assert.equal(job.status,'finished',job.error);
  assert.equal(job.items[1].status,'verified');
  assert.equal((await call('ams_wb_state')).elements,2);
  const list=await call('ams_learn',{action:'list'});
  assert.ok(list.some(x=>x.id==='teach-tour'));
  const l=await call('ams_learn',{action:'start',mode:'guide',pace:0,id:'flight'});
  assert.equal(l.step,2);
  const example=await call('ams_learn',{action:'do',attempt:l.attempt});
  assert.equal(example.result.via,'assisted');
  await call('ams_learn',{action:'stop'});
  await call('ams_learn',{action:'restore'});
  assert.equal((await call('ams_wb_state')).elements,2);
  console.log('MCP task handoff, late-answer guard, pause across reload, resume, lesson and restore passed.');
  const { board } = await call('ams_circuit', { action: 'create', controller: 'uno' });
  const source = 'void setup() {}\nvoid loop() {}';
  assert.equal((await call('ams_circuit', { action: 'sketch', board, source })).source, source);
  assert.deepEqual(errors, []);
  console.log('Chrome and stdio MCP passed with', tools.length, 'advertised tools');
} finally {
  mcp.kill();
  await browser.close();
}
