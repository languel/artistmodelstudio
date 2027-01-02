// Run against dev or a production preview, e.g.
// node scripts/check-dda647.mjs http://127.0.0.1:5256/ --compile
// Each temporary profile uses the AVR worker. No hardware or permission prompts.
import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import { semester647 } from '../src/workbench/learn/dda647.js';

const base = process.argv.find(s=>s.startsWith('http')) || 'http://127.0.0.1:5256/';
const out = process.env.AMS_LEARN_OUT;
if (out) mkdirSync(out,{recursive:true});
const browser = await puppeteer.launch({
  executablePath:process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),
  args:['--mute-audio'], defaultViewport:{width:1366,height:820}
});
const errors = [];
const page = await browser.newPage();
page.setDefaultTimeout(10000);
page.on('pageerror',e=>errors.push(e.message));
const ev = (fn,...args) => page.evaluate(fn,...args);
const act = (action,arg={}) => ev(a=>window.ams.app.walkthroughs.action(a),{action,...arg});
const selector = name => '[data-guide="learn:'+name+'"]';
const click = async name => {
  await page.waitForSelector(selector(name),{visible:true});
  await page.click(selector(name));
};
const shot = name => out && page.screenshot({path:out+'/'+name+'.png'});
const start = async (id,mode) => {
  const result = await act('start',{id,mode,pace:0,manual:true});
  assert.equal(result.error,'',id+' '+result.error);
  assert.equal(result.step,1);
  assert.equal(await ev(()=>window.sim().mode),'simulation');
};
const close = async () => {
  await act('stop');
  await act('restore');
};
const video = async () => {
  const frame = await page.evaluateHandle(()=>{
    const a=window.ams.app;
    return a.frames.frames.get(a.walkthroughs.run.state.p5)?.iframe;
  });
  const linked = await frame.contentFrame();
  await linked.waitForFunction(()=>window.ams?.serial.connected && window.frameCount>2 &&
    document.querySelector('canvas')?.width>=480 && Object.keys(ams.serial.signals).length>1);
  return linked;
};

async function recompile(n) {
  await click('sim-editor');
  await ev(n=>{
    const a=window.ams.app;
    const editor=a.frames.frames.get(a.walkthroughs.run.state.editor).editor;
    const changes=[{from:0,insert:'// Edited in Studio '+n+'\n'}];
    if (n==='04') {
      const at=editor.value.indexOf('30;');
      changes.push({from:at,to:at+2,insert:'140'});
    }
    editor.view.dispatch({changes});
  },n);
  await click('sim-run');
  await page.waitForFunction(()=> {
    const h=window.sim();
    return h.message.classList.contains('error') ||
      h.board().circuit.artifact?.compiler==='browser' && h.latest?.seconds>.22 && h.signalFrame>0;
  },{timeout:60000});
  const data = await ev(()=>{
    const h=window.sim(), artifact=h.board().circuit.artifact;
    return {backend:artifact.compiler,source:artifact.source.slice(0,22),message:h.message.textContent};
  });
  assert.equal(data.backend,'browser',data.message);
  assert.ok(data.source.startsWith('// Edited in Studio '+n));
  const frame = await video();
  if (n==='04') {
    await frame.waitForFunction(()=>ams.serial.signals.cm===125 && ams.serial.signals.zone===1);
    assert.equal(await ev(()=>window.sim().latest.parts.ledR.lit),true);
  }
  console.log(n,'Browser AVR GCC → simulation → p5');
}

async function move(part, amount) {
  const slider = await page.waitForSelector('[data-sim-input="'+part+'"] input[type="range"]',{visible:true});
  const b = await slider.boundingBox();
  await page.mouse.click(b.x+Math.min(b.width-1,Math.max(1,b.width*amount)),b.y+b.height/2);
}

// Exercise the same controls a student uses, including the p5 iframe and a
// physical drag. Never write to the serial state or substitute a test worker.
async function interact(n, frame) {
  switch (n) {
    case '03': case '15': await move('ldr',0); break;
    case '04': await move('sonar',.05); break;
    case '06': await page.click('[data-sim-input="tilt"] button'); break;
    case '07': {
      await move('pot',.82);
      await frame.waitForFunction(()=>ams.serial.signals.pen>750);
      const b = await (await frame.frameElement()).boundingBox();
      await page.mouse.click(b.x+b.width/2,b.y+b.height/2);
      await frame.waitForFunction(()=>ams.serial.signals.mirror===1 && ams.serial.signals.pen<275);
      break;
    }
    case '08': case '09': case '10': await move('pot',.15); break;
    case '11':
      await move('pot',0);
      await page.waitForFunction(()=>window.sim().signals.command===0);
      await move('pot',.29);
      break;
    case '12': await move('pot',.5); break;
    case '13': {
      const ball = await page.waitForSelector('[data-body="target"]',{visible:true});
      const b = await ball.boundingBox();
      const x = b.x+b.width/2, y = b.y+b.height/2;
      const before = await ev(()=>window.sim().latest.physics.poses.get('slider2').x);
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x-b.width*1.65,y,{steps:14});
      await page.waitForFunction(prev=>window.sim().latest.physics.poses.get('slider2').x<prev-15,{},before);
      await page.mouse.up();
      break;
    }
    case '14': await page.click('[data-sim-input="sonar"] input[type="checkbox"]'); break;
    default: await move('pot',.95);
  }
  await page.waitForFunction(()=>{
    const l=window.ams.app.walkthroughs;
    return l.step.until(l.app,l.run.state);
  });
  if (n==='02' || n==='15') {
    const button = await page.waitForSelector('[data-sim-input="btn"] button');
    const b = await button.boundingBox();
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
    await page.mouse.down();
    await page.waitForFunction(n=>{
      const s=window.sim().signals;
      return n==='02' ? s.pressed===1 && s.warm<s.cool : s.folded===1 && s.opening===0;
    },{},n);
    await page.mouse.up();
    await page.waitForFunction(()=>{
      const l=window.ams.app.walkthroughs;
      return l.step.until(l.app,l.run.state);
    });
  }
}

