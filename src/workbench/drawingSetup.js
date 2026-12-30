import { BRUSHES } from '../process/brushes.js';
import { toHex } from './palettes.js';

// Only consume complete setup commands. Leave questions, drawing requests and extra clauses to Chat.
export function drawingSetup(text) {
  let s = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!]+$/, '')
    .replace(/^(?:please|pls|can you|could you) /, '').replace(/,? (?:please|pls)$/, '');
  const scene = /^(?:(?:start|create|make|open) )?(?:a )?new scene\b/.exec(s);
  if (scene) {
    s = s.slice(scene[0].length);
    if (!s) return { newScene: true };
    const join = /^(?:,? (?:and |then |with )|, )/.exec(s);
    if (!join) return null;
    s = s.slice(join[0].length);
  }
  const forward = /^(?:(?:set|change|make|use|select) )?(?:(?:the|a|my) )?(pen|ink|pencil|brush)(?: stroke)?(?: colou?r)?(?: to)? (.+)$/.exec(s);
  const reverse = /^(?:(?:use|select|set) )?(?:a |the )?(.+) (pen|ink|pencil|brush)$/.exec(s);
  if (!forward && !reverse) return null;
  const id = forward?.[1] || reverse[2], color = forward?.[2] || reverse[1];
  const stroke = toHex(color);
  if (typeof stroke !== 'string' || !stroke.startsWith('#')) return null;
  return { newScene: !!scene, brush: id === 'brush' ? undefined : id, stroke, color };
}

export function drawingState(app) {
  return { scene: app.scenes?.list?.active, title: app.store.doc.title, tool: app.tool,
    brush: app.brush.id, stroke: app.defaults('brush').color, fill: app.paint.fill };
}

export function describeSetup(app, color) {
  const { title, brush, tool, stroke } = drawingState(app);
  const ink = color && toHex(color) === stroke ? color + ' (' + stroke + ')' : stroke || 'default ink';
  const label = BRUSHES[brush]?.label || brush;
  return '“' + title + '” is open. ' + (tool === 'brush' ? label + ' is active' : 'Press B for ' + label) +
    ' with ' + ink + '. The stroke swatch is in the drawing toolbar.';
}
