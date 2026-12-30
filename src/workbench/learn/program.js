/** The portable lesson format is data. It never evaluates an expression from a teacher. */
import { segmentCheck } from './geometry.js';
export const FORMAT = 'artmost-lesson';
export const VERSION = 1;
export const uid = () => 'lesson-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
export const MODES = { show: 'Show me', guide: 'Guide me', try: 'Try it myself' };
export const ROLES = ['human', 'ai'];
export const CHECKS = {
  added: 'New marks', count: 'Total marks', selected: 'Selected marks', tool: 'Active tool', panel: 'Open panel',
  board: 'Active board', boards: 'Number of boards', brush: 'Brush on last mark', color: 'Color on last mark',
  segment: 'Straight line', moved: 'Moved a mark', resized: 'Resized a mark', code: 'Board code contains', control: 'Sketch control',
  changed: 'Changed drawing', command: 'Ran command', answer: 'Written response', review: 'Teacher review'
};
export const ACTIONS = {
  tool: 'Choose tool', panel: 'Open panel', goto: 'Go to board', gesture: 'Canvas gesture', select: 'Select marks',
  view: 'Camera', command: 'Run command', call: 'Studio tool', control: 'Interface control', sketch: 'Sketch gesture',
  set: 'Sketch parameter', point: 'Point', wait: 'Wait', change: 'Replay edit'
};
export const freshStep = () => ({ id: uid(), say: '', hint: '', actions: [], advance: 'continue' });
export const freshProgram = (title = 'New lesson') => ({ format: FORMAT, version: VERSION, id: uid(), title, summary: '', steps: [freshStep()] });
const finite = Number.isFinite;
const record = v => v && typeof v === 'object' && !Array.isArray(v);
const text = v => typeof v === 'string' && v.trim().length && v.length <= 4000;
const path = p => Array.isArray(p) && p.length > 0 && p.length <= 2048 && p.every(a => Array.isArray(a) && a.length >= 2 && a.length <= 4 && a.every(finite));
const nonnegative = v => Number.isInteger(v) && v >= 0;
export function actionProblem(a) {
  if (!record(a) || !Object.hasOwn(ACTIONS, a.kind)) return 'Choose an action.';
  switch (a.kind) {
    case 'gesture': case 'sketch':
      if(a.kind==='sketch' && a.input==='key') {
        if(!text(a.key) || !text(a.board)) return 'Name the sketch and key.';
        break;
      }
      if (!path(a.points)) return 'Supply 1–2048 points as [x, y] pairs.';
      if (a.kind === 'sketch' && !text(a.board)) return 'Name the sketch.';
      if (a.ms != null && (!finite(a.ms) || a.ms < 0 || a.ms > 60000)) return 'Duration must be 0–60000 ms.';
      break;
    case 'select': if (!Array.isArray(a.indices) || !a.indices.every(nonnegative)) return 'Supply mark indices.'; break;
    case 'view': if (![a.x, a.y, a.z].every(finite) || a.z <= 0) return 'Supply a camera position and zoom.'; break;
    case 'call':
      if (!/^ams_[a-z_]+$/.test(a.name) || !record(a.args) || /^ams_(task|learn|walkthrough|answer|pending|pi|sessions|record|act|controls|decision_answer|scene|assets|requests)$/.test(a.name)) return 'Choose a supported Studio tool and arguments.';
      break;
    case 'control': if (!record(a.ref) || !(text(a.ref.guide) || text(a.ref.label)) || !['click','context','hover','set','key','focus','drag','drop','scroll','double'].includes(a.action)) return 'Choose a named interface control.';
      if(a.action==='drop' && (!record(a.to) || !(text(a.to.guide)||text(a.to.label)))) return 'Choose a drop target.';
      if(a.action==='drag' && !path(a.points)) return 'Record a drag path.';
      break;
    case 'set': if (!text(a.on) || !text(a.name) || !['number','string','boolean'].includes(typeof a.value) && !Array.isArray(a.value)) return 'Supply a sketch, parameter and value.'; break;
    case 'wait': if (!finite(a.ms) || a.ms < 0 || a.ms > 60000) return 'Wait must be 0–60000 ms.'; break;
    case 'change': if (!record(a.diff)) return 'Missing recorded edit.'; break;
    default: if (!text(a.id)) return 'Name the target.';
  }
}
export function validate(p) {
  const errors = [];
  if (p?.format !== FORMAT || p.version !== VERSION || !text(p.id) || !text(p.title)) errors.push('Give this lesson a title and a valid id and version.');
  if (!Array.isArray(p?.steps) || !p.steps.length || p.steps.length > 500) return [...errors, 'A lesson needs 1–500 steps.'];
  if (p.summary != null && typeof p.summary !== 'string') errors.push('Use plain text for the summary.');
  const seen = new Set();
  for (const [i, s] of p.steps.entries()) {
    const err = message => errors.push('Step ' + (i + 1) + ' · ' + message);
    if (!record(s) || !text(s.id) || seen.has(s.id)) { err('Give each step a unique id.'); continue; }
    seen.add(s.id);
    if (!text(s.say)) err('Write the instruction.');
    if (s.target && (!text(s.target) || !/^[\w.-]+(:[^<>\n]{1,160})?$/.test(s.target))) err('Use a named target.');
    if (s.hold != null && (!finite(s.hold) || s.hold < 0 || s.hold > 60000)) err('Hold must be 0–60000 ms.');
    if (s.advance && !['auto','continue','check'].includes(s.advance)) err('Choose how to advance.');
    if ((s.advance === 'check' || s.required) && !s.check) err('Choose a check.');
    if (s.check) {
      const { kind, value } = s.check;
      if (!Object.hasOwn(CHECKS, kind)) err('Unknown check.');
      else if (kind==='segment') {
        const {from,to,tolerance=12}=s.check;
        if (![from,to].every(a=>Array.isArray(a)&&a.length===2&&a.every(finite)) || (from[0]===to[0]&&from[1]===to[1]) || !finite(tolerance) || tolerance<0) err('Give two different endpoints and a nonnegative tolerance.');
      }
      else if(kind==='control') {
        if(!finite(value)&&typeof value!=='boolean'&&!text(value))err('Supply the expected control value.');
      }
      else if (['added','count','selected','boards'].includes(kind) ? !nonnegative(value) : !['changed','moved','resized','review'].includes(kind) && !text(value)) err('Supply the expected result.');
      if (kind === 'control' && (!text(s.check.board) || !text(s.check.name))) err('Name the board and parameter.');
      if (!text(s.hint)) err('Give the learner a hint.');
    }
    for (const list of [s.actions ?? [], s.setup ?? []]) {
      if (!Array.isArray(list) || list.length > 100) { err('Use up to 100 actions per step.'); continue; }
      for (const a of list) { const problem = actionProblem(a); if (problem) err(problem); }
    }
  }
  return errors;
}

