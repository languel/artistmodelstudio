// Real browser, temporary profile. These studies use no hosted models or device inputs.
import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { classes, COURSE } from '../examples/lessons/dda500/course.js';

const base = process.argv[2] || 'http://127.0.0.1:5256/';
const out = process.env.AMS_LEARN_OUT;
if (out) mkdirSync(out,{recursive:true});
const browser = await puppeteer.launch({executablePath:process.env.CHROME ||
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),
  args:['--enable-unsafe-swiftshader','--mute-audio']});
const page = await browser.newPage();
await page.setViewport({width:1440,height:900});
page.setDefaultTimeout(6000);
const errors = [];
page.on('pageerror',e=>errors.push(e.message));
const ev = (f,...args) => page.evaluate(f,...args);
const act = (action,opts={}) => ev(a=>ams.app.walkthroughs.action(a),{action,...opts});
const status = () => ev(()=>ams.app.walkthroughs.status());
const selector = name => '[data-guide="learn:'+name+'"]';
const click = async name => {
  await page.waitForSelector(selector(name),{visible:true});
  await page.click(selector(name));
};
const sketch = async () => {
  await page.waitForFunction(()=>ams.app.frames.frames.get('main')?.iframe?.isConnected);
  const f = await (await page.evaluateHandle(()=>ams.app.frames.frames.get('main').iframe)).contentFrame();
  await f.waitForFunction(()=>document.querySelector('canvas')?.width>=560 && window.frameCount>0);
  return f;
};
async function picture(f, name) {
  const clip = await (await f.frameElement()).boundingBox();
  assert.ok(clip.width>250 && clip.height>180);
  return page.screenshot({type:'jpeg',quality:86,clip,...(out?{path:out+'/'+name+'.jpg'}:{})});
}
async function change(value) {
  const menu=selector('experiment');
  await page.waitForSelector(menu,{visible:true});
  assert.deepEqual(await page.select(menu,value),[value]);
  await page.waitForFunction(v=>document.querySelector('[data-guide="learn:experiment"]')?.value===v,{},value);
  await wait(100);
}
try {
  await page.goto(new URL('?learn',base).href,{waitUntil:'domcontentloaded'});
  await click('dda256');
  assert.equal(await page.$$eval('.learn-list button',bs=>bs.length),30);
  await click('all-lessons');
  await click('dda500');
  assert.equal(await page.$$eval('.learn-list button',bs=>bs.length),15);
  await click('choose-'+classes.at(-1).id);
  assert.ok(await ev(()=>document.querySelector('[data-guide="learn:guide"]').getBoundingClientRect().top>0));
  const initial=await ev(()=>[ams.app.scenes.current.id,JSON.stringify(ams.app.store.doc)]);
  for (const s of classes.slice(Number(process.env.START || 1)-1)) {
    console.log('Testing',s.number,s.title);
    const [key,first] = s.control;
    for (const mode of ['guide','try','show']) {
      await act('start',{id:s.id,mode,manual:true,pace:0});
      assert.equal((await status()).step,1);
      let f = await sketch();
      if (mode==='guide') {
        const height = await ev(()=>{
          const el=document.querySelector('.wb-bframe-markdown .wb-md');
          return el.scrollHeight-el.clientHeight;
        });
        if (height>1) console.log('Brief scroll',s.number,height);
        if (s.number==='06') {
          await f.click('canvas');
          await f.waitForFunction(()=>ctx?.state==='running' && started>0);
        }
        if (out) await page.screenshot({path:out+'/'+s.number+'.png'});
      }
      await act('next');
      if (mode==='guide') {
        await act('choose',{text:s.options[1-s.answer]});
        assert.equal((await status()).result.pass,false);
        await act('next');
        assert.equal((await status()).step,2);
        await act('retry');
      }
      if (mode!=='show') await act('choose',{text:s.options[s.answer]});
      assert.equal((await status()).result.pass,true);
      await act('next');
      assert.equal((await status()).step,3);
      if (mode==='guide') {
        f=await sketch();
        await act('assess');
        assert.equal((await status()).result.pass,false);
        const before=await picture(f,s.number+'-before');
        await change(s.target);
        await f.waitForFunction((key,value)=>window.ams.params[key]===value,{},key,s.target);
        await click('assess');
        assert.equal((await status()).result.pass,true);
        const after=await picture(f,s.number);
        assert.notDeepEqual(Buffer.compare(before,after),0,'No visible change: '+s.title);
        if (out) await page.screenshot({path:out+'/'+s.number+'-active.png'});
        await act('retry');
        await page.waitForFunction((key,first)=>ams.app.frames.getCtl('main',key)===first,{},key,first);
        await sketch();
        if(s.number==='01') {
          await change(s.control[3]);
          // Exercise failure recovery with an invalid target in this isolated browser.
          await ev(async()=>{
            const L=ams.app.walkthroughs, step=L.step, actions=step.actions;
            try {
              step.actions=[{kind:'set',on:'main',name:'missing',value:'test'}];
              await L.help('show');
            } finally { step.actions=actions; }
          });
          assert.match((await status()).error,/control/i);
          assert.equal(await ev(key=>ams.app.frames.getCtl('main',key),key),s.control[3]);
          await click('resume-practice');
          await click('show');
          await page.waitForFunction(()=>!ams.app.walkthroughs.run.busy);
          assert.equal((await status()).error,'');
          await page.waitForFunction(v=>ams.app.frames.getCtl('main','criterion')===v,{},s.control[3]);
          await sketch();
          assert.equal(await ev(key=>ams.app.frames.getCtl('main',key),key),s.control[3]);
        }
        await act('do');
      } else if(mode==='try') {
        await change(s.target);
        await act('assess');
      }
      const result=await status();
      assert.equal(result.result?.pass,true,JSON.stringify(result));
      assert.equal(result.result.via,{show:'demonstration',try:'attempt',guide:'assisted'}[mode]);
      await act('next');
      await act('next');
      assert.equal((await status()).step,5);
      await act('next');
      assert.equal((await status()).status,'finished');
      await act('restore');
      assert.deepEqual(await ev(()=>[ams.app.scenes.current.id,JSON.stringify(ams.app.store.doc)]),initial);
      assert.deepEqual(errors,[]);
    }
    console.log('PASS',s.number,'guide, try, show');
  }
  // The brief and sketch share a view on desktop and have their own buttons on smaller screens.
  await page.setViewport({width:820,height:800});
  const lesson=classes[6];
  await act('start',{id:lesson.id,mode:'guide',manual:true,pace:0});
  await sketch();
  await click('study-2');
  const brief=await page.waitForSelector('.wb-bframe-markdown .wb-md',{visible:true});
  const box=await brief.boundingBox();
  assert.ok(box.x>0 && box.x+box.width<820);
  await click('next');
  await click('choice-'+lesson.options[lesson.answer]);
  await click('next');
  await sketch();
  await click('study-1');
  await page.waitForSelector('.cm-content',{visible:true});
  // Type a new control value in Code and assess before the deferred write runs.
  await ev(()=>{
    const a=ams.app, r=a.walkthroughs.run;
    const view=a.frames.frames.get(r.state.editor).editor.view;
    const from=view.state.doc.toString().indexOf("'Blue'");
    view.dispatch({changes:{from,to:from+6,insert:"'Orange'"}});
    a.walkthroughs.check();
  });
  assert.equal((await status()).result.pass,true);
  await click('study-2');
  await click('assess');
  assert.equal((await status()).result.pass,true);
  await click('study-0');
  const updated=await sketch();
  await updated.waitForFunction(()=>window.ams?.params?.centerLabel==='Orange');
  await click('next');
  await click('next');
  assert.ok((await status()).instruction.includes(lesson.due));
  await click('next');
  await click('restore');
  await page.waitForFunction(()=>!ams.app.walkthroughs.run);
  assert.deepEqual(await ev(()=>[ams.app.scenes.current.id,JSON.stringify(ams.app.store.doc)]),initial);
  assert.deepEqual(errors,[]);
  console.log('PASS small screen, brief, immediate code edit, assessment, deadline and restore');
  await page.setViewport({width:1280,height:820});
  const index=new URL('?learn='+COURSE,base).href;
  await page.goto(index,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[placeholder="Find a class"]');
  await page.type('[placeholder="Find a class"]','Oct 7');
  assert.equal(await page.$$eval('.learn-list button',bs=>bs.length),1);
  await click('choose-'+lesson.id);
  await page.click('.learn-intro summary');
  assert.equal(await page.$eval('.learn-intro details',(el,text)=>el.innerText.includes(text),lesson.demoCue),true);
  assert.deepEqual(await page.$$eval('.learn-intro a',els=>els.map(a=>a.href)),[lesson.reference[1],lesson.demoLink]);
  await click('try');
  await sketch();
  await click('next');
  await click('choice-'+lesson.options[lesson.answer]);
  await click('next');
  await change(lesson.target);
  await click('assess');
  await click('next');
  await click('next');
  await click('next');
  await page.waitForSelector(selector('keep'));
  assert.match(await page.$eval('.wb-guide-text',e=>e.innerText),/2 checks passed independently/);
  await click('keep');
  await page.waitForFunction(()=>!ams.app.walkthroughs.run);
  const saved = () => ev(()=>[ams.app.scenes.current.id,ams.app.store.doc.artboard.code,ams.app.store.doc.boards.map(b=>b.title)]);
  const kept=await saved();
  assert.notEqual(kept[0],initial[0]);
  assert.ok(kept[1].includes("const centerLabel = 'Orange'"));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('[placeholder="Find a class"]');
  assert.deepEqual(await saved(),kept);
  await page.goto(new URL('?learn='+classes[14].id+'&mode=guide',base).href,{waitUntil:'domcontentloaded'});
  await sketch();
  assert.equal((await status()).id,classes[14].id);
  await act('stop');
  await act('restore');
  assert.deepEqual(await saved(),kept);
  assert.deepEqual(errors,[]);
  console.log('PASS course search, teaching links, independent report, Keep, reload and restore after another lesson');
} finally {
  if(errors.length) console.log(errors);
  await browser.close();
}
