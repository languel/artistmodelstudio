// End-to-end paired turns. Only a synthetic exercise and synthetic work in a fresh browser go to each named model.
import {strict as assert} from 'node:assert';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import puppeteer from 'puppeteer-core';
const url=process.env.AMS_STUDIO_URL || 'http://127.0.0.1:3188/';
const models=process.argv.slice(2);
if(!models.length) throw Error('Name one or more models as engine/model.');
const out=process.env.AMS_REPORT || 'exports/learn/tutors';
mkdirSync(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync),args:['--enable-unsafe-swiftshader','--enable-unsafe-webgpu']});
try {
 for (const entry of models) {
  const [engine,...parts]=entry.split('/'), model=parts.join('/'), name=entry.replace(/[^\w.-]/g,'-');
  const ctx=await browser.createBrowserContext(),p=await ctx.newPage();
  await p.setViewport({width:1440,height:940});
  const report={engine,model,turns:[]};
  console.log(entry,'started');
  const learn=(action,options={})=>p.evaluate(a=>ams.learn(a),{action,...options});
  const drawing=()=>p.evaluate(()=>structuredClone(ams.app.store.doc.elements));
  const ask=async(role)=>{
    const at=Date.now();
    await learn('ask',{role});
    await p.waitForFunction(()=>!ams.app.tasks.controller && !ams.app.walkthroughs.run.turn,{timeout:180000});
    const state=await learn('state'),job=await p.evaluate(()=>ams.app.tasks.state());
    report.turns.push({role,elapsed:Date.now()-at,job,state});
    console.log(entry,role,job.status,job.items[0].calls.map(c=>c.tool).join(' '),state.feedback?.slice(0,140));
    assert.equal(job.status,'finished',job.error);
    return state;
  };
  try {
    await p.evaluateOnNewDocument((engine,model)=>{
      localStorage.setItem('ams_assistant_engine',engine);
      localStorage.setItem('ams_'+engine+'_model',model);
    },engine,model);
    await p.goto(new URL('?agent=1',url).href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.ams?.app.tasks);
    const {example}=await learn('schema');
    example.title='One rising line';
    Object.assign(example.steps[0],{say:'Draw a single straight line from [150,700] to [850,300]. Tell the teacher which end is higher.',hint:'Y increases down the page.',advance:'check',check:{kind:'segment',from:[150,700],to:[850,300],tolerance:10}});
    const {id}=await learn('publish',{program:example});
    await learn('start',{id,mode:'guide',pace:0,roles:{student:'ai',teacher:'human'}});
    await learn('open',{tab:'tutor'});
    const state=await ask('student');
    assert.equal(state.submission?.by,'ai');
    assert.equal(state.result?.pass,true);
    assert.equal(state.result?.via,'attempt');
    const marks=await drawing();
    assert.equal(marks.length,1);assert.equal(marks[0].role,'line');
    assert.deepEqual([marks[0].points[0].slice(0,2),marks[0].points.at(-1).slice(0,2)],[[150,700],[850,300]]);
    assert.match(state.submission.text,/right|850|second/i);
    assert.doesNotMatch(state.submission.text,/left (?:end|endpoint) (?:is|sits) higher|right (?:end|endpoint) (?:is|sits) lower|(?:150, ?700[)\]]?) (?:is|sits) higher/i);
    assert.equal(state.result.actual.direction,'The right end is higher on the page.');
    const human=await learn('feedback',{pass:true,text:'The rising diagonal is clear.',step:1,revision:state.revision,attempt:state.attempt});
    assert.equal(human.review.by,'human');
    await learn('roles',{roles:{teacher:'ai'}});
    const teacher=await ask('teacher');
    assert.equal(teacher.review?.by,'ai');
    assert.ok(teacher.review.text?.length>25);
    assert.equal(teacher.review.pass,true,'The AI submitted the exact requested line.');
    assert.doesNotMatch(teacher.review.text,/left (?:end|endpoint) (?:is|sits) higher|right (?:end|endpoint) (?:is|sits) lower/i);
    assert.deepEqual(await drawing(),marks);
    await p.screenshot({path:out+'/'+name+'.png'});
    if(process.env.AMS_HUMAN_TRIAL){
      await learn('retry');await learn('roles',{roles:{student:'human'}});
      await p.click('[data-guide="tool:line"]');
      await p.mouse.move(400,480);await p.mouse.down();await p.mouse.move(750,270,{steps:18});await p.mouse.up();
      const before=await drawing(); assert.equal(before.length,1);
      const partial=await learn('submit',{text:'The right end is higher.'});
      assert.equal(partial.result.pass,false);
      assert.equal(partial.result.actual.direction,'The right end is higher on the page.');
      const answer=await ask('teacher');assert.ok(answer.review.text);assert.deepEqual(await drawing(),before);
      assert.equal(answer.review.pass,false,'A short line must not pass.');
      assert.doesNotMatch(answer.review.text,/left (?:end|endpoint) (?:is|sits) higher|right (?:end|endpoint) (?:is|sits) lower|right end is not higher/i);
    }
    report.trace=await learn('trace');
    await learn('stop');await learn('restore');assert.equal((await drawing()).length,0);
    report.passed=true;console.log(entry,'PASS');
  } catch(e) {
    report.passed=false; report.problem=e.message.slice(0,400);
    console.error(entry,report.problem);process.exitCode=1;
  } finally {
    writeFileSync(out+'/'+name+'.json',JSON.stringify(report,null,2));
    await ctx.close();
  }
 }
} finally {await browser.close();}
