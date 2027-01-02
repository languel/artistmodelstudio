// Validate the actual exported archive in a fresh, offline browser.
import puppeteer from 'puppeteer-core';
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { unzipSync } from 'fflate';
import { classes, COURSE } from '../../examples/lessons/dda500/course.js';

const files = unzipSync(readFileSync('exports/'+COURSE+'/DDA500-FA26.zip'));
// Check the observations behind the teaching keys, including the untouched baseline.
const observations = {
  1:['9.2 px mean error','0.5 px mean error','920 ms'],
  2:['Assisted / 2 min','Assisted / 14 min','Assisted / 16 min'],
  3:[/turns 2\/6.*fades 3\/6.*flickers 1\/6/,/turns 2\/2.*fades 0\/2/,/fades 1\/2.*flickers 1\/2/],
  4:['Preview','Stamp locally','No marks made'],
  6:['Cut 400 ms','Cut 400 ms','Cut 400 ms'],
  7:['5 labels','5 labels','4 labels'],
  9:['19 hours / includes a test','8 hours / includes a test','6 hours / no visitor test'],
  10:['C / Pending','F / Unknown','Group B'],
  11:['Families 12 · 0 · 0','Families 4 · 4 · 4','Occupied 12 / 12'],
  12:['Lamp switches / 21','Lamp switches / 5','Lamp switches / 0'],
  13:['24 distinct cells','72 distinct cells','72 strokes'],
  14:['History','Today','Forecast'],
  15:['Texture unavailable','Works here only','All files travel together']
};
const dir = mkdtempSync(join(tmpdir(),'dda500-offline-'));
const text = key => Buffer.from(files[key]).toString();
for (const name of ['index.html','DDA500-FA26.pdf','DDA500-FA26-workbook.pdf','README.txt','p5-license.txt','process-log.md']) {
  assert.ok(files[name]?.length,name);
  writeFileSync(join(dir,name),files[name]);
}
assert.ok(text('DDA500-FA26.pdf').startsWith('%PDF'));
assert.doesNotMatch(text('index.html'),/miro\.com|\/Users\/|file:\/\//i);
assert.equal(Object.keys(files).length,classes.length+6);
for (const s of classes) assert.equal(text('starters/dda500-'+s.number+'.js'),s.code+'\n');
const browser=await puppeteer.launch({executablePath:process.env.CHROME ||
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),
  args:['--enable-unsafe-swiftshader','--mute-audio']});
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push('external request '+r.url());});
  page.setDefaultTimeout(5000);
  await page.setViewport({width:1280,height:940});
  await page.setOfflineMode(true);
  await page.evaluateOnNewDocument(()=>{
    const original=CanvasRenderingContext2D.prototype.fillText;
    window.labels=new Set();
    CanvasRenderingContext2D.prototype.fillText=function(...args) {
      window.labels.add(args[0]);
      return original.apply(this,args);
    };
  });
  const cdp=await page.createCDPSession();
  await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
  await page.goto(pathToFileURL(join(dir,'index.html')).href);
  assert.deepEqual(errors,[]);
  assert.ok(await page.$$eval('a[href^="#"]',as=>as.every(a=>document.querySelector(a.hash))));
  assert.equal(await page.$$eval('img',imgs=>imgs.filter(i=>i.complete&&i.naturalWidth>0).length),30);
  const download = async (selector,file) => {
    await page.click(selector);
    const path=join(dir,file);
    for(let i=0;i<50 && !existsSync(path);i++) await wait(40);
    return readFileSync(path,'utf8');
  };
  for (const s of classes) {
    const prefix='#w'+s.number+' ';
    const get=async()=> {
      const element=await page.waitForSelector(prefix+'iframe');
      const frame=await element.contentFrame();
      await frame.waitForFunction(()=>window.frameCount>0 && document.querySelector('canvas')?.width===560);
      return frame;
    };
    await page.click(prefix+'[data-right="false"]');
    assert.match(await page.$eval(prefix+'.answers output',o=>o.textContent),/again/i);
    await page.click(prefix+'[data-right="true"]');
    assert.match(await page.$eval(prefix+'.answers output',o=>o.textContent),/Yes/);
    await page.click(prefix+'.run');
    assert.equal(await page.$$eval('iframe',els=>els.length),1);
    const [key,...values]=s.control;
    const contrasts=[];
    for (const [i,value] of values.entries()) {
      if (i) await page.select(prefix+'select',value);
      const frame=await get();
      assert.equal(await frame.evaluate(key),value);
      const labels=await frame.evaluate(()=>[...window.labels].join(' ').replace(/\s+/g,' '));
      const expected=observations[s.week]?.[i];
      if (expected instanceof RegExp) assert.match(labels,expected);
      else if (expected) assert.ok(labels.includes(expected),s.number+' · '+value+' · '+labels);
      assert.doesNotMatch(labels,/0\/0|undefined|NaN/);
      assert.equal(await page.$eval(prefix+'.live output',o=>o.textContent.includes('Matched')),value===s.target);
      if (s.week===5) {
        // Contrast between the first stripe and the nearby paper at a fixed seed.
        contrasts.push(await frame.evaluate(()=>{
          const ctx=document.querySelector('canvas').getContext('2d');
          let diff=0;
          for(let y=16;y<56;y++) {
            const red=x=>ctx.getImageData(36+4*x,85+4*y,1,1).data[0];
            diff+=red(86)-red(81);
          }
          return diff/40;
        }));
      }
      if (s.week===6) {
        assert.equal(await frame.evaluate('duration()'),[90,290,800][i]);
        await frame.click('canvas');
        await frame.waitForFunction(()=>ctx?.state==='running'&&started>=0);
      }
      if (s.week===8 && value==='Position') {
        const box=await (await frame.frameElement()).boundingBox();
        await page.mouse.move(box.x+box.width*.8,box.y+box.height*.5);
        await frame.waitForFunction(()=>window.mouseX>400 && window.mouseX<500);
      }
      if (s.week===7 && value===s.target) {
        await page.click(prefix+'details.screen summary');
        await page.$eval(prefix+'textarea',el=>{el.value='The central region changed. Left edge stayed blue.';});
        const md=await download(prefix+'.save','DDA500-FA26-07-process.md');
        assert.ok(md.includes('Orange')&&md.includes('central region'));
        const code=await download(prefix+'[download]','dda500-07.js');
        assert.equal(code,s.code);
      }
      assert.deepEqual(errors,[]);
    }
    if (s.week===5) assert.ok(contrasts[0]>contrasts[1] && contrasts[1]>contrasts[2],String(contrasts));
    console.log('PASS offline',s.number,values.join(', '));
  }
  await page.click('#w15 .run');
  assert.equal(await page.$$eval('iframe',els=>els.length),0);
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(pathToFileURL(join(dir,'index.html')).href+'#w07');
  await page.click('#w07 .run');
  await page.waitForSelector('#w07 iframe');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(errors,[]);
  console.log('PASS index links, downloads, mobile width, no network requests');
} finally {await browser.close();}

