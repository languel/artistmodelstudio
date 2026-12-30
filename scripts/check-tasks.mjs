// Live test. Only models explicitly named on the command line receive the synthetic brief.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const url=process.env.AMS_STUDIO_URL || 'http://127.0.0.1:3188/';
const models=process.argv.slice(2);
if (!models.length) throw Error('Name a model e.g. ollama/lfm3-1.7b-pi:latest or pratt/pratt-kimi');
const browser=await puppeteer.launch({executablePath:process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
const path=process.env.AMS_REPORT || 'exports/learn';
mkdirSync(path,{recursive:true});
const steps=[
  {goal:'Create and open a new scene called Balance.',checks:{title:'Balance'}},
  {goal:'On the main board, add a green square filled #338855 on the left, box [100,300,400,600], and a purple circle filled #8844bb on the right, box [600,300,900,600].',checks:{marks:2,hasMarks:[{role:'plane',fill:'#338855',box:[100,300,400,600]},{role:'plane',fill:'#8844bb',box:[600,300,900,600]}]}},
  {goal:'Move only the purple circle 75 units down. Select only that circle, then open Properties.',checks:{marks:2,selected:1,panel:'properties',hasMarks:[{fill:'#338855',box:[100,300,400,600]},{fill:'#8844bb',box:[600,375,900,675],selected:true}]}}
];
try{
  for (const entry of models) {
    const [engine,...parts]=entry.split('/'),model=parts.join('/');
    const ctx=await browser.createBrowserContext(),p=await ctx.newPage();
    await p.setViewport({width:1440,height:900});
    const at=Date.now();
    console.log(entry,'started');
    p.on('pageerror',e=>console.error(e.message));
    try{
      await p.evaluateOnNewDocument((engine,model)=>{
        localStorage.setItem('ams_assistant_engine',engine);
        localStorage.setItem('ams_'+engine+'_model',model);
        localStorage.setItem('ams.learn.seen','1');
      },engine,model);
      await p.goto(new URL('?agent=1',url).href,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.ams?.app.tasks);
      if (process.env.AMS_DEBUG_ACTIONS) {
        p.on('console',m=>{if (m.text().startsWith('PROPOSED')) console.log(m.text().slice(0,550));});
        await p.evaluate(()=>{const call=ams.callTool; ams.callTool=(name,args,opts)=>{if(opts?.task)console.log('PROPOSED',name,JSON.stringify(args));return call(name,args,opts)}});
      }
      await p.evaluate(async()=>{ await ams.app.walkthroughs.ready; ams.app.docks.open('assistant'); ams.app.setAssistMode('task'); });
      if (process.env.AMS_PLAIN_BRIEF) {
        const text=steps.map(({goal},i)=>(i+1)+'. '+goal).join('\n');
        const input=await p.waitForSelector('[aria-label="Task brief"]',{visible:true});
        await input.focus(); await p.keyboard.sendCharacter(text);
        await p.keyboard.down('Control');await p.keyboard.press('Enter');await p.keyboard.up('Control');
      } else await p.evaluate(async steps=>{await ams.callTool('ams_task',{action:'start',steps,show:false}); },steps);
      await p.waitForFunction(()=>ams.app.tasks.job,{timeout:5000});
      await p.waitForFunction(()=>!ams.app.tasks.controller,{timeout:240000});
      const result=await p.evaluate(async()=>({job:await ams.callTool('ams_task',{action:'status'}),title:ams.app.store.doc.title,activeTab:ams.app.docks.state.active.right,geometry:ams.app.store.doc.elements.map(m=>{
        const x=m.points.map(p=>p[0]),y=m.points.map(p=>p[1]);
        return {points:m.points.length,fill:m.fill,selected:ams.app.canvas.selected.has(m.id),box:[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)].map(Math.round)};
      }),boards:ams.app.store.doc.boards.length+1,scenes:ams.app.scenes.all.length}));
      result.elapsedMs=Date.now()-at;
      result.plain=!!process.env.AMS_PLAIN_BRIEF;
      result.passed=result.scenes===2 && result.boards===1 && result.title==='Balance' && result.job.status==='finished' && result.geometry.length===2 &&
        result.activeTab==='properties' && result.geometry.filter(m=>m.selected).length===1 && steps[2].checks.hasMarks.every(expected=>result.geometry.some(m=>m.fill===expected.fill && JSON.stringify(m.box)===JSON.stringify(expected.box) && m.selected===!!expected.selected)) &&
        result.job.items.every(i=>i.status==='verified' || result.plain && i.status==='review') && result.geometry.find(m=>m.fill==='#338855')?.points===4 && result.geometry.find(m=>m.fill==='#8844bb')?.points>6;
      const name=entry.replace(/[^\w.-]/g,'-');
      writeFileSync(path+'/'+name+'.json',JSON.stringify(result,null,2));
      await p.screenshot({path:path+'/'+name+'.png'});
      console.log(entry,result.passed?'PASS':'FAIL',result.elapsedMs,result.job.error,result.job.items.map(i=>[i.status,i.attempts,i.calls.map(c=>c.tool)]));
      if (!result.passed) process.exitCode=1;
    }catch(e){console.error(entry,e.message);process.exitCode=1;}
    finally{await ctx.close();}
  }
}finally{await browser.close();}
