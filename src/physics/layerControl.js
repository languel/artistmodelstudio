import { h } from '../workbench/ui.js';
import { COLLISION_LAYERS, resolvedCollisionMask } from './layers.js';

export function layerControl(bodies, toggle) {
  return h('div', { class: 'wb-row', title: 'Bodies collide when they share a layer. Clear all to pass through.' },
    h('span', { class: 'wb-row-label' }, 'Layers'),
    h('div', { class: 'wb-seg' }, ...COLLISION_LAYERS.map(({ bit, label }) => {
      const count = bodies.filter(b => resolvedCollisionMask(b) & bit).length;
      const all = count === bodies.length, mixed = count > 0 && !all;
      return h('button', {
        class: all ? 'on' : '', 'aria-pressed': mixed ? 'mixed' : String(all),
        title: 'Collision layer ' + label + (mixed ? ' (mixed)' : ''),
        onclick: () => toggle(body => {
          const mask = resolvedCollisionMask(body);
          return all ? mask & ~bit : mask | bit;
        })
      }, mixed ? label + '·' : label);
    })));
}
