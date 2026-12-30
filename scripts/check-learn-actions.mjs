// Exercise the browser-facing API on an isolated drawing, including input delivered inside a sandboxed sketch.
import puppeteer from 'puppeteer-core';
import {strict as assert} from 'node:assert';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const base=process.argv[2]||'http://127.0.0.1:3188/';
const out=process.env.AMS_LEARN_OUT || 'exports/learn/test';
mkdirSync(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),args:['--enable-unsafe-swiftshader']});
const p=await browser.newPage();
await p.setViewport({width:1440,height:940});
const errors=[],passed=[];
const ok=name=>{console.log('PASS',name);passed.push(name);};
p.on('pageerror',e=>errors.push(e.message));
const ev=(fn,...args)=>p.evaluate(fn,...args);
const call=(name,args={})=>ev((name,args)=>ams.callTool('ams_'+name,args,{quiet:true}),name,args);
const learn=(action,opts={})=>call('learn',{action,...opts});
const act=(action,opts={})=>call('act',{action,...opts});
const board=(action,opts={})=>call('board',{action,...opts});
const state=()=>call('wb_state');
const readBoard=async id=>(await board('list')).boards.find(b=>b.id===id);
const shot=id=>p.screenshot({path:out+'/'+id+'.png'});
const report={passed,errors};
try {
  await p.goto(new URL('?agent=1',base).href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.ams?.app?.tasks);
  await ev(()=>ams.app.walkthroughs.ready.then(()=>true));
  report.initial=await learn('coverage');
  const commands=await call('commands',{limit:500});
  assert.equal(commands.total,commands.commands.length);
  await act('click',{ref:{guide:'tool:line'}});
  assert.equal((await state()).tool,'line');
  await act('gesture',{points:[[150,150],[290,220],[500,200]],pointerType:'pen',board:'main'});
  assert.equal((await state()).elements,1);
  await call('select',{id:'last'});
  assert.equal((await state()).selection.length,1);
  await call('transform',{id:'last',move:[25,65]});
  await call('command',{id:'edit.duplicate'});
  assert.equal((await state()).elements,2);
  await call('undo');assert.equal((await state()).elements,1);
  ok('Choose Line, draw with pen input, select, move, duplicate and undo');
  await call('panel',{id:'learn'});await learn('open',{tab:'library'});
  const search=(await call('controls',{query:'Find a lesson'})).controls.find(c=>c.role==='search');
  assert.ok(search);
  await act('set',{id:search.id,value:'flock'});
  assert.equal(await ev(()=>document.querySelectorAll('.learn-list .learn-item').length),1);
  await learn('open',{tab:'report'});
  await assert.rejects(()=>act('set',{id:search.id,value:'old'}),/Stale/);
  await call('panel',{id:'settings'});
  const fields=await call('controls',{limit:100});
  assert.ok(!fields.controls.some(c=>c.role==='password'||c.role==='file'||c.row==='Agent controls'));
  ok('Change a field, reject a stale handle and omit private inputs');
  const b=await board('add',{title:'Gesture study',width:540,height:400});
  const id=b.id;
  await board('go',{id});await sleep(650);
  await board('select',{id});await sleep(150);
  const handles=await call('controls',{query:'wb-board-'});
  const handle=async(side,points)=>{
    const ref={role:'handle',label:'wb-board-'+side};
    await act('drag',{ref,points});await sleep(100);
  };
  await handle('resize se',[[.5,.5],[2,2],[4,4]]);
  const afterSize=await readBoard(id);
  assert.ok(afterSize.width>b.width && afterSize.height>b.height,JSON.stringify([b,afterSize,handles]).slice(0,280));
  await handle('edge top',[[.5,.5],[.52,3],[.6,4]]);
  const afterMove=await readBoard(id);
  assert.notEqual(afterMove.x,afterSize.x);
  ok('Resize and drag a board with its real corner and edge');
  const source=`// @panel open
let radius=35 /* 5..100 */;
function setup(){ createCanvas(500,380); }
function draw(){ background(238,231,213); fill(31,60,72); noStroke(); circle(260,180,radius*2); document.body.dataset.readback=String(radius); }
window.addEventListener('pointerdown',()=>document.body.dataset.pressed='yes');
window.addEventListener('keydown',e=>document.body.dataset.key=e.key);
window.addEventListener('wheel',e=>document.body.dataset.scroll=String(e.deltaY));
`;
  await board('update',{id,patch:{kind:'p5',code:source,live:true}});
  await board('go',{id});
  await p.waitForFunction(id=>ams.app.frames.frames.get(id)?.running,{timeout:15000},id);
  const info=await call('sketch',{action:'inspect',board:id});
  assert.equal(info.controls.find(c=>c.name==='radius')?.current,35);
  let frame;
  for(let i=0;i<80 && !frame;i++) {
    frame=(await Promise.all(p.frames().map(async f=>await f.evaluate(()=>document.body?.dataset?.readback==='35').catch(()=>false)?f:null))).find(Boolean);
    if(!frame) await sleep(100);
  }
  assert.ok(frame,'No live frame found');
  await call('sketch',{action:'set',board:id,name:'radius',value:64});
  await frame.waitForFunction(()=>document.body.dataset.readback==='64',{timeout:3000});
  await assert.rejects(()=>call('sketch',{action:'set',board:id,name:'radius',value:401}),/between/);
  await act('sketch',{board:id,points:[[.4,.5],[.45,.51],[.5,.52]]});
  await act('sketch',{board:id,input:'key',key:'ArrowRight',code:'ArrowRight'});
  await act('sketch',{board:id,input:'wheel',points:[[.4,.5]],dy:125});
  await frame.waitForFunction(()=>{const d=document.body.dataset;return d.pressed==='yes' && d.key==='ArrowRight' && d.scroll==='125';},{timeout:3000});
  ok('Edit and run p5, set a live parameter, reject an out-of-range value and deliver pointer, keyboard and wheel input inside the sketch');
  await call('sketch',{action:'set',board:id,name:'radius',value:44,save:true});
  assert.match(await ev(id=>ams.app.store.doc.boards.find(b=>b.id===id).code,id),/radius\s*=\s*44/);
  await shot('sketch');
  ok('Save a sketch control back to editable source');
  await board('go',{id:'main'});await sleep(650);
  await call('scene',{action:'new',title:'Wiring'});
  await learn('record',{title:'Connect two modules'});
  const a=await call('modular',{action:'add',kind:'Gain',x:150,y:250});
  const c=await call('modular',{action:'add',kind:'Scope',x:510,y:250});
  await call('modular',{action:'plug',from:a.id,to:c.id});
  const patch=await call('modular',{action:'list'});
  assert.equal(patch.modules.length,2);assert.equal(patch.cables.length,1);
  const draft=await learn('endRecording');
  assert.equal(draft.steps.length,3,JSON.stringify(draft.steps.map(s=>s.say)));
  assert.ok(draft.steps.every(s=>s.actions[0].name==='ams_modular'));
  const lesson=await ev(async()=>{const L=ams.app.walkthroughs;return (await L.publish(L.draft,{local:true})).id;});
  await ev(id=>{void ams.learn({action:'start',id,mode:'show',pace:0});},lesson);
  for(let i=0;i<3;i++) {
    await p.waitForFunction(()=>ams.app.walkthroughs.run?.approval,{timeout:5000});
    const button=await p.waitForSelector('.wb-guide-controls .primary',{visible:true});
    await button.click();
  }
  await p.waitForFunction(()=>ams.app.walkthroughs.run.finished,{timeout:6000});
  const replayed=await call('modular',{action:'list'});
  assert.equal(replayed.modules.length,2);assert.equal(replayed.cables.length,1);
  assert.notEqual(replayed.modules[0].id,a.id);
  await shot('modules');await learn('restore');
  ok('Record a module connection and replay it with the new module IDs');
  const timeline=await call('timeline',{action:'list'});
  const take=(Array.isArray(timeline)?timeline:timeline.takes).find(t=>t.title==='Connect two modules');
  assert.ok(take);
  await call('timeline',{action:'open',id:take.id});await call('timeline',{action:'seek',ms:50});
  await call('timeline',{action:'pause'});await call('timeline',{action:'close'});
  ok('Open, seek, pause and close the recorded take in Timeline');
  report.panels={};
  for(const panel of await ev(()=>[...ams.app.docks.panels.keys()])) {
    await call('panel',{id:panel}); await sleep(100);
    const {visible,named,ambiguous,disabled,unnamed,gaps}=await learn('coverage');
    report.panels[panel]={visible,named,ambiguous,disabled,unnamed,gaps:gaps.filter(g=>g.reason!=='disabled').map(g=>({role:g.role,scope:g.scope,reason:g.reason}))};
  }
  ok('Inspect all dock panels with the same coverage tool');
  assert.deepEqual(errors,[]);
} catch(e){
  await shot('actions-failure');
  console.log('Failed',String(e.stack).slice(0,720),errors.slice(0,3));process.exitCode=1;
}finally{
  writeFileSync(out+'/actions.json',JSON.stringify(report,null,2));
  await browser.close();
}
