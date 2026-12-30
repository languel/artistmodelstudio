import { h } from './ui.js';
import { LESSONS, buildLesson, loadLesson } from './lessons.js';
import { snippetsFor } from './snippets.js';
import { EXERCISES } from '../process/exercises.js';
import circuits from '../physical/examples.json' with { type: 'json' };
import { FILMS } from '../../examples/films/index.js';

const folder = (label, items) => ({ label, items });
const entry = (label, run, hint = '') => ({ label, run, hint });
const boardKinds = { drawing: 'Drawing', p5: 'p5.js', three: 'Three.js', html: 'HTML', markdown: 'Markdown', walzer: 'Music' };

async function openBoard(app, kind, { title, code }) {
  if (kind === 'arduino') {
    const { blankProject } = await import('../physical/project.js');
    const project = blankProject('uno');
    project.workbench.name = title;
    project.arduino = code;
    return app.physical.add(project);
  }
  const dimensions = kind === 'drawing' && code.match(/artboard\((\d+),\s*(\d+),\s*'([^']+)'/);
  const size = dimensions ? { width: +dimensions[1], height: +dimensions[2], ground: dimensions[3] }
    : { width: 640, height: 480, ground: kind === 'walzer' ? '#202027' : '#f3efe6' };
  const store = app.store;
  store.beginStep();
  let board;
  try {
    board = store.addBoard({ title, ...size, adopt: false });
    store.updateBoard(board.id, { kind, code });
    if (kind === 'drawing') {
      const result = store.runBoardCode(board.id, code, app.runScript);
      if (result.error) app.log(result.error, 'error');
    }
  } finally { store.endStep(); }
  app.goToBoard(board.id);
}

function physicalExamples(app) {
  const groups = new Map();
  for (const { name, project, folder: group } of circuits) {
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(entry(name, () => app.physical.example(project), 'Arduino circuit · ' + group));
  }
  groups.get('Boards').push(folder('Firmata', ['Uno', 'Mega'].map(name =>
    entry(name, () => app.physical.firmata(name.toLowerCase()), 'Arduino · Firmata'))));
  return folder('Physical computing', [...groups].map(([name, rows]) => folder(name, rows)));
}

function catalog(app) {
  const categories = [], user = [];
  for (const [kind, name] of Object.entries({ ...boardKinds, arduino: 'Arduino' })) {
    const { builtin, user: saved } = snippetsFor(kind);
    const item = s => entry(s.title, () => openBoard(app, kind, s), s.note);
    if (saved.length) user.push(folder(name, saved.map(item)));
    if (kind === 'arduino') continue;
    const items = builtin.map(item);
    if (kind === 'drawing') items.push(folder('Exercises', EXERCISES.map(e => entry(e.title,
      () => openBoard(app, kind, { title: e.title, code: e.source }), e.brief))));
    if (kind === 'walzer') {
      items.push(entry('Strings in the Air', () => window.open('demos/hand-strings.html', '_blank', 'noopener'), 'Hand-played instrument · opens in a new tab'));
      if (app.modularToolbar) items.push(folder('Modular', Object.entries({
        euclid: 'Euclidean drums', grid: 'Grid melody', drone: 'Drone with an LFO', band: 'A small band', arecibo: 'The Arecibo message'
      }).map(([key, title]) => entry(title, () => { app.modularToolbar.show(); app.modularToolbar.example(key); }))));
    }
    categories.push(folder(name, items));
    if (kind === 'drawing') categories.push(physicalExamples(app));
  }
  const films = { moon: 'The Moon', silhouette: 'The silhouette film, made in code', threejs: 'Three.js for body and sound',
    pointillism: 'Pointillism: a picture is a function', condense: 'From a long recording to a short film' };
  categories.push(folder('Films', Object.entries(films).map(([id, title]) => entry(title, async () => {
    const [film, { showFilm }] = await Promise.all([FILMS[id](), import('./film.js')]);
    return showFilm(app, film, { onStatus: t => app.log(t) });
  }))));
  const lessons = LESSONS.filter(l => l.id !== 'sampling-expl').map(({ id, title, summary }) => {
    const items = [entry('Open full lesson', () => buildLesson(app, id), summary)];
    if (id === 'sampling') items.push(
      entry('Open lesson in p5.js', () => buildLesson(app, id, { language: 'p5' })),
      entry('Open lesson in p5.js expl', () => buildLesson(app, id, { language: 'expl' })));
    return { ...folder(title, items), id };
  });
  categories.push(folder('Lessons', lessons));
  categories.push(folder('Walkthroughs', app.walkthroughs.list().filter(w => !w.course && !w.script).map(w =>
    entry(w.title, () => app.walkthroughs.start(w.id), w.summary))));
  if (user.length) categories.push(folder('User', user));
  return { categories, lessons };
}

const expanded = new Set();
const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function examplesMenu(app, close) {
  const { categories, lessons } = catalog(app);
  const search = h('input', { type: 'search', placeholder: 'Search examples…', 'aria-label': 'Search examples', spellcheck: 'false' });
  const tree = h('div', { class: 'wb-example-tree' });
  const root = h('div', { class: 'wb-examples' }, search, tree);
  let loading = true, failed = false;
  function render() {
    const query = search.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    function row(item, path) {
      const key = path + '/' + item.label;
      if (item.items) {
        const children = item.items.map(child => row(child, key)).filter(Boolean);
        if (!children.length) return null;
        const details = h('details', {}, h('summary', {}, item.label), h('div', {}, children));
        details.open = !!query.length || expanded.has(key);
        details.ontoggle = () => {
          if (!details.isConnected || query.length) return;
          if (details.open) expanded.add(key);
          else expanded.delete(key);
        };
        return details;
      }
      const text = normalize(key + ' ' + item.hint);
      if (!query.every(word => text.includes(word))) return null;
      return h('button', { type: 'button', title: item.hint, onclick: async () => {
        close();
        try { await item.run(); } catch (err) { app.log(item.label + ' · ' + err.message, 'error'); }
      } }, item.label);
    }
    const nodes = categories.map(item => row(item, '')).filter(Boolean);
    tree.replaceChildren(...nodes);
    if (!nodes.length) tree.append(h('div', { class: 'wb-menu-label', role: 'status' }, loading ? 'Searching…' : 'No matching examples'));
    if (failed) tree.append(h('div', { class: 'wb-menu-label' }, 'Some lesson slides could not be loaded.'));
  }
  search.oninput = () => { render(); tree.scrollTop = 0; };
  root.onkeydown = e => {
    e.stopPropagation();
    if (e.target === search && e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      if (search.value.trim()) tree.querySelector('button')?.click();
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const rows = [search, ...[...tree.querySelectorAll('summary, button')].filter(el => el.getClientRects().length)];
    const index = rows.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
    rows[Math.max(0, Math.min(index, rows.length - 1))].focus();
  };
  render();
  // Keep lesson media and setup together. Each result opens its own slide in the lesson.
  Promise.allSettled(lessons.map(async group => {
    const lesson = await loadLesson(group.id);
    for (const section of lesson.sections) {
      const boards = section.boards.filter(b => !b.reference);
      if (boards.length) group.items.push(folder(section.title, boards.map(b => entry(b.title,
        () => buildLesson(app, group.id, { startAt: b.title }), 'Open this slide in a new lesson scene'))));
    }
  })).then(results => {
    failed = results.some(r => r.status === 'rejected');
    loading = false;
    if (root.isConnected) render();
  });
  return root;
}
