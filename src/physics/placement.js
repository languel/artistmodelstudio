import { newId, normalizeElement } from '../process/document.js';
import { boardAt, MAIN } from '../process/boards.js';
import { bodyContains, canBePhysical, physicsOf, roleOf, shapesOf } from './model.js';
import { linkMarks } from './links.js';

const spans = new Set(['spring', 'rope', 'chain']);
const title = kind => kind[0].toUpperCase() + kind.slice(1);

function targets(doc, board, point) {
  return doc.elements.filter(e => {
    if ((e.board || MAIN) !== board || e.hidden || !canBePhysical(e)) return false;
    const role = roleOf(e);
    if (role?.type === 'sensor' || (!role && e.play?.phys?.type)) return false;
    return bodyContains(shapesOf(e, role?.shape), ...point);
  }).reverse();
}

function place(app, board, stage, kind, start, end, pinEnd) {
  const span = spans.has(kind);
  const ids = app.store.change('add ' + kind, doc => {
    const first = targets(doc, board, start).slice(0, span ? 1 : 2);
    const last = span ? targets(doc, board, end).slice(0, 1) : [];
    for (const e of [...first, ...last]) {
      if (!roleOf(e)) (e.play ||= {}).phys = { ...e.play.phys, type: 'auto' };
    }
    const marks = span ? linkMarks(kind, start, end, pinEnd || last.length > 0) : [{
      role: 'point', points: [start], realize: { brush: 'dot', params: { size: 9 } },
      play: kind === 'motor' ? { hinge: { motor: { speed: 120, torque: 1000 } } } : { [kind]: true }
    }];
    const group = marks.length > 1 ? newId('group') : null;
    if (group) (doc.groups ||= {})[group] = { name: title(kind) };
    return marks.map(mark => {
      const color = app.canvas.getDefaults(mark.role).color;
      const e = normalizeElement({ ...mark, board, color, group }, stage);
      doc.elements.push(e);
      return e.id;
    });
  });
  app.canvas.select(ids);
}

export function physicsPlacement(app, render) {
  let last, active, locked = false, drag;
  const cancel = () => {
    if (!last) return;
    const cv = app.canvas;
    drag?.abort();
    drag = last = active = null;
    locked = false;
    if (cv.placeOnce === down) cv.placeOnce = null;
    cv.placementPreview = null;
    cv.updateCursor();
    cv.invalidate();
    render();
  };
  const arm = kind => {
    active = kind;
    app.canvas.placeOnce = kind ? down : null;
    app.canvas.updateCursor();
    render();
  };
  const down = (x, y, ev) => {
    const kind = active, cv = app.canvas, start = [x, y];
    const board = boardAt(app.store.doc, x, y), stage = cv.getStage();
    if (!board || !physicsOf(board) || board.locked || board.hidden || !stage || stage.locked) {
      cv.flash('Choose an unlocked stage on a board with physics on');
      return arm(kind);
    }
    if (!spans.has(kind)) {
      place(app, board.id, stage.id, kind, start);
      return arm(locked ? kind : null);
    }
    drag = new AbortController();
    const opts = { signal: drag.signal };
    const point = e => cv.snapPt(...cv.toWorld(...cv.local(e)));
    const move = e => {
      if (e.pointerId !== ev.pointerId) return;
      cv.placementPreview = linkMarks(kind, start, point(e), e.shiftKey).map((mark, i) => ({
        ...mark, id: 'preview' + i, board: board.id, stage: 'draft', color: cv.getDefaults(mark.role).color,
        points: mark.points.map(([x, y]) => [x, y, 0, .5])
      }));
      cv.invalidate();
    };
    const finish = e => {
      if (e.pointerId !== ev.pointerId) return;
      drag.abort(); drag = null;
      cv.placementPreview = null;
      cv.invalidate();
      const end = point(e);
      if (e.type !== 'pointerup' || Math.hypot(end[0] - x, end[1] - y) < 8) return arm(kind);
      place(app, board.id, stage.id, kind, start, end, e.shiftKey);
      arm(locked ? kind : null);
    };
    cv.canvas.addEventListener('pointermove', move, opts);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.canvas.addEventListener(type, finish, opts);
    window.addEventListener('blur', cancel, opts);
  };
  return {
    get active() { return active; },
    get locked() { return locked; },
    cancel,
    choose(kind) {
      cancel();
      last = kind;
      arm(kind);
    },
    toggleLock() {
      if (!last) return;
      if (locked) return cancel();
      locked = true;
      if (drag) render(); else arm(last);
    }
  };
}