export function readProgram(raw) {
  const p = JSON.parse(JSON.stringify(raw), (k, v) => {
    if (['__proto__', 'prototype', 'constructor'].includes(k)) throw Error('Unsupported field in lesson.');
    return v;
  });
  const errors = validate(p);
  if (errors.length) throw Error(errors.join('\n'));
  // Only bundled steps have methods. In particular, never accept legacy load/apply or recovery fields here.
  return { format: FORMAT, version: VERSION, id: p.id, title: p.title, summary: p.summary || '',
    ...(p.baseline ? { baseline: p.baseline } : {}),
    steps: p.steps.map(({ id, say, hint, target, check, hold, advance, required, actions, setup }) =>
      ({ id, say, hint: String(hint || ''), target, check, hold, advance, ...(required===true?{required}:{}),actions: actions || [], setup: setup || [] })) };
}

function extent(mark) {
  const p = mark.points || [];
  if (!p.length) return [];
  const x = p.map(q => q[0]), y = p.map(q => q[1]);
  const l = Math.min(...x), t = Math.min(...y), r = Math.max(...x), b = Math.max(...y);
  return [(l + r) / 2, (t + b) / 2, r - l, b - t];
}
export function assess(app, rule, before, attempt = {}) {
  const { kind, value, role } = rule;
  const doc = app.store.doc, es = doc.elements, last = es.at(-1);
  const initial = before.doc.elements;
  const board = doc.boards.find(b => b.id === app.activeBoard) || doc.artboard;
  let actual, pass, expected = value;
  switch (kind) {
    case 'segment': return segmentCheck(rule,doc,initial);
    case 'added': {
      const ids = new Set(initial.map(e => e.id));
      actual = es.filter(e => !ids.has(e.id) && (!role || e.role === role) && !e.hidden && e.opacity !== 0).length;
      expected = (rule.exact?'exactly ':'at least ') + value + (role ? ' of type ' + role : '');
      pass = rule.exact ? actual===value : actual >= value; break;
    }
    case 'count': actual = es.filter(e => !role || e.role === role).length; break;
    case 'selected': actual = app.canvas.selected.size; break;
    case 'tool': actual = app.tool; break;
    case 'panel': {
      const s = app.docks.state, p = s.panels[value];
      actual = p?.open && (p.placement === 'floating' ? !p.min : !s.collapsed[p.placement] && s.active[p.placement] === value) ? value : 'closed';
      break;
    }
    case 'board': actual = app.activeBoard === value ? value : board.title; break;
    case 'boards': actual = doc.boards.length + 1; break;
    case 'brush': actual = last?.realize?.brush; break;
    case 'color': actual = last?.color; break;
    case 'moved': case 'resized': {
      const at = kind === 'moved' ? 0 : 2, originals = new Map(initial.map(e => [e.id, e]));
      const delta = es.some(e => {
        const prev = originals.get(e.id);
        if (!prev) return false;
        const a = extent(e), b = extent(prev);
        return Math.hypot(a[at] - b[at], a[at + 1] - b[at + 1]) > 0.5;
      });
      actual = delta; expected = true; break;
    }
    case 'changed': actual = JSON.stringify(doc) !== JSON.stringify(before.doc); expected = true; break;
    case 'code': actual = Boolean(board.code?.includes(value)); expected = true; break;
    case 'control': {
      const b = rule.board==='main' ? {id:'main'} : doc.boards.find(b => b.id === rule.board || b.title === rule.board);
      actual = b && (app.frames?.getCtl?.(b.id,rule.name) ?? b.controls?.[rule.name]); break;
    }
    case 'command': actual = attempt.commands?.includes(value) ? value : 'not observed'; break;
    case 'answer': actual = attempt.answer?.trim().toLowerCase() === value.trim().toLowerCase(); expected = true; break;
    case 'review': return { pass: attempt.review?.pass ?? null, message: attempt.review?.text || 'Submit your work for teacher feedback.', kind };
    default: throw Error('Unknown check.');
  }
  pass ??= String(actual) === String(expected) && actual != null;
  return { kind, pass, actual: actual ?? null, expected, message: CHECKS[kind] + ' · ' + (actual ?? 'none') + (pass ? ' ✓' : ' · looking for ' + expected) };
}

