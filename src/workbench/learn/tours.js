import { normalizeElement } from '../../process/document.js';
import { focus, perform } from './actions.js';

const paper = { width: 1200, height: 690, ground: '#f2e7d1' };
const ink = '#1c3441', rust = '#b84932';
const series = (n, fn) => Array.from({length:n},(_,i)=>fn(i/(n-1),i));
const wing = (x,y,w) => series(75,t => [x + w * t, y + w * (.16 * (1 - Math.abs(t*2-1)) - .145 * Math.abs(Math.sin(Math.PI*2*t)) - t*.09)]);
const ripple = (x,y,w) => series(65,t => [x + w*t,y + Math.sin(t*2*Math.PI)*w*.042]);
const stroke = (points, width = 10, color = ink, ms = 1300) => ({ kind:'gesture', tool:'line', board:'main', points, ms,
  style:{ role:'line',color,realize:{brush:'ink',params:{width,pressure:0,taper:.48}} } });
const lineCheck = { kind:'added',role:'line',value:1 };
const first = stroke(wing(485,238,185),13);
const second = stroke(wing(704,195,142),10);
const student = stroke(wing(476,235,290),16,ink,2100);

/** All of the scenery is editable Studio marks. Its seed stays fixed between viewings. */
function shore(app) {
  let seed = 332;
  const random = () => ((seed = (seed*16807) % 2147483647) / 2147483647);
  app.store.change('Evening on the water', d => {
    const add = (e,why) => d.elements.push(normalizeElement({ ...e, why, seed: Math.floor(random()*1e6), by:{ kind:'script',name:'Shore study' } },d.stages[0].id));
    const plane = (points,color,why) => add({role:'plane',points,color:'none',fill:color,path:'straight'},why);
    const line = (points,color,width,opacity=1) => add({ role:'line',points,color,opacity,realize:{brush:'ink',params:{width,taper:.45,pressure:0}} },'Light on water');
    plane(series(96,t=>[297+97*Math.cos(t*Math.PI*2),218+97*Math.sin(t*Math.PI*2)]),'#da603d','A late sun');
    for (const [x,y,w] of [[90,182,217],[216,187,143],[192,324,358],[180,328,208],[928,88,145]]) line(ripple(x,y,w).map(([x,z])=>[x,y+(z-y)*.12]),paper.ground,5);
    const ridge = (base,amp,freq,color,phase) => {
      const p = series(151,t=>[t*1200,base + amp*(Math.sin(t*freq+phase)+Math.sin(t*freq*2.7+phase)*.31+Math.sin(t*78)*.07)+random()*3]);
      plane([...p,[1200,480],[0,480]],color,'A ridge behind the shore');
    };
    ridge(350,34,9,'#dfb394',.6);
    ridge(390,37,8,'#9eaa9f',-2);
    ridge(417,24,12,'#5a7777',2);
    plane([[0,449],[1200,449],[1200,690],[0,690]],'#789796','Water');
    plane([[0,450],[1200,450],[1200,464],[400,456],[0,460]],'#c9ceb4','The horizon');
    for (let i=0;i<67;i++) {
      const y = 461+random()*227, w=14+random()*145;
      line(ripple(random()*(1200-w),y,w).map(([x,z])=>[x,y+(z-y)*.32]),random()>.5?'#dee0c0':'#294b5c',1+random()*3,.65);
    }
    for (let i=0;i<28;i++) {
      const w=20+random()*103;
      line([[288-w/2+random()*30,462+i*7],[285+w/2+random()*32,462+i*7+random()*4]],i%3?'#f5c893':'#e3794b',2+random()*5);
    }
    plane([[0,395],[130,439],[198,456],[155,462],[0,469]],ink,'Near bank');
    plane([[860,478],[1024,438],[1200,348],[1200,508],[1100,487]],ink,'Near bank');
    for (let i=0;i<33;i++) {
      const x=990+random()*196, y=457-(x-990)*.43, h=18+random()*91;
      plane([[x-10,y+8],[x-3,y-h*.55],[x-7,y-h*.46],[x,y-h],[x+9,y-h*.4],[x+4,y-h*.51],[x+13,y+6]],ink,'Pines');
    }
    for (let i=0;i<23;i++) {
      const x=20+random()*145, y=470+random()*130;
      line([[x,690],[x+8,y+80],[x-19+random()*54,y]],ink,3+random()*9);
    }
  });
}

