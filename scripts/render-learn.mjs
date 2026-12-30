// Capture the live lesson viewport. No provider calls or user data. Requires Chrome, ffmpeg + ffprobe. Optional AMS_VOICE uses macOS say.
import {mkdtempSync,mkdirSync,existsSync,writeFileSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const url=process.env.AMS_STUDIO_URL||'http://127.0.0.1:3187/';
const ids=process.argv.slice(2);
const out=resolve(process.env.AMS_REPORT||'exports/learn');
mkdirSync(out,{recursive:true});
const voice=process.env.AMS_VOICE||'Scribe';
const ms=path=>Math.round(1000*Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',path],{encoding:'utf8'})));
const timestamp=m=>new Date(Math.max(0,Math.round(m))).toISOString().slice(11,23);
const chrome=process.env.CHROME||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync);
const browser=await puppeteer.launch({executablePath:chrome,args:['--enable-unsafe-swiftshader','--hide-scrollbars']});
try {
  for(const id of ids.length?ids:['teach-tour','flight']){
    if(!['teach-tour','flight'].includes(id))throw Error('Choose teach-tour or flight.');
    const work=mkdtempSync(join(tmpdir(),'artmost-'+id+'-'));
    const ctx=await browser.createBrowserContext(), page=await ctx.newPage();
    await page.setViewport({width:1440,height:810,deviceScaleFactor:4/3});
    page.on('pageerror',e=>{console.error('Browser error:',e.message);process.exitCode=1;});
    const act=(action,opts={})=>page.evaluate(a=>ams.learn(a),{action,...opts});
    await page.goto(new URL('?recording=lesson',url).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.ams?.app.walkthroughs);
    await page.evaluate(async()=>{await ams.app.walkthroughs.ready;await document.fonts.ready;});
    const wt=await act('get',{id});
    const keys=await page.evaluate(async steps=>{
      const {lineKey}=await import('/src/workbench/learn/voice.js');
      return steps.map(s=>lineKey(s.say));
    },wt.steps);
    const cues=wt.steps.map(({say},i)=>{
      if(voice==='Scribe'){
        const path=resolve('public/learn-voice',keys[i]+'.mp3');
        if(!existsSync(path))throw Error('Generate the Scribe clips with node scripts/render-learn-voice.mjs first.');
        return {say,path,duration:ms(path)};
      }
      const path=join(work,'narration-'+i+'.aiff');
      execFileSync('say',['-v',voice,'-r',process.env.AMS_WPM||'158','-o',path,say.replace(/\bAI\b/g,'A I')]);
      return {say,path,duration:ms(path)};
    });
    console.log(id,'narration',cues.reduce((n,x)=>n+x.duration,0)/1000,'seconds');
    const first=await act('start',{id,mode:'show',manual:true,pace:1});
    if(first.status!=='playing')throw Error(first.error||first.status);
    await sleep(250);
    const cdp=await page.createCDPSession(), frames=[];
    cdp.on('Page.screencastFrame',({sessionId,data,metadata})=>{
      void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
      const time=Math.round(metadata.timestamp*1000);
      if(time-(frames.at(-1)?.time||0)<25) return;
      const file='f'+frames.length+'.jpg';
      writeFileSync(join(work,file),Buffer.from(data,'base64'));
      frames.push({time,file});
    });
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:95,maxWidth:1920,maxHeight:1080,everyNthFrame:1});
    for(let i=0;!frames.length && i<50;i++) await sleep(100);
    if (!frames.length || Math.abs(Date.now()-frames[0].time)>10000) throw Error('Chrome did not supply timestamped frames.');
    const t=frames[0].time;
    for(const [i,cue] of cues.entries()){
      const start=i?Date.now():t;
      cue.at=start-t+(i?250:500);
      const state=i?await act('next'):first;
      if(state.step!==i+1 || state.status!=='playing')throw Error(JSON.stringify(state).slice(0,400));
      console.log(id,i+1,timestamp(cue.at),state.status,state.feedback?.slice(0,60),frames.length);
      await sleep(Math.max(1050,t+cue.at+cue.duration+460-Date.now()));
    }
    const final=await act('next');
    if(final.status!=='finished')throw Error('The lesson did not reach the end.');
    await sleep(2400);
    await cdp.send('Page.stopScreencast');
    const finish=Date.now();
    const trace=await act('trace');
    if(trace.events.some(e=>e.event==='error'||e.pass===false))throw Error('Lesson check failed.');
    const marks=await page.evaluate(()=>ams.app.store.doc.elements.length);
    await page.screenshot({path:join(out,id+'.png')});
    if(id==='teach-tour') {
      const program=await page.evaluate(()=>ams.app.walkthroughs.draft);
      writeFileSync(join(out,'one-unbroken-line.json'),JSON.stringify(program));
    }
    await act('restore');
    if(await page.evaluate(()=>ams.app.store.doc.elements.length))throw Error('Restore failed.');
    await ctx.close();
    const frameList=frames.map(({time,file},i)=>'file '+file+'\noption framerate 1000\nduration '+(((frames[i+1]?.time??finish)-time)/1000).toFixed(3)).join('\n')+'\nfile '+frames.at(-1).file+'\noption framerate 1000\n';
    writeFileSync(join(work,'frames.ffconcat'),'ffconcat version 1.0\n'+frameList);
    const vtt=join(out,id+'.vtt');
    writeFileSync(vtt,'WEBVTT\n\n'+cues.map(({at,duration,say})=>timestamp(at)+' --> '+timestamp(at+duration)+'\n'+say+'\n').join('\n'));
    const mix=cues.map(({at},i)=>'['+(i+1)+':a]adelay='+at+':all=1[n'+i+'];').join('')+cues.map((_,i)=>'[n'+i+']').join('')+
      'amix=inputs='+cues.length+':normalize=0,loudnorm=I=-16:TP=-1.5:LRA=10,aresample=48000,apad=whole_dur='+((finish-t)/1000)+'[speech]';
    const file=join(out,id+'.mp4');
    console.log(id,'encoding',frames.length,'frames',timestamp(finish-t));
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',join(work,'frames.ffconcat'),...cues.flatMap(c=>['-i',c.path]),'-i',vtt,
      '-filter_complex',mix,'-map','0:v','-map','[speech]','-map',(cues.length+1)+':s','-vf','fps=30,scale=1920:1080:flags=lanczos,setsar=1',
      '-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','16','-c:a','aac','-b:a','160k','-c:s','mov_text','-metadata:s:s:0','language=eng',
      '-metadata','title='+wt.title,'-movflags','+faststart','-t',String((finish-t)/1000),file]);
    const duration=ms(file);
    if(Math.abs(duration-(finish-t))>500)throw Error('Exported duration mismatch.');
    writeFileSync(join(out,id+'-report.json'),JSON.stringify({id,voice,duration,frames:frames.length,marks,restored:true,trace,cues:cues.map(({path,...data})=>data)},null,2));
    rmSync(work,{recursive:true,force:true});
    console.log(file,duration/1000,'seconds');
  }
}finally{await browser.close();}