/** Keep recorded operations when available. Never both execute an operation and apply its resulting diff. */
export function fromTake(take) {
  const p = freshProgram(take.title || 'Recorded lesson');
  p.baseline = structuredClone(take.baseline);
  p.steps = [];
  const clips = [...take.clips].sort((a,b) => a.start - b.start || (a.seq || 0) - (b.seq || 0));
  const operations = new Set(clips.filter(c => c.operation).map(c => c.id));
  let narration = '';
  const append = (say, action, check, target) => {
    const s = freshStep();
    Object.assign(s, { say: narration || say, actions: action ? [structuredClone(action)] : [], target, advance: check ? 'check' : 'auto' });
    if (check) { s.check = check; s.hint = say; }
    p.steps.push(s); narration = '';
  };
  for (const c of clips) {
    if (c.track === 'say' || c.track === 'title') { if (narration) append(narration); narration = c.text; continue; }
    if (c.operation) {
      const a = c.operation;
      append(c.label || ACTIONS[a.kind], a, c.check, c.target);
    } else if (c.track === 'draw' && !operations.has(c.performed)) {
      append(c.label || 'Replay this edit', { kind: 'change', diff: c.diff });
    } else if (c.track === 'action' && c.ui && !c.performed) {
      const u = c.ui;
      if (u.target?.startsWith('tool:') && !u.drag) append(c.label, { kind: 'tool', id: u.target.slice(5) }, null, u.target);
      else if (u.target?.startsWith('tab:')) append(c.label, { kind: 'panel', id: u.target.slice(4) }, null, u.target);
      else if (!u.changes?.length && u.kind !== 'selection') append(c.label || 'Try this action', null, { kind: 'review' }, u.target);
    }
  }
  if (narration) append(narration);
  if (!p.steps.length) throw Error('Record an action or a drawing first.');
  p.summary = 'From a recording · ' + p.steps.length + (p.steps.length===1?' step':' steps');
  return p;
}
