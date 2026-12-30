// Run every library entry in an isolated real browser. No learner scenes or credentials.
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import puppeteer from 'puppeteer-core';
const url=process.env.AMS_STUDIO_URL||'http://127.0.0.1:3187/';
const out=process.env.AMS_LEARN_OUT||'exports/learn/test';
mkdirSync(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),args:['--enable-unsafe-swiftshader'],protocolTimeout:120000});
const report=[];
async function open(){
  const context=await browser.createBrowserContext();
  const page=await context.newPage();
  await page.setViewport({width:1410,height:900});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.ams?.app.walkthroughs?.demo);
  return page;
}
try{
  const home=await open();
  const list=await home.evaluate(()=>ams.learn());
  await home.browserContext().close();
  const selection=process.argv.slice(2);
  for(const {id} of list.filter(w=>!selection.length || selection.includes(w.id))){
    const record={id}, errors=[];
    report.push(record);
    let page;
    try{
      page=await open();
      page.on('pageerror',e=>{if(errors.length<4)errors.push(e.message.slice(0,180));});
      const result=await page.evaluate(async id=>{
        const a=ams.app,L=a.walkthroughs;
        const before=JSON.stringify(a.store.doc),scene=a.scenes.current.id;
        const call=(action,opts={})=>ams.learn({action,...opts});
        let s=await call('start',{id,mode:'show',pace:0,manual:true});
        const frames=a.store.doc.boards.length;
        if(s.status==='error'||s.error)throw Error('start: '+s.error);
        if(!s.steps || a.scenes.current.id===scene)throw Error('Empty lesson or missing practice scene.');
        const lesson=a.scenes.current.id;
        await a.scenes.switchTo(scene);
        if(a.scenes.current.id!==lesson || await a.scenes.remove(scene)) throw Error('Scene not protected.');
        let n=0;
        while(n<s.steps && s.status!=='finished'){
          if(s.status!=='playing')throw Error(s.step+'/'+s.steps+' · '+s.status+' · '+(s.error||s.feedback||'waiting'));
          if(s.step!==++n)throw Error('Skipped a step');
          if(n===2 && id.startsWith('script-')){
            s=await call('replay');
            if(s.status!=='playing')throw Error('replay: '+s.error);
          }
          s=await call('next');
        }
        if(n!==s.steps || s.status!=='finished')throw Error('Incomplete run');
        const log=(await call('trace')).events;
        if(log.some(e=>e.event==='error'||e.pass===false))throw Error('Failed check in trace');
        await call('restore');
        const restored=before===JSON.stringify(a.store.doc)&&a.scenes.current.id===scene&&a.scenes.all.length===1;
        return {steps:n,boards:frames,restored};
      },id);
      Object.assign(record,result);
      assert.ok(record.restored);
      assert.deepEqual(errors,[]);
    }catch(e){record.error=e.message.slice(0,450);process.exitCode=1;}
    finally{await page?.browserContext().close();}
    console.log(JSON.stringify(record));
    writeFileSync(out+(selection.length?'/subset.json':'/library.json'),JSON.stringify(report,null,2));
  }
}finally{await browser.close();}
