import { h } from '../ui.js';
import { modelChooser } from '../modelChooser.js';
import { TASK_EXAMPLES,exampleText } from '../taskExamples.js';

export function mountTask(root, app) {
  const t=app.tasks;
  const message=h('div',{class:'wb-task-message',role:'status'});
  const input=h('textarea',{class:'wb-inline',rows:5,placeholder:'Describe the result, or put each step on a numbered line.', 'aria-label':'Task brief'});
  app.taskInput=input; app.taskMessage=message;
  const recent=h('select',{class:'wb-select','aria-label':'Recent tasks',title:'Tasks in this tab'});
  recent.onchange=()=>{if(recent.value) t.select(recent.value);};
  const show=h('input',{type:'checkbox',checked:true});
  const log=h('div',{class:'wb-task-log'});
  const bar=h('div',{class:'learn-row'});
  const chooser=modelChooser(app);
  const preset=h('details',{class:'wb-task-preset'});
  const match=()=>TASK_EXAMPLES.find(example=>input.value.trim()===exampleText(example));
  function describe(){
    const example=match();
    preset.hidden=!example;
    if(example) preset.replaceChildren(h('summary',{},'Check each step · '+example.steps.length+' steps'),
      ...example.steps.map((s,i)=>h('div',{class:'wb-task-item'},(i+1)+'. '+JSON.stringify(s.checks))));
  }
  input.addEventListener('input',describe);
  describe();
  const button=(title,fn,primary=false)=>h('button',{class:'wb-btn'+(primary?' primary':''),onclick:()=>{
    try { message.textContent=''; fn(); } catch(e) { message.textContent=e.message; }
  }},title);
  const examples=h('div',{class:'wb-task-examples'},h('div',{class:'learn-sub'},'Try a brief'),
    ...TASK_EXAMPLES.map(example=>{
      const b=button(example.title,()=>{
        input.value=exampleText(example);
        describe();
        input.focus();
        input.setSelectionRange(0,0);input.scrollTop=0;
      });
      b.title='Load this example to review before starting';
      return h('div',{class:'wb-task-example'},b,h('div',{class:'learn-copy'},example.summary));
    }));
  const start=()=>{
    const example=match();
    const goal=input.value.trim();
    const request=example?{steps:structuredClone(example.steps)}:goal.startsWith('[')?{steps:JSON.parse(goal)}:{goal};
    t.start({...request,show:show.checked});
    input.value=''; describe();
  };
  function draw() {
    const job=t.job;
    const active=!!t.controller;
    const resume=job && !job.role && job.status!=='stopped' && job.index<job.items.length && !active;
    bar.replaceChildren();
    show.disabled=recent.disabled=active;
    recent.hidden=!t.recent.length;
    recent.replaceChildren(...[job,...t.recent].filter(Boolean).map(j=>h('option',{value:j.id},j.items[0].goal.slice(0,72))));
    input.disabled=active;
    input.placeholder=resume ? 'Add guidance before resuming…' : 'Describe a result, or number the steps.';
    if (active) bar.append(button('Pause',()=>t.pause()),button('Stop',()=>t.pause(true)));
    else {
      if (resume) bar.append(button('Resume',()=>{t.resume(input.value);input.value='';describe();},true));
      bar.append(button(resume?'Start new':'Start task',start,!resume));
    }
    if (!job) { log.replaceChildren(examples); return; }
    const status=job.status==='finished' && job.items.some(i=>i.status==='review')?'Ready for review':job.status;
    log.replaceChildren(h('div',{class:'learn-sub'},status+' · '+ (job.model||job.engine)));
    if(job.items[0].context)log.append(h('div',{class:'learn-copy'},job.items[0].context));
    for (const item of job.items) {
      const line=h('div',{class:'wb-task-item'}, h('div',{},item.goal),
        h('span',{class:'learn-sub'},[item.status,item.attempts+(item.attempts===1?' turn':' turns'),item.calls.length+(item.calls.length===1?' edit':' edits')].join(' · ')));
      for(const c of item.evidence||[]) line.append(h('div',{class:c.pass?'wb-muted':'learn-warning'}, (c.pass?'✓ ':'○ ')+c.key+' · '+JSON.stringify(c.actual)+(c.pass?'':' → '+JSON.stringify(c.expected))));
      if(item.modelChecks) line.append(h('div',{class:'learn-sub'},'Checks suggested by model'));
      if(item.calls.length) line.append(h('details',{},h('summary',{},'Actions'),item.calls.map(c=>h('div',{},c.tool))));
      log.append(line);
    }
    if(active) log.scrollTop=log.scrollHeight;
    else if(!resume)log.append(examples);
    message.textContent=job.error || job.storageWarning || (job.status==='waiting'?'Waiting for a connected agent through ams_pending.':'');
  }
  input.onkeydown=e=>{if(e.key==='Enter' && (e.ctrlKey||e.metaKey)){e.preventDefault();if(match() && !t.controller)start();else bar.querySelector('button.primary')?.click();}};
  root.append(h('div',{class:'wb-task','data-agent-private':''},recent,log,message,preset,input,chooser,h('div',{class:'learn-row'},h('label',{class:'learn-row'},show,'Show actions'),h('span',{class:'learn-spacer'}),bar)));
  app.on('task',draw); draw();
}
