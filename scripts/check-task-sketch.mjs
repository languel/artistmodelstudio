// A second synthetic brief spanning multiple boards and a live sketch.
// Test the canvas pixels in the sandbox separately from the runner's checks.
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import puppeteer from 'puppeteer-core';
import {TASK_EXAMPLES} from '../src/workbench/taskExamples.js';
const url=process.env.AMS_STUDIO_URL||'http://127.0.0.1:3188/';
const out=process.env.AMS_REPORT||'exports/learn/sketch';
const models=process.argv.slice(2);
if(!models.length)throw Error('Provide the explicit engine/model pairs to test.');
mkdirSync(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
 for(const entry of models){
  const [engine,...rest]=entry.split('/'),model=rest.join('/');
  const name=entry.replace(/[^\w.-]/g,'-');
  const context=await browser.createBrowserContext();
  const p=await context.newPage();
  await p.setViewport({width:1440,height:920});
  const r={engine,model};
  const at=Date.now();
  console.log(entry,'started');
  try{
   await p.evaluateOnNewDocument((engine,model)=>{
    localStorage.setItem('ams_assistant_engine',engine);
    localStorage.setItem('ams_'+engine+'_model',model);
    localStorage.setItem('ams.learn.seen','1');
   },engine,model);
   await p.goto(new URL('?agent=1',url).href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.ams?.app.tasks);
   await p.evaluate(async steps=>{
    const a=ams.app;
    await a.walkthroughs.ready;
    a.docks.open('assistant'); a.setAssistMode('task');
    await ams.callTool('ams_task',{action:'start',steps,show:false});
   },TASK_EXAMPLES[1].steps);
   await p.waitForFunction(()=>!ams.app.tasks.controller,{timeout:240000});
   Object.assign(r,await p.evaluate(()=>{
    const a=ams.app,b=a.store.doc.boards.find(b=>b.title==='Lens');
    return {job:a.tasks.state(),scene:a.store.doc.title,scenes:a.scenes.all.length,boards:a.store.doc.boards.length+1,width:b?.width,height:b?.height,
     code:b?.code,active:a.activeBoard===b?.id};
   }));
   r.elapsedMs=Date.now()-at;
   assert.equal(r.job.status,'finished',r.job.error);
   assert.deepEqual([r.scene,r.scenes,r.boards,r.width,r.height,r.active],['Scale',2,2,480,320,true]);
   assert.match(r.code,/radius\s*=\s*76\b/);
   assert.ok(r.job.items[3].calls.some(c=>c.tool==='ams_sketch'),'Expected a live parameter edit.');
   for(let i=0;i<35;i++) {
    const pixels=await Promise.all(p.frames().filter(f=>f!==p.mainFrame()).map(f=>f.evaluate(()=>{
      const c=document.querySelector('canvas');
      if(!c||c.width/c.height!==1.5)return;
      const pixel=x=>Array.from(c.getContext('2d').getImageData(x*c.width/480,c.height/2,1,1).data).slice(0,3);
      return [pixel(240),pixel(300),pixel(322)];
    }).catch(()=>null)));
    r.pixels=pixels.find(Boolean);
    if(r.pixels?.[1]?.[0]===41)break;
    await new Promise(resolve=>setTimeout(resolve,120));
   }
   assert.deepEqual(r.pixels,[[41,70,91],[41,70,91],[242,233,207]]);
   r.passed=true;
  }catch(e){r.passed=false;r.problem=e.message.slice(0,350);process.exitCode=1;}
  finally{
    console.log(entry,r.passed?'PASS':'FAIL',r.elapsedMs,r.problem||'',r.job?.items.map(s=>s.calls.map(c=>c.tool)));
    writeFileSync(out+'/'+name+'.json',JSON.stringify(r,null,2));
    await p.screenshot({path:out+'/'+name+'.png'}).catch(()=>{});
    await context.close();
  }
 }
}finally{await browser.close();}
