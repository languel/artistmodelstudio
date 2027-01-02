// Run against Vite or preview. Chrome uses a temporary profile, with no camera or mic.
import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { classes, COURSE } from '../examples/lessons/dda256/course.js';

const base = process.argv[2] || 'http://127.0.0.1:5256/';
const out = process.env.AMS_LEARN_OUT;
if (out) mkdirSync(out,{recursive:true});
const browser = await puppeteer.launch({executablePath:process.env.CHROME ||
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),
  args:['--enable-unsafe-swiftshader','--mute-audio']});
const page = await browser.newPage();
await page.setViewport({width:1440,height:900});
const errors = [];
page.on('pageerror',e=>errors.push(e.message));
const ev = (f,...args) => page.evaluate(f,...args);
const act = (action,opts={}) => ev(a=>ams.app.walkthroughs.action(a),{action,...opts});
const status = () => ev(()=>ams.app.walkthroughs.status());
const frame = async () => {
  await page.waitForFunction(()=>ams.app.frames.frames.get('main')?.iframe?.isConnected,{timeout:5000});
  const iframe = await (await page.evaluateHandle(()=>ams.app.frames.frames.get('main').iframe)).contentFrame();
  await iframe.waitForSelector('canvas',{timeout:5000});
  await iframe.waitForFunction(()=>{
    const c = document.querySelector('canvas');
    if (c.width < 560) return false;
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.drawImage(c,0,0,48,36);
    return new Set(new Uint32Array(ctx.getImageData(0,0,48,36).data.buffer)).size >= 2;
  },{timeout:5000});
  return iframe;
};
try {
  await page.goto(new URL('?learn='+COURSE,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-guide="learn:choose-dda256-fa26-30"]');
  assert.equal(await ev(()=>document.querySelectorAll('[data-guide^="learn:choose-dda256-"]').length),30);
  await page.click('[data-guide="learn:choose-dda256-fa26-30"]');
  assert.equal(await ev(()=>document.querySelector('.learn-intro h3').textContent), '30 · '+classes.at(-1).title);
  assert.ok(await ev(()=>document.querySelector('[data-guide="learn:guide"]').getBoundingClientRect().top > 0));
  const initial = await ev(()=>ams.app.scenes.current.id);
  for (const study of classes.slice(Number(process.env.START || 1)-1)) {
    await ev(id=>ams.app.walkthroughs.start(id,{mode:'guide',pace:0}), study.id);
    assert.equal((await status()).status,'waiting',study.title+': '+(await status()).error);
    const sketch = await frame();
    if (study.number==='21') {
      await sketch.click('canvas');
      await sketch.waitForFunction(()=>ctx?.state==='running' && bins?.some(n=>n>0),{timeout:3000});
    }
    if (study.number==='20') {
      const b = await sketch.evaluate(()=>{
        const {x,y,width,height}=document.querySelector('button').getBoundingClientRect();
        return [(x+width/2)/innerWidth,(y+height/2)/innerHeight];
      });
      const box = await (await sketch.frameElement()).boundingBox();
      await page.mouse.click(box.x+b[0]*box.width,box.y+b[1]*box.height);
      assert.equal(await sketch.evaluate(()=>filtered),false);
    }
    if (out) {
      // Capture a representative frame for the instructor guide, after motion has developed.
      if (['08','17','18','21'].includes(study.number)) await wait(study.number==='21'?80:900);
      await page.screenshot({path:out+'/'+study.number+'.png'});
      const clip = await (await sketch.frameElement()).boundingBox();
      await page.screenshot({path:out+'/'+study.number+'.jpg',type:'jpeg',quality:85,clip});
    }
    await act('next');
    await act('choose',{text:study.options[1-study.answer]});
    assert.equal((await status()).result.pass,false);
    await act('next');
    assert.equal((await status()).step,2);
    await act('retry');
    await act('choose',{text:study.options[study.answer]});
    assert.equal((await status()).result.pass,true);
    await act('next');
    await act('assess');
    assert.equal((await status()).result.pass,false);
    await act('do');
    const result = await status();
    assert.equal(result.result?.pass,true,JSON.stringify(result));
    assert.equal(result.result.via,'assisted');
    assert.equal(await ev(()=>ams.app.store.doc.artboard.code),study.code.replace(...study.edit));
    await wait(100);
    await frame();
    await act('next');
    await act('next');
    assert.equal((await status()).step,5);
    await act('next');
    assert.equal((await status()).status,'finished');
    await act('restore');
    assert.equal(await ev(()=>ams.app.scenes.current.id),initial);
    assert.deepEqual(errors,[]);
    for (const mode of ['show','try']) {
      await ev((id,mode)=>ams.app.walkthroughs.start(id,{mode,pace:0,manual:true}),study.id,mode);
      await act('next');
      if (mode==='try') await act('choose',{text:study.options[study.answer]});
      await act('next');
      if (mode==='try') {
        // Edit the native CodeMirror document, then assess before the 300ms auto-save.
        await page.waitForFunction(()=>ams.app.frames.frames.get(ams.app.walkthroughs.run.state.editor)?.editor);
        const write = text => ev(text=>{
          const a=ams.app;
          a.frames.frames.get(a.walkthroughs.run.state.editor).editor.value=text;
        },text);
        if (study.number==='01') {
          await write(study.code+'\n// my trial');
          await act('show');
          assert.equal(await ev(()=>ams.app.store.doc.artboard.code),study.code+'\n// my trial');
          await act('retry');
          await page.waitForFunction(()=>ams.app.frames.frames.get(ams.app.walkthroughs.run.state.editor)?.editor);
        }
        await write(study.code.replace(...study.edit));
        await act('assess');
      }
      const checked = await status();
      assert.equal(checked.result?.pass,true,JSON.stringify(checked));
      assert.equal(checked.result.via,mode==='try'?'attempt':'demonstration');
      for (let i=0;i<3;i++) await act('next');
      assert.equal((await status()).status,'finished');
      await act('restore');
      assert.equal(await ev(()=>ams.app.scenes.current.id),initial);
      assert.deepEqual(errors,[]);
    }
    console.log('PASS guide, show, try',study.number,study.title);
  }
} finally {
  console.log(errors);
  await browser.close();
}
