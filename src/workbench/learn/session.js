import { LessonVoice, voices } from './voice.js';
import { createDocument } from '../../process/document.js';
import { slidesOf } from '../../process/boards.js';
import { buildLesson } from '../lessons.js';
import { uid, assess, MODES, ROLES } from './program.js';
import { focus, perform, wait } from './actions.js';

const RECOVERY = 'ams.lesson.recovery.v1';
const TRACE = 'ams.lesson.trace.v1';
export const read = (key, def = null) => { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full */ } };
const newAttempt = () => ({ id: uid(), commands: [] });
const prefs = { toolDefaults: 'ams_tool_defaults_v1', paint: 'ams_paint', brush: 'ams_brush_active', shapes: 'ams_shapes_v1', sculpt: 'ams_sculpt_v1', eraser: 'ams_eraser_v1' };

function view(app) {
  return { layout: app.layoutSnapshot(), tool: app.tool, stage: app.activeStageId, board: app.activeBoard, selected: [...app.canvas.selected],
    selectedBoard: app.canvas.selectedBoard, camera: { ...app.canvas.cam }, grid: { ...app.canvas.grid },
    options: structuredClone(Object.fromEntries(Object.keys(prefs).map(k => [k, app[k]]))),
    toolbars: app.floatingToolbars().map(t => [t.id, t.toolbar.shown]), userActions: app.userActions.visible,
    assistMode: app.assistMode, ui: { ...app.ui } };
}
function restoreView(app, v, full = true) {
  app.restoreLayout(structuredClone(v.layout));
  if (v.assistMode) app.setAssistMode?.(v.assistMode);
  app.setUI(v.ui);
  if (v.userActions !== app.userActions.visible) app.userActions.toggle();
  for (const [id, shown] of v.toolbars) {
    const t = app.floatingToolbars().find(t => t.id === id);
    if (t && t.toolbar.shown !== shown) t.toolbar.toggle();
  }
  for (const [k, value] of Object.entries(v.options)) {
    app[k] = structuredClone(value);
    if (value !== undefined) write(prefs[k], value);
  }
  app.canvas.setGrid(v.grid);
  app.setTool(v.tool);
  if (full) {
    app.canvas.selectBoard(v.selectedBoard || null);
    app.selectIds(v.selected);
    app.activeBoard = v.board;
    app.setActiveStage(v.stage);
    cancelAnimationFrame(app.canvas.camAnim);
    app.canvas.cam = { ...v.camera };
    app.canvas.saveCam();
  }
  app.syncInk();
  app.canvas.invalidate();
  app.renderChrome();
}
function evaluateCondition(step, app, state) {
  const pass = !!step.until(app, state);
  return { pass, message: step.outcome?.(state, pass) || step.waitLabel };
}
function snapshot(app, r) {
  return { doc: structuredClone(app.store.doc), view: view(app), scene: app.scenes.current.id,
    state: structuredClone(r.state), overlay:structuredClone(app.canvas.draft), reference: app.reference, draft: r.lessonDraft && structuredClone(r.lessonDraft) };
}
function reset(app, r, s) {
  if (app.scenes.current.id !== s.scene) throw Error('Return to the lesson scene before retrying.');
  app.player.close();
  app.canvas.draft = null;
  app.reference = s.reference;
  app.loadDocument(structuredClone(s.doc), 'Lesson checkpoint');
  restoreView(app, s.view);
  app.canvas.draft = structuredClone(s.overlay) || null;
  r.state = structuredClone(s.state);
  r.lessonDraft = s.draft && structuredClone(s.draft);
  // Simulation workers are live resources and cannot be stored in a checkpoint.
  return r.wt.afterReset?.(app,r.state,r);
}

