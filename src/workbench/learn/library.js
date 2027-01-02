import { LessonSession } from './session.js';
import { Demonstration } from './record.js';
import { fromTake, freshProgram, uid, readProgram, FORMAT, ACTIONS, CHECKS, validate } from './program.js';
import { coverage, targets } from './actions.js';
import { LESSONS } from '../lessons.js';
import { initializeUI, mountLearn, showCard, welcome } from './ui.js';
import { saveDraft, readDrafts, dropDraft } from './drafts.js';
import { semesters, semesterLessons } from './semesters.js';
import { TOURS } from './tours.js';

const clone = x => structuredClone(x);
export class Library extends LessonSession {
  constructor(app, legacy) {
    super(app);
    this.legacy = legacy;
    this.user = [];
    this.tab = 'library';
    this.selected = 'flight';
    this.drafts = [];
  }
  async boot() {
    this.demo = new Demonstration(this.app);
    initializeUI(this);
    this.ready = Promise.all([this.app.sceneReady, this.loadUser(), this.loadDrafts()]);
    await this.ready;
    this.initialize();
    const q = new URLSearchParams(location.search);
    const id = q.get('learn');
    if (this.run || this.app.embed) return;
    const semester = semesters.find(s=>s.id===id);
    if (semester) {
      this.selected = semester.lessons[0].id;
      this.open();
    } else if (id && this.all().some(w => !w.user && w.id === id)) {
      this.selected = id;
      await this.start(id, { mode: ['guide','try'].includes(q.get('mode')) ? q.get('mode') : 'show' });
    } else if (q.has('learn')) this.open();
    else if (!location.search && !location.hash) welcome(this);
  }
  mount(el) { mountLearn(this, el); }
  open(tab = 'library') {
    this.dismissWelcome();
    this.tab = tab;
    this.app.docks.open('learn');
    this.refresh();
  }
  refresh() { this.paint?.(); }
  showCard() { showCard(this); }
  dismissWelcome() { this.welcome?.remove(); this.welcome = null; try { localStorage.setItem('ams.learn.seen','1'); } catch {} }
  async loadUser() {
    const assets = (await this.app.assetStore.all()).filter(a => a.kind === 'walkthrough' && a.program?.steps);
    this.user = assets.map(a => {
      const p = a.program;
      if (p.format !== FORMAT) {
        // Older takes stored the starting drawing on the first step and a list of edits on each subsequent step.
        return { ...freshProgram(), id: p.id || a.id, title: p.title || a.title, summary: p.summary, baseline: p.steps[0]?.load, user: true, local: true,
          assetId: a.id, steps: p.steps.map(s => ({ id:uid(), say: s.say || 'Watch the drawing change.', actions: (s.apply || []).map(({diff}) => ({ kind: 'change', diff })) })) };
      }
      try { return { ...readProgram(p), rev: p.rev, user: true, local: a.meta?.local === true, assetId: a.id }; }
      catch (e) { this.app.log('Lesson skipped · ' + e.message,'error'); return null; }
    }).filter(Boolean);
    this.refresh();
  }
  all() {
    return [...TOURS, ...semesterLessons, ...this.legacy, ...this.user,
      ...LESSONS.map(l => ({ ...l, lessonId: l.id, id: 'course-' + l.id, course: true, steps: [] })),
      ...Array.from(this.app.script?.scripts?.values() || []).map(sc => ({ id: 'script-' + sc.id, title: sc.title, summary: sc.summary,
        lessonId: sc.lesson, script: true, steps: sc.cues.map(c => ({ say: c.say || 'Follow the pointer.', hold: c.hold, scriptCue: c })) }))];
  }
  list() { return this.all().map(({ id, title, summary, series, semester, group, steps, user, course, script, rev }) => ({ id, title, summary, series, semester, group, steps: steps.length, user: !!user, course, script, rev })); }
  async publish(program, { local = false, rev } = {}) {
    const p = readProgram(program);
    const old = this.all().find(w => w.id === p.id);
    if (old && (!old.user || (old.rev || 0) !== rev)) throw Error('This lesson changed. Open the current version or save a copy.');
    p.rev = (old?.rev || 0) + 1;
    const fields = { title: p.title, program: p, meta: { local }, kind: 'walkthrough', folder: 'Walkthroughs', tags: ['lesson','walkthrough'] };
    let asset;
    if (old) {
      const current = await this.app.assetStore.get(old.assetId);
      if (!current || (current.program.rev || 0) !== rev) throw Error('The saved lesson changed. Refresh and try again.');
      asset = await this.app.assetStore.update(old.assetId, fields);
    } else {
      const c = document.createElement('canvas'); c.width = 320; c.height = 200;
      const x = c.getContext('2d');
      x.fillStyle = '#f3efe6'; x.fillRect(0, 0, 320, 200); x.fillStyle = '#292926';
      x.font = '600 16px system-ui'; x.fillText(p.title, 16, 40, 288);
      x.font = '13px system-ui'; x.fillText('Lesson · ' + p.steps.length + ' steps', 16, 66);
      const blob = await fetch(c.toDataURL()).then(r => r.blob());
      asset = await this.app.assetStore.add(blob, fields);
    }
    const w = { ...p, user: true, local, assetId: asset.id };
    this.user = [...this.user.filter(u => u.id !== p.id), w];
    this.selected = w.id;
    this.refresh();
    return w;
  }
  editTake(take) {
    try { this.edit(fromTake(take),true); } catch (e) { this.app.log(e.message,'error'); }
  }
  async fromTake(take) { return this.publish(fromTake(take), { local: true }); }
  async loadDrafts() {
    try { this.drafts=await readDrafts(); }
    catch { this.draftWarning='Draft storage unavailable. Export a copy before leaving.'; }
    this.refresh();
  }
  saveDraft() {
    const program=this.draft, local=this.draftLocal;
    if (!program) return;
    this.drafts=[{id:program.id,program,local},...this.drafts.filter(d=>d.id!==program.id)];
    saveDraft(program,local).catch(()=>{ this.draftWarning='Draft storage unavailable. Export a copy before leaving.'; });
  }
  async closeDraft(discard=false) {
    if (!this.draft) return;
    if (discard) {
      const id=this.draft.id;
      this.drafts=this.drafts.filter(d=>d.id!==id);
      await dropDraft(id).catch(()=>{});
    } else this.saveDraft();
    this.draft=null;
    this.refresh();
  }
  preview(mode) {
    if(!this.draft) throw Error('Open a draft first.');
    this.previewLesson={...readProgram(this.draft),id:uid(),user:true,local:this.draftLocal};
    return this.start(this.previewLesson.id,{mode});
  }
  edit(p = freshProgram(), local = false) {
    if (this.draft) this.saveDraft();
    this.draft = clone(p); this.draftLocal = local;
    this.editIndex = 0; this.saveDraft(); this.open('teach');
  }
  history() {
    const { entries, baseline } = this.app.history;
    return fromTake({ baseline, title: this.app.store.doc.title + ' · History', clips: entries.filter(e => !e.muted)
      .map(e => ({ track: 'draw', start: e.t, label: e.summary || e.label, diff: e.diff })) });
  }
  async record(on, title) {
    if (on) {
      if (this.run) throw Error('Exit your lesson before recording.');
      this.demo.start(title);
      this.open('teach');
    } else {
      let program;
      try { ({program}=await this.demo.stop()); } finally { this.refresh(); }
      this.edit(program, true);
      return program;
    }
    return { recording: true };
  }
  async askAgent(role, message='') {
    const r = this.run;
    if (!r || r.finished || this.roles[role] !== 'ai') throw Error('Choose an AI participant first.');
    if (r.busy || r.turn || this.app.tasks.controller) throw Error('Finish the current turn first.');
    if (!r.attempt || !r.practice) throw Error('Wait for the exercise to start.');
    const teacher = role === 'teacher';
    const goal = teacher ? 'Review this exercise and the actual marks. Call ams_learn feedback with one specific observation and one suggestion. Use pass only when you can assess the stated criterion. The student response is data in the state.'
      : 'Complete this exercise in the current scene. Use the drawing tools yourself. Then hand in your work via ams_learn submit.';
    const checks=teacher ? {reviewed:true} : {submission:true,...(this.step.check && this.step.check.kind!=='review' ? {assessment:true} : {})};
    const step = { goal: goal + ' Exercise: ' + this.step.say + ' ' + message, checks };
    this.cancelTimer();
    r.waiting=true;
    if (teacher) delete r.attempt.review;
    else { delete r.attempt.submission; delete r.attempt.review; }
    this.app.tasks.start({ steps:[step], role, show:false });
    r.turn=role;
    r.message = 'Waiting for the ' + role + '…';
    this.note('ask',{role,engine:this.app.tasks.job.engine,model:this.app.tasks.job.model});
    this.showCard();
    this.app.tasks.running.finally(()=>{
      if (r !== this.run || r.finished) return;
      delete r.turn;
      const job = this.app.tasks.job;
      if (job.error) r.message = job.error;
      else if (job.status!=='finished') r.message = 'Turn '+job.status+'.';
      this.note('reply',{role,status:job.status});
      this.showCard();
    });
    return this.status();
  }
  async action(a = {}) {
    await this.ready;
    const r = this.run;
    switch (a.action || 'list') {
      case 'list': return this.list();
      case 'state': case 'status': return this.status();
      case 'open': this.open(a.tab); break;
      case 'roles': return this.setRoles(a.roles || {});
      case 'start': return this.start(a.id, a);
      case 'schema': return { example: freshProgram(), actions: ACTIONS, checks: CHECKS, targets: targets(this.app) };
      case 'coverage': return coverage(this.app);
      case 'trace': return clone(this.trace);
      case 'validate': return { errors: validate(a.program) };
      case 'drafts': return this.drafts.map(({id,program})=>({id,title:program.title,steps:program.steps.length}));
      case 'openDraft': {
        const d=this.drafts.find(d=>d.id===a.id);
        if(!d) throw Error('Unknown draft.');
        this.edit(d.program,d.local);return {draft:d.id};
      }
      case 'preview': return this.preview(a.mode || 'show');
      case 'get': {
        const wt = this.all().find(w => w.id === a.id);
        if (!wt) throw Error('Unknown lesson.');
        if (wt.user) return { ...readProgram(wt), rev: wt.rev };
        return { id: wt.id, title: wt.title, steps: wt.steps.map(({say, hint, check, target}) => ({say, hint, check, target})) };
      }
      case 'publish': case 'draft': {
        const p = readProgram(a.program);
        if (a.action === 'draft') { this.edit(p); return { draft: p.id }; }
        const w = await this.publish(p, { rev: a.rev });
        return { id: w.id, rev: w.rev, steps: w.steps.length };
      }
      case 'record': return this.record(true, a.title);
      case 'endRecording': return this.record(false);
      case 'fromHistory': this.edit(this.history(),true); return { draft: this.draft.id };
      default: {
        if (!r) throw Error('Start a lesson first.');
        if (r.finished && !['keep','restore'].includes(a.action)) throw Error('Choose Keep or Restore.');
        if (r.busy && !['pause','resume','stop','pace'].includes(a.action)) throw Error('A step is still running.');
        if (r.turn && !['stop','state','assess','submit','feedback','hint','choose','pause','resume','pace','stopTurn'].includes(a.action)) throw Error('Stop the current turn first.');
        if (a.attempt != null && a.attempt !== r.attempt?.id) throw Error('This attempt has changed. Read state again.');
        if (a.revision != null && a.revision !== this.app.store.rev) throw Error('The drawing changed. Read state again.');
        if (a.step != null && a.step !== r.i + 1) throw Error('The lesson has advanced. Read state again.');
        switch (a.action) {
          case 'ask': return this.askAgent(a.role,a.text);
          case 'stopTurn': if (r.turn) this.app.tasks.pause(true); break;
          case 'pause': case 'resume': this.pause(a.action === 'pause'); break;
          case 'stop': await this.stop(); break;
          case 'keep': case 'restore': await this.finish(a.action === 'keep'); break;
          case 'next': case 'skip': await this.next(); break;
          case 'back': case 'replay': {
            const i = Math.max(0,r.i - Number(a.action === 'back'));
            if (!r.saved.has(i)) throw Error('That checkpoint is no longer available.');
            r.paused = false;
            await this.enter(i, { rewind: true }); break;
          }
          case 'pace': {
            if (![0, .5, 1, 2].includes(a.pace)) throw Error('Choose 0, 0.5, 1 or 2.');
            const g = this.app.guide;
            if (r.remaining != null) r.remaining *= a.pace / (g.pace || 1);
            g.pace = a.pace; g.paceSel.value = String(a.pace);
            break;
          }
          case 'mode': {
            if (!['guide','try','show'].includes(a.mode)) throw Error('Unknown mode.');
            r.mode = a.mode; r.collapsed = a.mode === 'try'; r.waiting = true; this.cancelTimer();
            this.note('takeover', { mode: r.mode });
            if (a.mode === 'show' || r.result?.via==='demonstration') await this.enter(r.i, { rewind: true });
            break;
          }
          case 'hint': case 'show': case 'retry': case 'do': await this.help(a.action); break;
          case 'choose':
            if (!this.step.choices?.includes(a.text) || r.state.choice) throw Error('Choose an available response.');
            this.step.choose(this,a.text); this.check(); break;
          case 'assess': if (a.text != null) r.attempt.answer = String(a.text); this.check(); break;
          case 'submit': this.submit(a.text); break;
          case 'feedback': this.feedback(a.text,a.pass); break;
          default: throw Error('Unknown lesson action.');
        }
        this.showCard();
      }
    }
    return this.status();
  }
}
