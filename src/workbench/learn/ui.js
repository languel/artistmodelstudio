import { semesters } from './semesters.js';
import { liveValues, rewriteControl } from '../../process/controls.js';
import { voices } from './voice.js';
import { h } from '../ui.js';
import { icon } from '../icons.js';
import { modelChooser } from '../modelChooser.js';
import { askConfirm } from '../dialog.js';
import { MODES, CHECKS, ACTIONS, fromTake, freshProgram, freshStep, uid, validate, readProgram } from './program.js';
import { coverage, targets } from './actions.js';
import './learn.css';

const row = (...nodes) => h('div', { class: 'learn-row' }, nodes);
const copy = (text, cls = '') => h('div', { class: 'learn-copy ' + cls }, text);
const sub = text => h('div', { class: 'learn-sub' }, text);
function btn(text, fn, { id, title, primary, disabled, glyph, cls = '' } = {}) {
  return h('button', { type: 'button', class: 'wb-btn ' + cls + (primary ? ' primary' : ''), title: title || text,
    'aria-label': title || text, 'data-guide': id && 'learn:' + id, disabled,
    onclick: async e => {
      const container=e.currentTarget.closest('[data-learn],.wb-guide-card');
      try { await fn(e); }
      catch (err) {
        const box = container || document.querySelector('.wb-guide-card:not([hidden])') || document.querySelector('.learn-panel');
        if (box) { box.querySelector('.learn-warning')?.remove(); box.prepend(copy(err.message,'learn-warning')); }
        console.error('Learn:', err.message);
      }
    } }, glyph ? h('span', { html: icon(glyph) }) : null, text);
}
const pick = (values, value, onchange, title) => h('select', { class: 'wb-select', title, 'aria-label': title,
  onchange: e => onchange(e.target.value) }, Object.entries(values).map(([v,t]) => h('option', { value:v, selected:value === v }, t)));
const field = (label, value, update, long = false) => h('label', { class: 'learn-field' }, sub(label),
  h(long ? 'textarea' : 'input', { class: 'wb-inline', 'aria-label': label, ...(long ? { rows: 3 } : { value: value ?? '' }), oninput: e => update(e.target.value) }, long ? (value || '') : null));
