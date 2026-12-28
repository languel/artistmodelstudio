import { boardsOf } from '../process/boards.js';
import { h } from '../workbench/ui.js';

export function arduinoSelect(app, board, flush) {
  const studio = app.physical;
  if (!studio || !['p5', 'three', 'html'].includes(board.kind)) return null;
  const targets = boardsOf(app.store.doc).filter(x => studio.controller(x.id));
  if (!targets.length && !board.arduinoId) return null;
  const selected = studio.linkedId(board);
  return h('select', { class: 'wb-select', title: 'Serial connection', 'aria-label': 'Linked Arduino',
    onchange: e => { flush?.(); studio.link(board.id, e.target.value || null); } },
    h('option', { value: '' }, 'None'),
    ...targets.map(x => h('option', { value: x.id, selected: selected === x.id }, studio.label(x.id))));
}