function size(e) {
  if (!e?.points?.length) throw Error('Draw two lines first.');
  const xs = e.points.map(p=>p[0]), ys=e.points.map(p=>p[1]);
  const w=Math.max(...xs)-Math.min(...xs);
  if (w < 1) throw Error('Give each mark a little width.');
  return { x:Math.min(...xs), y:(Math.max(...ys)+Math.min(...ys))/2, w };
}
/** Fit the spacing, rise and change in scale of successive marks, in units of the previous span. */
export function fitRhythm(a,b) {
  const first = size(a), second = size(b);
  return { dx:(second.x-first.x)/first.w, dy:(second.y-first.y)/first.w, scale:second.w/first.w };
}
export function continueRhythm(e, fit) {
  const { x,y,w }=size(e);
  return e.points.map(([px,py])=>[x + w*fit.dx + (px-x)*fit.scale,y + w*fit.dy + (py-y)*fit.scale]);
}
function proposal(L, decision) {
  const r=L.run, app=L.app, bird=namedMark(app,r.state.second);
  const fit = r.state.fit;
  if (!fit) throw Error('Start with the two examples.');
  if (decision === 'reject') {
    app.canvas.draft = null; r.state.choice = decision; L.note('decision',{choice:decision}); app.canvas.invalidate(); return;
  }
  const model = decision === 'lower' ? { ...fit, dy: .035 } : fit;
  const points = continueRhythm(bird,model);
  if (decision === 'preview') {
    app.canvas.draft = normalizeElement({ ...bird, id:'draft',stage:'draft',points,color:rust,opacity:.95 },'draft');
    app.canvas.invalidate();
    return;
  }
  app.canvas.draft = null;
  const next = app.store.addElement({role:'line',points,color:ink,realize:{brush:'ink',params:{width:8,taper:.45,pressure:0}},
    why:'Fitted from two previous marks · '+decision, by:{kind:'model',name:'Spacing and scale'}});
  r.state.choice = decision;
  r.state.fit = fitRhythm(bird,next);
  L.note('decision',{ choice:decision, scale:r.state.fit.scale });
}
function newLine(L) {
  const old=new Set(L.run.practice.doc.elements.map(e=>e.id));
  return L.app.store.doc.elements.findLast(e=>!old.has(e.id) && e.role==='line' && !e.hidden && e.opacity!==0);
}
function remember(key) {
  return L=>{
    const line=newLine(L);
    if (line) L.run.state[key]=line.id;
  };
}
function namedMark(app,id) {
  const mark=app.store.doc.elements.find(e=>e.id===id);
  if(!mark) throw Error('The example was removed. Go back and draw it again.');
  return mark;
}
async function cue(L,guide,click=true) {
  L.showCard();
  const el=document.querySelector('[data-guide="learn:'+guide+'"]');
  if (!el) throw Error('Missing lesson control '+guide);
  el.scrollIntoView({block:'nearest'});
  await focus(L.app,el.getBoundingClientRect(),{click});
  await L.delay(450);
}
const flight = {
  id:'flight',title:'A flock from two lines', paper,
  summary:'About two minutes · Draw two birds, correct a prediction and carry their rhythm into the water.',
  steps:[
    { say:'What can a machine learn from just two strokes? This shore is made of editable marks. We’ll teach it how a flock recedes into the distance.',run:({app})=>{ shore(app);fitPaper(app); } },
    { say:'Choose Line. We’ll draw both wings without lifting the pen. Where the wings meet, let the line dip.', actions:[{kind:'tool',id:'line'}],check:{kind:'tool',value:'line'},hint:'Press 1 or choose the curved line in the toolbar.' },
    { say:'Draw the first bird in the open sky, to the right of the sun. Leave room on the right for the rest of the flock.', actions:[first],required:true,leave:remember('first'),check:lineCheck,hint:'Drag a shallow letter M in one continuous stroke. Show me will draw one and give the page back.' },
    { say:'Select the bird. Its timing, pressure and brush belong to the stroke. The same path can be drawn many ways.',run:({app,state})=>{ app.selectIds([state.first]); app.docks.open('properties'); fitPaper(app); },target:'panel:properties',click:false },
    { say:'Now draw a second bird, smaller and slightly higher. These two examples are the whole training set.',run:({app})=>{ app.selectIds([]);app.setLayout({collapse:['right']});fitPaper(app);app.setTool('line'); },actions:[second],required:true,leave:remember('second'),check:lineCheck,hint:'Draw another shallow M to the right of the first. Make its wings about three quarters as wide.' },
    { say:'The little model measures three things from your strokes. How far apart are they? How much higher? How much smaller?', run:({app,state,r})=>{
      const [a,b]=[namedMark(app,state.first),namedMark(app,state.second)];app.selectIds([]);
      state.fit=fitRhythm(a,b);
      r.message='Next span · '+Math.round(state.fit.scale*100)+'%   /   horizontal step · '+Math.round(state.fit.dx*100)+'% of a wing span';
    }},
    { say:'The red bird is a prediction. We can accept it, lower it, or leave it out. Let’s lower it so the flock turns toward the water.',run:({session})=>proposal(session,'preview'),
      choices:['accept','lower','reject'],choose:proposal,required:true,do: async L=>{
        await L.delay(4750);await cue(L,'choice-lower');proposal(L,'lower');L.app.guide.spot?.remove();
      },until:(_app,state)=>!!state.choice,waitLabel:'Choose what to do with the red bird.',outcome:state=>({accept:'Prediction accepted.',lower:'Lowered the bird and updated the rule.',reject:'Kept both examples.'}[state.choice]),hint:'Lower changes the rise. Accept keeps the measured spacing. Reject leaves the canvas as it was.' },
    { say:'Look at the direction of the flock. A change in height carries into the next birds. Rejecting the prediction leaves just the two examples.',run:async({app,state,session})=>{
      if(state.choice==='reject') {app.selectIds([]);return;}
      for(let i=0;i<2;i++) await perform(app,stroke(continueRhythm(app.store.doc.elements.at(-1),state.fit),6-i,ink,680),session);
    }},
    { say:'Can a rule learned in the sky work somewhere else? Draw a low wave in the water. We’ll keep the spacing and scale and change the subject.',actions:[stroke(ripple(418,523,148),10,'#ffe5a8')],required:true,leave:remember('wave'),check:lineCheck,hint:'Draw a shallow wave across the water, just to the right of the reflection.' },
    { say:'Watch the light recede across the lake. Every new wave starts from the one before it, using the intervals we taught with two birds.',run:async({app,state,session})=>{
      let wave=namedMark(app,state.wave);
      for(let i=0;i<5;i++) {
        await perform(app,stroke(continueRhythm(wave,state.fit),9-i,'#ffe5a8',450),session);
        wave=app.store.doc.elements.at(-1);
      }
      app.selectIds([]);
    }},
    { say:'History keeps each decision. Pick a mark to inspect it, or turn the sequence into a lesson for someone else.',run:({app})=>{app.docks.open('history');fitPaper(app);},target:'panel:history' },
    { say:'The drawing is yours to change. Keep it to try another rhythm, or restore the scene you came from.',run:({app})=>{app.setLayout({collapse:['bottom','right']});app.selectIds([]);app.setTool('select');fitPaper(app);} }
  ]
};
export function fitPaper(app) {
  const cv=app.canvas;
  cv.resize();
  const top=app.topbar.offsetHeight+28, bottom=Math.min(199,cv.h*.31);
  const z=Math.max(.05,Math.min((cv.w-50)/paper.width,(cv.h-top-bottom)/paper.height));
  cv.cam={z,x:(cv.w-paper.width*z)/2,y:top+Math.max(0,(cv.h-top-bottom-paper.height*z)/2)};
  cv.invalidate();
}
async function writeField(L,label,text) {
  const field=L.app.docks.panels.get('learn').body.querySelector('[aria-label="'+label+'"]');
  if(!field) throw Error('Open the '+label+' field to continue.');
  field.scrollIntoView({block:'nearest'});
  await focus(L.app,field.getBoundingClientRect(),{click:true});
  field.focus({preventScroll:true});
  const stride=L.app.guide.active?2:text.length;
  for(let end=0;end<text.length+stride;end+=stride) {
    await L.gate(L.run);
    field.value=text.slice(0,end);
    field.dispatchEvent(new Event('input',{bubbles:true}));
    await L.delay(45);
  }
  field.blur();
}
function practice({app,r,session}) {
  app.loadDocument(structuredClone(r.lessonDraft.baseline),'Start practice');
  app.setTool('line'); session.open('tutor'); fitPaper(app);
}
const replayBird=L=>L.execute(L.run.lessonDraft.steps[0].actions);
const teaching = {
  id:'teach-tour', title:'How to teach here', selfDemo:true, paper,
  summary:'Turn one stroke into a lesson. See what a hint, a demonstration and a teacher’s feedback each give the learner.',
  steps:[
    {say:'Can you teach someone to draw a bird without ever lifting the pen? Let’s make a lesson they can try right here on the water.',run:({app})=>{shore(app);fitPaper(app);}},
    {say:'Open Learn, then Teach. The teacher and student can each be human or AI. We’ll rehearse both parts, with no model calls.',run:({session,app})=>{session.open('teach');fitPaper(app);},target:'learn:tab-teach',lateTarget:true},
    {say:'Choose Record a lesson. The recorder keeps the starting drawing and follows your actions. You can use a pen or a mouse.',target:'learn:record',click:true,run:({app,session})=>{app.setTool('line');session.demo.start('One unbroken line');session.refresh();app.guide.spot?.remove();}},
    {say:'Start at one wingtip. Sweep up, dip down, and rise into the second wing. One stroke gives the learner something to follow.',capturing:true,actions:[student],target:'tool:line'},
    {say:'Stop and edit. That stroke is now a step in a draft. Look for the canvas gesture under Demonstration.',capturing:true,target:'learn:end',click:true,run:async({session,r,app})=>{
      const {program}=await session.demo.stop({save:false});app.guide.spot?.remove();
      const gesture=program.steps.find(s=>s.actions.some(a=>a.kind==='gesture'));
      if(!gesture) throw Error('The canvas gesture was not captured.');
      program.steps=[gesture]; program.summary='A one-stroke drawing exercise.';
      r.lessonDraft=program;session.editIndex=0;app.selectIds([]);session.refresh();fitPaper(app);
    }},
    {say:'Write an instruction and a hint. The check counts new lines. A viewer can tell whether those wings look ready to fly.',run:async({session,r})=>{
      await writeField(session,'Instruction','Draw two wings without lifting your pen.');
      await writeField(session,'Hint','Make a shallow M in one continuous stroke.');
      const step=r.lessonDraft.steps[0];
      step.check={...lineCheck,exact:true};step.advance='check';
      session.refresh();await cue(session,'rubric',false);
    }},
    {say:'Publish saves the lesson in this browser. Export makes a copy you can share. Let’s preview the exercise as a student first.',target:'learn:preview',click:true},
    {say:'The student gets the original sky. A hint suggests a movement. Show me draws the example once, then returns the student’s own work.',run:practice,
      hint:'Make a shallow M in one continuous stroke.',check:lineCheck,do:replayBird,watch:async L=>{
        await cue(L,'tutor-hint');await L.help('hint',true);await L.delay(1250);
        await cue(L,'tutor-show');await L.help('show',true);
      }},
    {say:'Do it for me keeps the example. The report records that help, so a teacher can tell how the student completed the step.',continuePractice:true,
      watch:async L=>{await cue(L,'tutor-do');await L.help('do',true);L.app.selectIds([]);}},
    {say:'Assess finds a new line. The student can still ask a question. Here’s a sample submission to the teacher.',continuePractice:true,
      watch:async L=>{
        await cue(L,'check');L.check('demonstration');await L.delay(500);
        const text='I used the example. How can I give this bird more lift?';
        await writeField(L,'Response or feedback',text);
        await cue(L,'submit');L.submit(text,'example');
      }},
    {say:'Here’s one possible reply. A teacher can suggest another attempt, pass the work, or leave a comment without a grade.',continuePractice:true,
      watch:async L=>{
        const text='The right wing already rises. Try lifting the left tip too and compare the two silhouettes.';
        await writeField(L,'Response or feedback',text);
        await cue(L,'tutor-feedback');L.feedback(text,null,'example');
      }},
    {say:'Open Report. We can see the hint, the demonstration, and the assisted attempt. A teacher can export this record and use it in a conversation.',run:({session})=>session.open('report'),target:'learn:tab-report',lateTarget:true},
    {say:'Now it’s yours. The draft stays under Teach. Change the hint, try drawing the bird yourself, or record a new lesson.',run:({app,session})=>{
      app.selectIds([]);session.open('teach');fitPaper(app);
    }}
  ]
};
// One independent exercise for each combination of human and AI participants.
const risingLine={
  id:'rising-line', title:'Which end is higher?', paper:{width:1000,height:900,ground:'#f4edda'},
  summary:'Draw a line, check its endpoints and explain what you see to a partner.',
  steps:[{
    say:'Draw a single straight line from [150,700] to [850,300]. Tell the teacher which end is higher.',
    hint:'The origin is at the top left. Smaller y values are higher. Try the line in one stroke.',
    check:{kind:'segment',from:[150,700],to:[850,300],tolerance:24},
    setup:[{kind:'tool',id:'line'}],
    actions:[stroke([[150,700],[850,300]],10)],
    required:true
  }]
};
export const TOURS=[flight,teaching,risingLine];