async function exercise(id,n) {
  console.log(n,'Guide / Try / Show');
  await start(id,'guide');
  const frame = await video();
  assert.equal((await act('assess')).result.pass,false);
  if (n==='04') {
    await move('sonar',.16);
    await page.waitForFunction(()=>window.sim().signals.zone===2);
    const cm = await ev(()=>window.sim().signals.cm);
    await act('show');
    await page.waitForFunction(v=>window.sim().signals.cm===v,{},cm);
    assert.equal((await act('assess')).result.pass,false);
    await act('retry');
    await page.waitForFunction(()=>window.sim().signals.cm===125);
  }
  await interact(n,frame);
  const attempt = (await act('assess')).result;
  assert.equal(attempt.pass,true);
  assert.equal(attempt.via,'attempt');
  await delay(130);
  await shot(n);
  assert.equal((await act('next')).step,2);
  if (n==='01') {
    await click('sim-js');
    await ev(()=>{
      const a=window.ams.app, r=a.walkthroughs.run;
      const editor=a.frames.frames.get(r.state.js).editor;
      editor.view.dispatch({changes:{from:0,insert:'// p5 edit\n'}});
    });
    await click('sim-pair');
    assert.ok(await ev(()=>{
      const a=window.ams.app;
      return a.physical.board(a.walkthroughs.run.state.p5).code.startsWith('// p5 edit');
    }));
    await act('back');
    assert.equal((await act('assess')).result.pass,false);
  }
  await close();
  await start(id,'try');
  await act('hint');
  const helped = await act('do');
  assert.ok(helped.result?.pass && helped.result.via==='assisted',JSON.stringify(helped));
  await close();
  await start(id,'show');
  const demo = await act('status');
  assert.ok(demo.result?.pass && demo.result.via==='demonstration',JSON.stringify(demo));
  await act('next');
  assert.equal((await act('next')).status,'finished');
  await act('restore');
}


async function keepAndAdd() {
  await page.setViewport({width:820,height:740});
  await start(semester647.lessons[14].id,'guide');
  await click('sim-arduino');
  await move('ldr',0);
  await page.waitForFunction(()=>window.sim().signals.opening>90);
  await shot('small-circuit');
  await click('sim-p5');
  await video();
  await shot('small-p5');
  await act('stop');
  await act('keep');
  const saved = () => ev(()=>{
    const a=window.ams.app;
    const b=a.store.doc.boards.find(b=>b.kind==='arduino');
    return [a.scenes.current.id,b?.id,b?.circuit?.controls.ldr,
      a.store.doc.boards.find(b=>b.kind==='p5')?.arduinoId];
  });
  const expected = await saved();
  assert.equal(expected[1],expected[3]);
  assert.equal(expected[2],0);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector(selector('add-simulation'));
  assert.deepEqual(await saved(),expected);
  await page.setViewport({width:1440,height:900});
  await click('choose-dda647-fa26-10');
  await click('add-simulation');
  await page.waitForFunction(()=>[...ams.app.physical.mounted.values()].some(h=>h.latest?.physics?.poses?.size===2 && h.signals.follower<0));
  assert.equal(await ev(()=>ams.app.store.doc.boards.filter(b=>b.kind==='arduino').length),2);
  assert.deepEqual(await saved(),expected);
  console.log('Verified compact views, Keep, reload and adding an independent running circuit.');
}


try {
  await page.goto(new URL('?learn='+semester647.id,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForSelector(selector('guide'));
  assert.equal(await page.$$eval('.learn-list button',buttons=>buttons.length),15);
  await ev(()=>{window.sim=()=>{const a=window.ams.app;return a.physical.mounted.get(a.walkthroughs.run.state.arduino);};});
  const baseline = await ev(()=>[window.ams.app.scenes.current.id, JSON.stringify(window.ams.app.store.doc)]);
  await shot('library');
  for (const {id} of semester647.lessons.slice(Number(process.env.START || 1)-1)) {
    const n = id.slice(-2);
    if (process.argv.includes('--compile') || process.argv.includes('--compile-only')) {
      await start(id,'guide');
      await recompile(n);
      await close();
    }
    if (!process.argv.includes('--compile-only')) await exercise(id,n);
    assert.deepEqual(await ev(()=>[window.ams.app.scenes.current.id,JSON.stringify(window.ams.app.store.doc)]),baseline);
  }
  if (!process.argv.includes('--compile-only')) await keepAndAdd();
  assert.deepEqual(errors,[]);
  assert.equal(await page.$('vite-error-overlay'),null);
  console.log('DDA647 · Starting scene restored after each example.');
} catch (err) {
  await shot('error');
  console.error(await ev(()=>[window.ams.app?.walkthroughs?.status(),window.sim?.()?.message.textContent,window.sim?.()?.signals]).catch(()=>null));
  throw err;
} finally {
  await browser.close();
}