export class LessonSession {
  constructor(app) {
    this.app = app;
    this.run = null;
    this.trace = read(TRACE);
    this.roles = { teacher: 'human', student: 'human' };
    this.voice = read('ams.lesson.voice', false);
    this.voiceName = read('ams.lesson.speaker','scribe');
    if (!Object.hasOwn(voices,this.voiceName) || this.voiceName==='off') this.voiceName='scribe';
    this.reader = new LessonVoice(app);
  }
  initialize() {
    this.app.on('command', id => { if (this.run?.attempt) this.run.attempt.commands.push(id); });
    this.app.on('tool-result', (name, args) => {
      if (this.run?.attempt && name === 'ams_command') this.run.attempt.commands.push(args.id);
    });
    window.addEventListener('keydown', e => {
      if (!this.run || e.key !== 'Escape' || document.querySelector('.wb-dialog,.wb-menu,.wb-palette-overlay')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      this.stop();
    }, true);
    const recovery = read(RECOVERY);
    if (recovery?.scene && this.app.scenes.all.some(s => s.id === recovery.scene) && recovery.owned.includes(this.app.scenes.current.id)) {
      this.run = { recovery, finished: true, wt: { title: recovery.title, steps: [] }, i: 0, message: 'An interrupted lesson was found.', roles: this.roles };
      this.showCard();
    }
  }
  get step() { return this.run?.wt.steps[this.run.i]; }
  get exercise() {
    return this.step?.continuePractice && this.run.mode==='show'
      ? this.run.wt.steps.slice(0,this.run.i).findLast(s=>s.check) || this.step : this.step;
  }
  get busy() { return !!this.run?.busy; }
  note(event, data = {}) {
    if (!this.run || !this.trace) return;
    this.trace.events.push({ step: this.run.i + 1, at: Date.now(), event, ...data });
    if (this.trace.events.length > 2000) this.trace.events.shift();
    write(TRACE, this.trace);
  }
  status() {
    const r = this.run;
    if (!r) return { status: 'idle', roles: this.roles };
    const s = this.step;
    return { status: r.finished ? 'finished' : r.error ? 'error' : r.approval ? 'approval' : r.paused ? 'paused' : r.busy ? 'performing' : r.waiting ? 'waiting' : 'playing',
      id: r.wt.id, title: r.wt.title, step: r.i + 1, steps: r.wt.steps.length, mode: r.mode, roles: r.roles,
      instruction: s?.say, choices: s?.choices, target: s?.target, check: s?.check?.kind === 'answer' ? { kind: 'answer' } : s?.check,
      feedback: r.message, error: r.error, result: r.result, submission: r.attempt?.submission, review:r.attempt?.review,
      revision: this.app.store.rev, attempt: r.attempt?.id, turn:r.turn, guided:r.mode!=='show',
      help: r.attempt?.help, pace: this.app.guide.pace, voice: this.voice, speaker:this.voiceName, speaking:r.voiceStatus };
  }
  setRoles({ teacher = this.roles.teacher, student = this.roles.student }) {
    if (![teacher, student].every(role => ROLES.includes(role))) throw Error('Choose human or ai.');
    if(this.run?.turn) throw Error('Stop the current turn before switching participants.');
    this.roles = { teacher, student };
    if (this.run) { this.run.roles = { ...this.roles }; this.note('roles', this.roles); }
    this.refresh();
    return this.status();
  }
  async start(id, options = {}) {
    await this.ready;
    const app = this.app, g = app.guide;
    const wt = typeof id === 'string' && (this.previewLesson?.id===id ? this.previewLesson : this.all().find(w => w.id === id));
    if (!wt) throw Error('Unknown lesson ' + id);
    if (this.run || this.starting) throw Error('Keep or restore the current lesson before starting another.');
    if (app.script.run || app.recorder.overdubbing || app.recorder.recording && app.recorder.take?.source !== 'agent') throw Error('Finish the recording or script first.');
    if (wt.selfDemo && this.draft) this.saveDraft();
    if (app.recorder.take?.source === 'agent') {
      this.starting=true;
      try { await app.recorder.stop(); } finally { this.starting=false; }
    }
    this.dismissWelcome();
    const mode = options.mode || (!wt.paper && wt.steps.some(s => s.until) ? 'guide' : 'show');
    if (!Object.hasOwn(MODES, mode)) throw Error('Choose show, guide or try.');
    if (options.roles) this.setRoles(options.roles);
    const recovery = { scene: app.scenes.current.id, title: wt.title, owned: [], view: view(app), pace: g.pace, enabled: g.enabled };
    const r = this.run = { wt, mode, roles: { ...this.roles }, i: 0, recovery, baselineRef: app.reference, state: { ids: {} },
      saved: new Map(), controller: new AbortController(), busy: true, trusted: !wt.user, manual: options.manual===true, pace: options.pace };
    this.trace = { format: 'artmost-lesson-run', version: 1, id: uid(), lesson: wt.id, roles: r.roles, mode, events: [] };
    this.note('start');
    g.enabled = true;
    if ([0, .5, 1, 2].includes(options.pace)) g.pace = options.pace;
    g.paceSel.value = String(g.pace);
    this.showCard();
    try {
      if (wt.baseline && wt.user && !wt.local) await this.authorize({ kind: 'baseline', title:wt.title });
      if (wt.referenceId) await app.lessonReference(wt.referenceId);
      r.controller.signal.throwIfAborted();
      if (wt.lessonId) {
        await buildLesson(app, wt.lessonId, {owner:r});
        if (wt.course) {
          const slides = slidesOf(app.store.doc);
          r.wt = { ...wt, steps: slides.map((b, i) => ({
            say: b.title || 'Slide ' + (i + 1), advance: 'continue', setup: [{ kind: 'goto', id: b.id }],
            hint: 'Use the live boards on this slide. Next takes you to the next slide.'
          })) };
        }
      } else {
        const doc = wt.paper ? createDocument(wt.paper) : wt.baseline || app.store.doc;
        const scene = await app.scenes.create({ doc: structuredClone(doc), title: wt.title },r);
        if (!scene) throw Error('The scene is busy. Try again.');
      }
      this.ownScene();
      r.controller.signal.throwIfAborted();
      if (wt.paper || wt.lessonId) {
        app.reference = null;
        app.setLayout({ collapse: ['left','bottom', 'right'] });
        app.canvas.setGrid({ show: 'off', snap: false });
        app.setViewMode('picture');
        app.setTool('select');
        app.canvas.resize();
        cancelAnimationFrame(app.canvas.camAnim);
        app.canvas.fit(85);
      }
      if (app.recorder.settings.autoWalkthroughs && !wt.selfDemo && !app.recorder.recording) {
        r.recording = app.recorder.start({ title: wt.title, source: 'walkthrough' });
      }
      r.busy = false;
      await this.enter(0);
    } catch (err) {
      r.busy = false;
      if (!r.controller.signal.aborted) {
        r.error = err.message; this.note('error');
        if (!r.recovery.owned.length) { r.finished=true; r.message=err.message; }
      }
      this.showCard();
    }
    return this.status();
  }
  ownScene() {
    const r = this.run;
    const id = this.app.scenes.current.id;
    if (id !== r.recovery.scene && !r.recovery.owned.includes(id)) r.recovery.owned.push(id);
    write(RECOVERY, r.recovery);
  }
  async gate(r) {
    while (r.paused && !r.controller.signal.aborted) await wait(50);
    r.controller.signal.throwIfAborted();
  }
  async delay(ms, r = this.run) {
    let left = ms * this.app.guide.pace;
    while (left > 0) { await this.gate(r); const t = performance.now(); await wait(Math.min(60,left)); left -= performance.now() - t; }
  }
  async authorize(action) {
    const r = this.run;
    const ok = await new Promise(resolve => {
      r.approval = { action, resolve };
      this.showCard();
    });
    r.approval = null;
    r.controller.signal.throwIfAborted();
    if (!ok) throw Error('Action declined. Skip this step or try again.');
  }
  async execute(actions) {
    for (const a of actions || []) await perform(this.app, a, this);
  }
  async enter(i, { rewind = false } = {}) {
    const r = this.run, app = this.app, g = app.guide;
    if (r.busy || r.finished) return;
    this.cancelTimer();
    if (r.wt.selfDemo && this.demo.active && (rewind || !r.wt.steps[i]?.capturing)) await this.demo.stop({ save:false }).catch(()=>{});
    app.canvas.draft = null; app.canvas.invalidate();
    if (i >= r.wt.steps.length) return this.stop(true);
    const s = r.wt.steps[i];
    r.stepStart=performance.now();
    const checkpoint=rewind && r.saved.get(i);
    const carry = s.continuePractice && r.mode==='show' && (checkpoint ? checkpoint.carry :
      {practice:r.practice,attempt:structuredClone(r.attempt),result:r.result});
    Object.assign(r, { i, busy: true, waiting: false, error: '', result: carry?.result || null, message: '', attempt: carry ? structuredClone(carry.attempt) : newAttempt(), collapsed: false });
    g.spot?.remove();
    this.note(rewind ? 'replay' : 'step');
    try {
      if (checkpoint) {
        await reset(app, r, checkpoint);
        if (checkpoint.capture) this.demo.restore(checkpoint.capture);
      }
      // Bound checkpoint memory for long courses. Each entry includes camera, tools and layout.
      const before = snapshot(app, r);
      if (carry) before.carry=carry;
      if (r.wt.selfDemo && this.demo.active) before.capture=this.demo.snapshot();
      r.saved.delete(i);
      r.saved.set(i, before);
      while (r.saved.size > 16) r.saved.delete(r.saved.keys().next().value);
      this.showCard();
      this.speak(s.say);
      if (!this.demo.active) app.emit('say', s.say, r.wt.title);
      if (s.layout) app.setLayout(s.layout);
      if (s.target && !s.lateTarget) await focus(app, s.target, { click: s.click === true, required: false });
      await this.gate(r);
      if (s.run) await s.run({ app, state: r.state, g, save: async () => r.recovery.scene, session: this, r });
      if (s.scriptCue) {
        r.scriptRun ||= { lesson: true, script: app.script.scripts.get(r.wt.id.slice(7)), hl: [], hosts:new Set() };
        app.script.run = r.scriptRun;
        try {
          if (rewind) {
            await app.script.resetBoards(r.scriptRun.script);
            await app.script.catchUp(r.scriptRun.script, i);
          }
          await app.script.performCue(s.scriptCue);
        } finally { app.script.run = null; app.script.overlay.press(null); }
      }
      await this.execute(s.setup);
      if (s.lateTarget) await focus(app, s.target);
      await this.gate(r);
      r.practice = carry?.practice || (s.check || s.until ? snapshot(app, r) : before);
      r.attempt.commands = [];
      const practicing = (s.check || s.until || s.advance === 'continue' || r.wt.script) && r.mode !== 'show';
      if (practicing) r.waiting = true;
      else if (s.watch && r.mode==='show') await s.watch(this);
      else {
        await this.execute(s.actions);
        if (s.do) await s.do(this);
        if (s.check || s.until) {
          if (!s.actions?.length && !s.do) r.waiting = true;
          else this.check('demonstration');
        }
      }
      if (r.mode === 'try' && r.waiting && !r.wt.study) r.collapsed = true;
      r.busy = false;
      r.rehearsing=false;
      if (r.controller.signal.aborted) return;
      this.showCard();
      if (!r.waiting && !r.error && !r.manual) this.schedule();
    } catch (e) { this.fail(r,e); }
  }
  fail(r,e) {
    r.busy = false;
    if (!r.controller.signal.aborted) { r.error = e.message || String(e); this.note('error'); this.showCard(); }
  }
  schedule() {
    const r = this.run, s = this.step;
    if (!s || r.finished || r.error) return;
    const pace=this.app.guide.pace;
    const reading = Math.max(2800, (s.say || '').split(/\s+/).length * 380)*pace;
    const spent = r.wt.paper ? performance.now()-r.stepStart : 0;
    r.remaining = Math.max(1100*pace,reading-spent,(s.hold || 0)*pace);
    this.tick();
  }
  tick() {
    const r = this.run;
    if (!r || r.finished || r.paused || r.waiting || r.busy || r.manual) return;
    if (r.remaining <= 0 && !r.speaking) { this.next(); return; }
    const t = performance.now();
    r.timer = setTimeout(() => { if (this.run === r) { r.remaining -= performance.now() - t; this.tick(); } }, 75);
  }
  cancelTimer() {
    if (!this.run) return;
    clearTimeout(this.run.timer);
    this.stopVoice();
  }
  stopVoice() {
    const r=this.run;
    r.speaking?.stop();
    r.speaking=null;
    r.voiceStatus='';
  }
  chooseVoice(name) {
    this.stopVoice();
    this.voice=name!=='off';
    if(this.voice)this.voiceName=name;
    write('ams.lesson.voice',this.voice);
    write('ams.lesson.speaker',this.voiceName);
    this.showCard();
    if(this.voice)this.speak(this.step?.say);
  }
  speak(text) {
    const r=this.run;
    if(!this.voice || !text || !this.app.guide.pace)return;
    const update=status=>{
      r.voiceStatus=status;
      const el=this.app.guide.controls.querySelector('[data-lesson-voice] option:checked');
      if(el)el.textContent=status || voices[this.voiceName];
    };
    r.speaking=this.reader.play(text,this.voiceName,r.paused,update,()=>{
      if(this.run===r){r.speaking=null;update('');}
    });
  }
  pause(on) {
    const r = this.run;
    if (!r || r.finished || r.paused === on) return;
    r.paused = on;
    if (this.app.script.run?.lesson) this.app.script.run.paused = on;
    if (on) { r.pausedAt=performance.now();clearTimeout(r.timer); r.speaking?.pause(true); }
    else { if (r.pausedAt) r.stepStart+=performance.now()-r.pausedAt; r.speaking?.pause(false); this.tick(); }
    this.note(on ? 'pause' : 'resume');
    this.showCard();
  }
  check(source = 'attempt') {
    const r = this.run, s = this.exercise;
    if (r.busy && source === 'attempt') throw Error('Wait for the demonstration to finish.');
    r.wt.flushEditor?.(this.app,r.state);
    const result = s.check ? assess(this.app, s.check, r.practice, r.attempt)
      : s.until ? evaluateCondition(s,this.app,r.state) : { pass: null, message: 'This step has no automatic check.' };
    const via = r.attempt.assisted ? 'assisted' : source;
    r.result = { ...result, via };
    r.message = (result.pass === true ? (via === 'assisted' ? 'Completed with help. ' : 'Matched. ') : result.pass === false ? 'Try again. ' : '') + result.message;
    if (source === 'demonstration' && result.pass !== true) r.waiting = true;
    this.note('assess', { via, pass: result.pass, kind: result.kind, by:r.roles.student, attempt:r.attempt.id });
    this.showCard();
    return r.result;
  }
  async help(action, rehearsal=false) {
    const r = this.run, s = this.exercise;
    if (!r || r.busy && !rehearsal || r.finished) return;
    r.collapsed = false;
    if (!rehearsal) { this.cancelTimer(); r.waiting=true; }
    this.note(action);
    r.attempt.help = action;
    if (action === 'hint') { r.message = s.hint || s.waitLabel || s.say; this.showCard(); return; }
    if (action === 'retry') {
      r.busy = true;
      try {
        await reset(this.app, r, r.practice);
        r.attempt = newAttempt(); r.result = null; r.error = ''; r.message = '';
      } catch (e) { return this.fail(r,e); }
      finally { r.busy = false; }
      this.showCard(); return;
    }
    if (!s.actions?.length && !s.do) { r.message = 'Awaiting a teacher demonstration.'; this.showCard(); return; }
    r.busy = true;
    if(!rehearsal) r.paused = false;
    let attempt, prior;
    try {
      r.wt.flushEditor?.(this.app,r.state);
      attempt = snapshot(this.app, r);
      prior = structuredClone(r.attempt);
      await reset(this.app, r, r.practice);
      r.attempt={ ...newAttempt(), assisted:true, help:action };
      this.showCard();
      await this.execute(s.actions);
      if (s.do) await s.do(this);
      if (action === 'show') {
        await this.delay(1400);
        await reset(this.app, r, attempt);
        r.attempt = {...prior,help:'show'};
        r.result = null;
        r.message = 'Your work is back. Try the step yourself.';
      } else this.check('assisted');
      r.busy = rehearsal; r.error = '';
      this.showCard();
    } catch (e) {
      // A failed demonstration must not replace the student's work with the practice baseline.
      if (attempt && prior && this.run === r && this.app.scenes.current.id === attempt.scene) {
        try { await reset(this.app,r,attempt); }
        catch (restoreError) { if (!r.controller.signal.aborted) e = restoreError; }
        r.attempt = prior;
      }
      if (rehearsal) throw e;
      this.fail(r,e);
    }
  }
  submit(text, by=this.run.roles.student) {
    const r=this.run;
    delete r.attempt.review;
    const response=String(text ?? r.attempt.answer ?? '').slice(0,2000);
    r.attempt.response='';
    r.attempt.submission={text:response,rev:this.app.store.rev,by};
    r.attempt.answer=response;
    if(by!=='example'){r.waiting=true; this.cancelTimer();}
    this.note('submit',{by,attempt:r.attempt.id});
    this.check(by==='example'?'demonstration':'attempt');
  }
  feedback(text,pass,by=this.run.roles.teacher) {
    const r=this.run;
    if(pass!=null && typeof pass!=='boolean') throw Error('Choose pass or try again.');
    if(!String(text||'').trim() && pass==null) throw Error('Add feedback first.');
    if(r.attempt.submission && this.app.store.rev!==r.attempt.submission.rev) throw Error('Work changed since submission. Submit the new attempt first.');
    r.attempt.response='';
    r.attempt.review={text:String(text||'').slice(0,2000),pass:pass??null,by,rev:this.app.store.rev};
    this.note('feedback',{pass:pass??null,by,attempt:r.attempt.id});
    r.message=r.attempt.review.text || (pass?'Passed.':'Try again.');
    if(this.step.check?.kind==='review') this.check();
    else this.showCard();
  }
  async next() {
    const r = this.run;
    if (r.busy || r.finished) return;
    if (r.waiting && this.step.required && !this.check().pass) return;
    if (r.waiting && !r.result?.pass && (this.step.check||this.step.until)) this.note('skip');
    if (r.waiting && r.result?.pass && !r.attempt.assisted) {
      const ids=this.step.actions?.flatMap(a=>a.addedIds || []) || [];
      const before = new Set(r.practice.doc.elements.map(e=>e.id));
      const added = this.app.store.doc.elements.filter(e=>!before.has(e.id));
      if(ids.length===added.length) ids.forEach((id,i)=>{r.state.ids[id]=added[i].id;});
    }
    this.step.leave?.(this);
    r.paused = false;
    await this.enter(r.i + 1);
  }
  async stop(completed = false) {
    const r = this.run, app = this.app;
    if (!r || r.finished || r.stopping) return;
    r.stopping = true;
    if (r.turn) this.app.tasks.pause(true);
    this.cancelTimer();
    r.controller.abort();
    r.approval?.resolve(false);
    app.guide.token = {};
    if (app.script.run?.lesson) app.script.run.aborted = true;
    while (r.busy) await wait(20);
    if (r.scriptRun) {
      app.script.clearHighlights(r.scriptRun);
      for (const el of r.scriptRun.hosts) el.querySelector(':scope > .sc-over')?.remove();
      app.script.overlay.clear();
    }
    if (r.recording && app.recorder.take === r.recording) await app.recorder.stop().catch(e => app.log(e.message,'error'));
    if (r.wt.selfDemo && this.demo.active) await this.demo.stop({ save: false }).catch(() => {});
    r.finished = true; r.error = ''; r.collapsed = false;
    r.message = completed ? 'Lesson complete.' : 'Lesson stopped.';
    if (completed && r.wt.selfDemo && r.lessonDraft) {
      if(this.draft) this.saveDraft();
      this.draft=structuredClone(r.lessonDraft); this.draftLocal=true; this.saveDraft();
    }
    this.note(completed ? 'complete' : 'stop');
    this.showCard();
  }
  async finish(keep) {
    const r = this.run, app = this.app, g = app.guide;
    if (!r || !r.finished || r.busy) return;
    r.busy = true;
    const rec = r.recovery;
    try {
      if (!keep) {
        if (!app.scenes.all.some(s => s.id === rec.scene)) throw Error('The original scene is missing.');
        await app.scenes.switchTo(rec.scene,r);
        if (app.scenes.current.id !== rec.scene) throw Error('Scene busy. Try again.');
        for (const id of rec.owned) if (id !== rec.scene && app.scenes.all.some(s => s.id === id)) await app.scenes.remove(id,r);
      }
      if ('baselineRef' in r) app.reference = r.baselineRef;
      restoreView(app, rec.view, !keep);
      if (keep) app.canvas.fit(60, app.activeBoard);
      await app.scenes.persist();
      app.saveDoc();
      this.note(keep ? 'keep' : 'restore');
      localStorage.removeItem(RECOVERY);
      g.enabled = rec.enabled; g.pace = rec.pace; g.paceSel.value = String(g.pace);
      g.spot?.remove(); g.card.classList.remove('learn-card','mini');g.layer.classList.remove('learn-layer');g.controls.removeAttribute('data-agent-private'); g.label = null;
      g.paceSel.hidden = false; g.text.hidden = false;
      g.card.querySelector('.wb-guide-head button').title='Hide until the next action';
      g.setControls(null); g.card.hidden = true; g.cursor.style.opacity = '0';
      g.card.removeAttribute('style');
      this.run = null;
      if (this.previewLesson?.id===r.wt.id) { this.previewLesson=null; this.open('teach'); }
      else this.refresh();
    } finally { r.busy = false; }
  }
}