export function downloadLesson(p, name = 'lesson') {
  const url = URL.createObjectURL(new Blob([JSON.stringify(p,null,2)], { type: 'application/json' }));
  const a = h('a',{ href:url, download: name + '.json' }); a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function roleRow(L) {
  const role = (id, title) => h('label', { class:'learn-role' }, title, pick({ human:'Human', ai:'AI' }, L.roles[id], v => L.setRoles({ [id]:v }), title));
  return row(role('teacher','Teacher'),role('student','Student'));
}

export function initializeUI(L) {
  const app = L.app, g = app.guide;
  const close = g.card.querySelector('button');
  g.text.setAttribute('aria-live','polite');
  close.addEventListener('click', e => { if (L.run) { e.stopImmediatePropagation(); L.stop(); } }, true);
  g.paceSel.addEventListener('change', () => {
    if (L.run) { L.run.recovery.pace = g.pace; L.note('pace', { pace: g.pace }); }
  });
  g.card.firstChild.addEventListener('pointerdown', e => { if (L.run && !e.target.closest('button,select')) L.run.positioned = true; });
  new ResizeObserver(() => position(L)).observe(app.stageArea);
  // The learner can also change the setting in Code or use Undo. Retire
  // feedback for the old value as soon as the sketch source changes.
  app.store.subscribe(doc => {
    const r = L.run, control = r?.wt.study?.control;
    if (r?.wt.focusCircuit && !r.busy && !r.finished) {
      const host = app.physical.mounted.get(r.state.arduino);
      if (host) for (const el of g.controls.querySelectorAll('[data-sim-input]')) el.update(host.controls[el.dataset.simInput]);
    }
    if (!control || r.busy || r.finished || r.i<2) return;
    const menu = g.controls.querySelector('[data-guide="learn:experiment"]');
    if (menu && menu.value !== (liveValues(doc.artboard.code || '')[control[0]] ?? '')) {
      r.result = null;
      r.message = '';
      L.showCard();
    }
  });
}
function position(L) {
  const r = L.run, app = L.app;
  if (!r || r.positioned) return;
  const box = app.canvas.canvas.getBoundingClientRect();
  const x = box.width < 380 ? innerWidth / 2 : box.left + box.width / 2;
  Object.assign(app.guide.card.style, { left: x + 'px', bottom: Math.max(10, innerHeight - box.bottom + 14) + 'px',
    maxWidth: Math.max(310,box.width - 24) + 'px' });
}
export function showCard(L) {
  const r = L.run;
  if (!r) return;
  const g = L.app.guide, s = L.step;
  const button = (name, action, opts = {}) => btn(name, () => L.action({ action }), { id: action, ...opts });
  g.card.style.setProperty('--lesson-progress', (r.finished?100:100*(r.i+1)/Math.max(1,r.wt.steps.length))+'%');
  g.card.classList.add('learn-card'); g.layer.classList.add('learn-layer');
  g.card.classList.toggle('mini', !!r.collapsed);
  g.card.hidden = false; clearTimeout(g.hideTimer);
  g.card.querySelector('.wb-guide-head button').title = 'Exit lesson (Escape)';
  g.label = r.wt.title + (r.finished ? '' : ' · ' + (r.i + 1) + ' / ' + r.wt.steps.length);
  g.meta.textContent = g.label;
  g.paceSel.hidden = r.finished || !!r.collapsed;
  g.text.replaceChildren(r.collapsed ? '' : r.finished ? r.message : r.stopping ? 'Finishing this step…' : s?.say || 'Opening lesson…');
  g.text.hidden = !!r.collapsed;
  const extra = (t, cls = '') => g.text.append(copy(t, cls));
  const nodes = [];
  if (r.finished) {
    g.spot?.remove(); g.cursor.style.opacity = '0';
    const attempts = uniqueAttempts(L.trace);
    if (attempts.length) extra(attempts.filter(e => e.pass && e.via === 'attempt').length + ' checks passed independently · ' +
      attempts.filter(e => e.pass && e.via === 'assisted').length + ' with help', 'learn-feedback');
    nodes.push(button('Restore starting scene','restore',{ primary:true }),button('Keep lesson scene','keep'),btn('Report',() => L.open('report')));
  } else if (r.approval) {
    const a = r.approval.action;
    extra(a.kind === 'baseline' ? 'This lesson loads a scene that can contain runnable code. Only open it if you trust its author.' :
      'Review this recorded action before running it. ' + JSON.stringify(a).slice(0,300), 'learn-feedback');
    const approve = v => e => { if (e.isTrusted) r.approval?.resolve(v); };
    nodes.push(btn('Decline',approve(false)),btn('Allow once',approve(true),{primary:true}),button('Exit','stop'));
  } else if (r.collapsed) {
    nodes.push(btn('Help & assess', () => { r.collapsed = false; L.showCard(); }, { primary:true }),button('Exit','stop'));
  } else {
    if (r.error) extra(r.error,'learn-warning');
    else if (r.message) extra(r.message,'learn-feedback');
    if (s?.check?.kind === 'answer' && r.waiting) g.text.append(field('Your answer',r.attempt.answer, v => { r.attempt.answer = v; }));
    const practice = r.waiting && (s?.check || s?.until);
    if (practice && r.error && !r.busy && ['show','do'].includes(r.attempt.help)) {
      nodes.push(btn('Return to my work',()=>{
        r.error = ''; r.message = ''; r.result = null;
        L.showCard();
      },{id:'resume-practice',primary:true}));
    }
    if ((practice || r.busy) && s?.choices && !r.state.choice) nodes.push(row(...s.choices.map(choice =>
      btn(choice[0].toUpperCase() + choice.slice(1), () => L.action({action:'choose',text:choice}),{id:'choice-'+choice,disabled:r.busy}))));
    if (r.wt.study?.control && r.i >= 2 && !r.busy) {
      const [key,...options] = r.wt.study.control;
      const name = key.replace(/[A-Z]/g, c => ' '+c.toLowerCase());
      const value = liveValues(L.app.store.doc.artboard.code)[key];
      const menu = pick(Object.fromEntries(options.map(v=>[v,v])),value,next=>{
        r.wt.flushEditor(L.app,r.state);
        const code = rewriteControl(L.app.store.doc.artboard.code,key,next);
        L.app.store.updateBoard('main',{code});
        L.app.frames.ctl('main',code);
        if (L.app.activeBoard !== 'main') r.wt.focusStudy(L.app,r.state);
        r.message = '';
        r.result = null;
        L.showCard();
      }, name);
      menu.dataset.guide = 'learn:experiment';
      if (value === undefined) menu.selectedIndex = -1;
      menu.disabled = value === undefined || r.mode === 'show';
      nodes.push(row(sub(name[0].toUpperCase()+name.slice(1)),menu));
    }
    if (r.wt.focusCircuit && r.state.arduino && !r.busy && r.inputRow) {
      const host = L.app.physical.mounted.get(r.state.arduino);
      const inputs = row();
      if (host) {
        // A physical sensor already drives its bound input, e.g. the ball's proximity.
        const bound = new Set(host.workbench.physics?.sensors?.map(s=>s.bindControl));
        for (const part of host.diagram.parts.filter(p => !bound.has(p.id) && Object.hasOwn(host.controls,p.id))) {
          const input = r.inputRow(host,part,true);
          input.dataset.simInput = part.id;
          input.prepend(sub(part.label || part.id));
          const check = input.querySelector('[title="No echo"]');
          if (check) {
            const label = h('label',{class:'learn-sub'},'No echo');
            check.after(label);
            label.prepend(check);
          }
          // A checkbox changes the simulator on change, after the input event.
          // Updating it earlier would restore its previous value before the edit.
          const refresh = () => input.update(host.controls[part.id]);
          input.querySelector('input[type=range]')?.addEventListener('input',refresh);
          check?.addEventListener('change',refresh);
          inputs.append(input);
        }
      }
      if (inputs.childElementCount) nodes.push(inputs);
      const views = L.app.canvas.w < 1000
        ? [['Both','pair'],['Circuit','arduino'],['p5','p5'],['Arduino code','editor'],['p5 code','js']]
        : [['Circuit + p5','pair'],['Arduino code','editor'],['p5 code','js']];
      nodes.push(row(...views.map(([label,key]) => btn(label, () => r.wt.focusCircuit(L.app,r.state,key), {id:'sim-'+key})),
        btn('Run again', async () => {
          if (r.busy) return;
          L.cancelTimer();
          r.busy = true; r.waiting = true; r.result = null; r.message = ''; r.error = '';
          L.showCard();
          try {
            r.wt.focusCircuit(L.app,r.state);
            await r.wt.afterReset(L.app,r.state,r);
          } catch (e) { return L.fail(r,e); }
          finally { r.busy = false; }
          L.showCard();
        }, {id:'sim-run'})));
    }
    if (r.turn) nodes.push(button('Stop '+r.turn,'stopTurn'));
    if (practice && !r.busy && !r.error && !r.turn) {
      const solo = r.wt.study && r.mode === 'try' && !r.attempt.help;
      const actions = solo ? [button('Get help','hint')] : [button('Hint','hint')];
      if (!solo && (s.actions?.length || s.do)) actions.push(button('Show me','show',{title:'Watch once, then return to your work'}),button('Do it for me','do'));
      actions.push(button(s.check?.kind === 'review' ? 'Submit' : 'Assess',s.check?.kind === 'review' ? 'submit' : 'assess',{ primary: !r.result?.pass }));
      if (r.result) actions.push(button('Retry','retry'));
      actions.push(btn('Tutor', () => L.open('tutor'), { id:'tutor',title:'Ask for help or give feedback' }));
      nodes.push(row(...actions));
    }
    if (r.wt.focusStudy && r.state.editor && !r.busy) {
      const boards = [['Sketch','main'],['Code',r.state.editor]];
      if (r.state.notes && (r.state.separateBrief || L.app.canvas.w<860)) boards.push(['Brief',r.state.notes]);
      nodes.push(row(...boards.map(([label,id],i) => btn(label, () => {
        r.wt.focusStudy(L.app,r.state,id);
        L.showCard();
      }, {id:'study-'+i,cls:L.app.activeBoard===id ? 'on' : ''}))));
    }
    const choice=L.voice?L.voiceName:'off';
    const voice=pick({...voices,[choice]:r.voiceStatus || voices[choice]},choice,name=>L.chooseVoice(name),'Lesson voice');
    voice.dataset.lessonVoice='';
    voice.title='Scribe and Delia use Phonon (44 MB for new lines). Kokoro downloads about 90 MB. System uses on-device English voices only.';
    voice.disabled=!s?.say;
    const back = button('Back','back',{disabled:r.busy || !!r.turn || !r.saved.has(r.i-1)});
    const next = button(r.i + 1 >= r.wt.steps.length ? 'Done' : practice && !r.result?.pass && !s.required ? 'Skip' : 'Next','next',{ disabled:r.busy || !!r.turn,primary:!!r.result?.pass || !!r.waiting && !practice });
    nodes.push(row(back, button('Replay','replay',{disabled:r.busy || !!r.turn || !r.saved.has(r.i)}),
      !r.waiting && !r.error ? button(r.paused ? 'Resume' : 'Pause',r.paused ? 'resume' : 'pause') : null, next,
      h('span',{class:'learn-spacer'}), voice,
      r.mode === 'show' ? btn('Take over',() => L.action({action:'mode',mode:'guide'}),{ disabled:r.busy,id:'takeover' })
        : btn('Watch',() => L.action({action:'mode',mode:'show'}),{disabled:r.busy,title:'Watch the guide from this step'}),
      button('Exit','stop')));
  }
  g.setControls(nodes);
  g.controls.toggleAttribute('data-agent-private', !!r.approval);
  position(L);
  if (L.tab !== 'teach' || !L.draft || r.wt.selfDemo) L.refresh();
}

export function welcome(L) {
  const app = L.app;
  if (localStorage.getItem('ams.learn.seen') || app.store.doc.elements.length || app.store.doc.boards.length ||
      app.scenes.all.length !== 1 || localStorage.getItem('ams_process_doc_v1') || app.ui?.panels === false || app.presenting) return;
  const close = () => L.dismissWelcome();
  const start = id => { close(); return L.start(id); };
  L.welcome = h('section',{ class:'learn-welcome','data-learn':'', 'aria-label':'Welcome to Artmost' },
    row(sub('ARTMOST'), h('span',{class:'learn-spacer'}), btn('×', close,{title:'Dismiss'})),
    h('h2',{},'Start with a line'),
    copy('Draw freely, or follow a short lesson on the canvas.'),
    row(btn('Watch a drawing',() => start('flight'),{primary:true,id:'welcome'}),btn('Explore lessons',()=> L.open())),
    btn('How to teach here',() => start('teach-tour'),{cls:'learn-link'}));
  app.stageArea.append(L.welcome);
  app.canvas.canvas.addEventListener('pointerdown',close,{once:true});
  app.store.subscribe(() => { if (L.welcome) close(); });
  app.on('tool', () => { if (L.welcome) close(); });
}

function library(L, box) {
  if (L.run) {
    box.append(copy(L.run.wt.title),btn('Return to lesson',() => { L.run.collapsed=false; L.showCard(); }),btn('Open tutoring',()=>L.open('tutor')));
    return;
  }
  const list = L.list();
  const item = list.find(w => w.id === L.selected) || list[0];
  const semester = semesters.find(s=>s.id===item.semester);
  const study = semester?.lessons.find(w=>w.id===item.id)?.study;
  const select = (id, clear = true) => {
    L.selected = id;
    if (clear) L.query = '';
    L.refresh();
    box.closest('.wb-dock-content')?.scrollTo(0,0);
  };
  const search = h('input',{type:'search', class:'wb-inline',placeholder:study ? 'Find a class' : 'Find a lesson', 'aria-label':'Find a lesson',value:L.query || ''});
  const choices = h('div',{class:'learn-list'});
  const render = () => {
    choices.replaceChildren();
    const q = search.value.trim().toLowerCase();
    if (!semester) {
      const courses = semesters.filter(s=>s.title.toLowerCase().includes(q));
      if (courses.length) choices.append(sub('Semesters'));
      for (const s of courses) {
        choices.append(btn(s.title,()=>select(s.lessons[0].id),{id:s.id.split('-')[0],cls:'learn-item'}));
      }
    }
    let week;
    const groups = semesters.map(s=>[s.title, w=>w.semester===s.id]);
    for (const [label, filter] of semester ? [[semester.title, w => w.semester===semester.id]] : [
      ...(q ? groups : []),
      ['Start here', w => ['flight','teach-tour','tour'].includes(w.id)],
      ['Your lessons', w => w.user],
      ['Walkthroughs', w => !w.user && !w.script && !w.course && !w.series && !['flight','teach-tour','tour'].includes(w.id)],
      ['Live courses', w => w.course], ['Performed scripts',w => w.script]]) {
      const found = list.filter(w => filter(w) && [w.series,w.title,w.summary].join(' ').toLowerCase().includes(q));
      if (found.length) choices.append(sub(label));
      for (const w of found) {
        if (w.group && week !== w.group) {
          week = w.group;
          choices.append(sub(week));
        }
        const b = btn(w.title, () => select(w.id, false), {id:'choose-' + w.id, title:w.series ? w.title + ' · ' + w.summary : w.summary || w.title,cls:'learn-item' + (w.id === item.id ? ' on' : '')});
        choices.append(b);
      }
    }
    if (!choices.children.length) choices.append(copy('No matches.'));
  };
  search.oninput = () => { L.query = search.value; render(); };
  render();
  const modes = row(...Object.entries(MODES).map(([mode,name]) => btn(name, () => L.start(item.id,{mode}),
    {primary: !study?.circuit && mode === (study ? 'guide' : 'show'),id:mode})));
  const actions = row();
  if (item.user) actions.append(btn('Edit',() => { const w = L.user.find(w => w.id === item.id); L.edit(w,w.local); }),btn('Export',() => downloadLesson(readProgram(L.user.find(w=>w.id === item.id)))));
  else actions.append(btn('Copy link',async e => {
    const b = e.currentTarget, url = new URL(location.pathname,location.origin);
    url.searchParams.set('learn',item.id);
    if (study?.circuit) url.searchParams.set('mode','guide');
    await navigator.clipboard.writeText(url.href);
    b.textContent = 'Copied';
  },{cls:'learn-link'}));
  if (item.script) actions.append(btn('Film tools',() => L.app.script.play(item.id.slice(7)),{title:'Run the original script with its timeline and notes'}));
  let notes;
  if (study) {
    box.append(row(btn('‹ All lessons',()=>select('flight'),{id:'all-lessons',cls:'learn-link'}),sub(semester.short)));
  }
  if (study?.circuit) {
    actions.prepend(btn('Add simulation',async () => {
      const project = await L.app.physical.example(study.circuit);
      if (project) {
        L.app.frames.update();
        await L.app.physical.run(project.arduino.id);
      }
    },{id:'add-simulation',primary:true,title:'Add this circuit and its linked sketch to the current scene and run it'}));
  } else if (study) {
    const link = (label,href) => h('a',{href,target:'_blank',rel:'noopener',class:'learn-resource'},label);
    const week = semester.weeks[study.week - 1];
    notes = h('details',{}, h('summary',{},'Class plan'),copy(week.goal), week.reading && copy(week.reading), copy(week.discussion),
      study.example && link(...week.reference),
      study.demoCue && sub('Demo · '+study.demoTitle), study.demoCue && copy(study.demoCue),
      sub('Studio'),copy(study.studio),sub('Critique'),copy(study.critique),
      study.exit && sub('Exit question'), study.exit && copy(study.exit),copy(week.due));
    actions.append(study.example ? link('Portfolio example',study.example) : link('Lecture notes',week.reference[1]));
    if (study.demoLink) actions.append(link('Class demo',study.demoLink));
    const related = list.find(w=>w.id==='course-'+study.related);
    if (related) actions.append(btn('Also in Learn · '+related.title,()=>select(related.id),{cls:'learn-item',title:related.title}));
  }
  const buttons = study?.circuit ? [actions,modes] : [modes,actions];
  box.append(h('div',{class:'learn-intro'}, h('h3',{},item.title), copy(item.summary), ...buttons, notes),search,choices);
}

function teach(L, box) {
  if (L.demo.active) {
    box.append(row(h('i',{class:'learn-rec'}),copy('Recording actions')),btn('Stop & edit', () => L.record(false), { primary:true,id:'end' }));
    return;
  }
  const liveExample=L.run?.wt.selfDemo && !L.run.finished;
  const draft = liveExample ? L.run.lessonDraft : L.draft;
  if (L.draftWarning) box.append(copy(L.draftWarning,'learn-warning'));
  if (!draft) {
    const picker = h('input',{ type:'file', accept:'.json', hidden:true, onchange:async () => {
      try { const p = readProgram(JSON.parse(await picker.files[0].text())); p.id = uid(); L.edit(p); }
      catch(e) { box.append(copy(e.message,'learn-warning')); }
    } });
    box.append(roleRow(L),sub('Demonstrate'),btn('Record a lesson',() => L.record(true),{id:'record',primary:true}),
      row(btn('New lesson',()=> L.edit()),btn('Import JSON',()=> picker.click()),picker),
      sub('From the studio'),row(btn('Use History',()=> L.edit(L.history(),true),{disabled: !L.app.history.entries.length}),
        btn('Use open take',()=> L.edit(fromTake(L.app.player.take),true),{disabled:!L.app.player.take})),
      btn('How to teach here',()=> L.start('teach-tour'),{disabled:!!L.run}));
    if (L.drafts.length && !liveExample) box.append(sub('Resume draft'), ...L.drafts.map(d=>btn(d.program.title || 'Untitled',()=>L.edit(d.program,d.local),{cls:'learn-item'})));
    return;
  }
  const index = Math.min(L.editIndex || 0,draft.steps.length-1), s = draft.steps[index];
  const draftRow = row(btn('Publish',async () => {
    const w = await L.publish(draft,{ local:L.draftLocal, rev:draft.rev });
    await L.closeDraft(true); L.selected = w.id; L.open();
  },{primary:true, disabled:!!L.run, id:'publish',title:'Save this lesson in local Assets and Learn'}),
  btn('Export', () => downloadLesson(readProgram(draft))),
  btn('Preview',()=>L.preview('show'),{disabled:!!L.run,id:'preview'}),
  btn('Close',()=>L.closeDraft(),{disabled:!!L.run,title:'Close and keep this draft'}));
  const move = delta => {
    const to = index + delta; draft.steps.splice(index,1); draft.steps.splice(to,0,s);
    L.editIndex = to; L.refresh();
  };
  const checks = { '':'No check', ...CHECKS };
  const chooseCheck = kind => {
    if (!kind) { delete s.check;delete s.required; s.advance = 'continue'; }
    else { s.check = kind==='segment'?{kind,from:[100,400],to:[500,200],tolerance:12}:{ kind, value:['added','count','selected','boards'].includes(kind) ? 1 : '' }; s.advance='check'; }
    L.refresh();
  };
  const list = h('div',{class:'learn-steps'}, draft.steps.map((step,i)=>btn((i+1) + '  ' + (step.say || 'New step'), () => {
    L.editIndex = i; L.refresh();
  }, {cls:'learn-item'+ (index === i ? ' on' : '')})));
  box.append(draftRow,field('Lesson title',draft.title,v=>draft.title=v),field('Summary',draft.summary,v=>draft.summary=v),
    list, row(btn('+ Step',()=> { draft.steps.splice(index+1,0,freshStep()); L.editIndex=index+1; L.refresh(); }),
      btn('↑',()=>move(-1),{disabled: !index,title:'Move up'}),btn('↓',()=>move(1),{disabled:index === draft.steps.length-1,title:'Move down'}),
      btn('Remove',()=>{ draft.steps.splice(index,1); L.editIndex=Math.max(0,index-1); L.refresh(); },{disabled:draft.steps.length === 1})),
    field('Instruction',s.say,v=>{ s.say=v; list.children[index].textContent = (index+1)+'  '+v; },true),
    field('Hint',s.hint,v=>s.hint=v));
  const options = Object.fromEntries(['',...new Set([...targets(L.app), s.target].filter(Boolean))].map(x=>[x,x||'No pointer']));
  const rubric=pick(checks,s.check?.kind||'',chooseCheck,'Assess');rubric.dataset.guide='learn:rubric';
  box.append(row(pick(options,s.target||'',v=>s.target=v,'Point at'),rubric));
  if (s.check) {
    const k = s.check.kind;
    if(k==='segment') {
      for(const [key,title] of [['from','Start'],['to','End']])box.append(row(...['x','y'].map((axis,i)=>field(title+' '+axis,s.check[key][i],v=>s.check[key][i]=Number(v)))));
      box.append(field('Tolerance in board units',s.check.tolerance??12,v=>s.check.tolerance=Number(v)),field('Board',s.check.board||'main',v=>s.check.board=v));
    }
    if (!['changed','moved','resized','review','segment'].includes(k)) box.append(field('Expected result',s.check.value,v=>s.check.value=['added','count','selected','boards'].includes(k) ? Number(v) : v));
    if (['added','count'].includes(k)) box.append(pick({'':'Any mark',line:'Line',plane:'Plane',point:'Point',note:'Note'},s.check.role||'',v=>s.check.role=v,'Mark type'));
    if (k === 'added') box.append(pick({min:'At least',exact:'Exactly'},s.check.exact?'exact':'min',v=>s.check.exact=v==='exact','Match count'));
    box.append(pick({skip:'Allow skipping',required:'Require a pass'},s.required?'required':'skip',v=>s.required=v==='required','Progress'));
    if (k === 'control') box.append(field('Board',s.check.board,v=>s.check.board=v),field('Parameter',s.check.name,v=>s.check.name=v));
  } else box.append(pick({auto:'Advance automatically',continue:'Wait for Next'},s.advance,v=>s.advance=v,'Advance'));
  box.append(sub('Demonstration'));
  for (const [i,a] of (s.actions || []).entries()) box.append(row(copy(ACTIONS[a.kind] + ' · ' + (a.id || a.name || a.tool || a.ref?.label || a.board || 'recording')),
    btn('×',()=>{s.actions.splice(i,1);L.refresh();},{title:'Remove action'})));
  const add = a => { (s.actions ||= []).push(a); L.refresh(); };
  box.append(row(btn('+ Tool',()=>add({kind:'tool',id:L.app.tool}),{title:'Use the active tool'}),
    btn('+ Panel',()=>add({kind:'panel',id:s.target.slice(6)}),{disabled:!s.target?.startsWith('panel:'),title:'Open the target panel'}),
    btn('+ Selection',()=>add({kind:'select',indices:L.app.store.doc.elements.flatMap((m,i)=>L.app.canvas.selected.has(m.id)?[i]:[])}))));
  const json = h('textarea',{class:'wb-inline learn-json',rows:8, 'aria-label':'Edit step JSON'},JSON.stringify(s,null,2));
  box.append(h('details',{},h('summary',{},'Step JSON'),json,btn('Apply',()=>{
    const step = JSON.parse(json.value);
    const p = readProgram({ ...draft, steps:draft.steps.map((x,i)=>i===index ? step:x) });
    draft.steps[index] = p.steps[index]; L.draftLocal = false; L.refresh();
  })),btn('Check lesson',()=>{ const errors = validate(draft); box.append(copy(errors.join('\n') || 'Ready to publish.', errors.length?'learn-warning':'')); }));
  if(!liveExample) box.append(row(btn('Try as student',()=>L.preview('guide'),{disabled:!!L.run}),
    btn('Save a copy',()=>{ const p=structuredClone(draft);p.id=uid();delete p.rev;p.title+=' · Copy';L.edit(p,L.draftLocal); },{disabled:!!L.run}),
    btn('Discard',async()=>{if(await askConfirm('Discard this draft? Published lessons are kept.')) await L.closeDraft(true);},{disabled:!!L.run})));
  requestAnimationFrame(()=>{ list.scrollTop = Math.max(0,(index-1)*26); });
}

function tutor(L,box) {
  const r=L.run;
  if(!r?.turn) box.append(roleRow(L));
  if (!r || r.finished || !L.step) {
    box.append(btn('Choose a lesson',()=>L.open()),btn('Record a lesson',()=>L.open('teach')));
    return;
  }
  const example=r.wt.selfDemo && r.mode==='show';
  box.append(sub(example?'Example exercise':'Step '+(r.i+1)),copy(example && r.lessonDraft ? r.lessonDraft.steps[0].say : L.step.say));
  if (r.attempt?.help) box.append(copy('Help requested · '+({show:'Show me',do:'Do it for me',hint:'Hint'}[r.attempt.help] || r.attempt.help)));
  if (r.attempt?.submission) box.append(sub('Submitted · '+r.attempt.submission.by),copy(r.attempt.submission.text || 'Current scene'));
  if (r.attempt?.review) box.append(sub('Teacher · '+r.attempt.review.by),copy(r.attempt.review.text || (r.attempt.review.pass?'Passed':'Try again.')));
  if (r.message && r.message!==r.attempt?.review?.text) box.append(copy(r.message,'learn-feedback'));
  if(r.turn) {
    box.append(btn('Stop '+r.turn,()=>L.action({action:'stopTurn'})));
    return;
  }
  const blocked=r.busy || !r.attempt || !!r.error;
  const send=(action,pass)=>async()=>{
    const text=r.attempt.response;
    if(['submit','feedback'].includes(action)) r.attempt.response='';
    try { await L.action({action,text,pass,step:r.i+1}); }
    catch(e){ r.attempt.response=text;throw e; }
  };
  box.append(sub('Student'),row(btn('Hint',send('hint'),{id:'tutor-hint',disabled:blocked}),
    btn('Show me',send('show'),{id:'tutor-show',disabled:blocked}),btn('Do it for me',send('do'),{id:'tutor-do',disabled:blocked})),
    field('Response or feedback',r.attempt?.response || '',v=>{if(r.attempt)r.attempt.response=v;},true),
    row(btn('Submit work',send('submit'),{id:'submit',disabled:blocked}),btn('Assess',send('assess'),{id:'check',disabled:blocked})),
    sub('Teacher'),row(btn('Feedback',send('feedback'),{id:'tutor-feedback',disabled:blocked}),btn('Try again',send('feedback',false),{disabled:blocked}),btn('Pass',send('feedback',true),{disabled:blocked})));
  if (!example && (L.roles.teacher === 'ai' || L.roles.student === 'ai')) {
    L.tutorChooser ||= modelChooser(L.app);
    box.append(L.tutorChooser,
      row(...['student','teacher'].filter(role=>L.roles[role]==='ai').map(role=>
        btn('Ask '+role,()=>L.askAgent(role,r.attempt.response||''),{primary:true,disabled:blocked,id:'ask-'+role}))));
  }
}

function uniqueAttempts(trace) {
  const checked=trace?.events.filter(e=>e.event==='assess' && e.via!=='demonstration') || [];
  return [...new Map(checked.map(e=>[e.attempt||e.at,e])).values()];
}
function report(L, box) {
  if (L.trace) {
    box.append(row(sub('Last run'),btn('Export report',()=>downloadLesson(L.trace,'lesson-run'))));
    const attempts=uniqueAttempts(L.trace);
    if(attempts.length) box.append(copy(attempts.filter(e=>e.via==='attempt' && e.pass).length+' independent · '+attempts.filter(e=>e.via==='assisted' && e.pass).length+' assisted'));
    const trace = h('div',{class:'learn-steps learn-trace'});
    for (const e of L.trace.events) trace.append(copy([e.step,e.event,e.kind,e.via,e.pass===true?'passed':e.pass===false?'retry':''].filter(Boolean).join(' · ')));
    box.append(trace);requestAnimationFrame(()=>{trace.scrollTop=trace.scrollHeight;});
  }
  const c = coverage(L.app);
  box.append(sub('Automation coverage'),copy(c.named + ' of ' + c.visible + ' visible controls have a unique address.'),
    copy(c.commands + ' commands · ' + c.studioTools + ' Studio tools'),
    copy('This counts available targets. Execution results appear in the run report.'),
    row(btn('Refresh',()=>L.refresh()), btn('Export coverage',()=>downloadLesson(c,'automation-coverage'))),
    h('details',{},h('summary',{},c.gaps.length+' unavailable or ambiguous controls'),c.gaps.map(g=>copy(g.reason+' · '+(g.guide||g.label||g.role)))),
    sub('Manual steps'),...c.manual.map(t=>copy(t)));
}
export function mountLearn(L, root) {
  const box = h('div',{class:'learn-panel','data-learn':''});
  root.append(box);
  const save=()=>{ if(L.tab==='teach' && !L.run?.wt.selfDemo && L.draft) L.saveDraft(); };
  box.addEventListener('input',save);
  box.addEventListener('change',save);
  box.addEventListener('click',()=>queueMicrotask(save));
  L.paint = () => {
    const views = { library,teach,tutor,report };
    box.replaceChildren(h('nav',{class:'learn-tabs','aria-label':'Learning'},
      ...Object.entries({library:'Learn',teach:'Teach',tutor:'Tutor',report:'Report'}).map(([id,title]) =>
        btn(title, () => L.open(id), {id:'tab-'+id,cls:L.tab===id?'on':''}))));
    (Object.hasOwn(views,L.tab) ? views[L.tab] : library)(L,box);
  };
  L.paint();
}
