import { h } from '../workbench/ui.js';
import { ELEMENTS } from './sim/elements.js';
import { partPins } from './sim/circuit.js';

export const partTopicId = type => 'part-' + type;

function definition(info) {
  const pins = partPins({ type: info.type, attrs: info.attrs || {} });
  const variants = info.variants || [];
  const attributes = Object.entries(info.attrs || {});
  return h('div', {},
    h('p', {}, info.group + ' · ', h('code', {}, info.type)),
    h('p', {}, info.modelDescription || (info.modeled ? 'Simulated' : 'Visual only')),
    info.docs && h('p', {}, h('a', {
      href: 'https://docs.wokwi.com/parts/' + info.docs, target: '_blank', rel: 'noopener noreferrer'
    }, 'Wokwi component reference ↗')),
    variants.length > 0 && h('div', {}, h('h3', {}, 'Variants'),
      ...variants.map(v => h('p', {}, h('strong', {}, v.name), v.modelDescription && h('span', {}, ' · ' + v.modelDescription)))),
    attributes.length > 0 && h('div', {}, h('h3', {}, 'Catalog defaults'),
      h('table', {}, h('tbody', {}, ...attributes.map(([key, value]) =>
        h('tr', {}, h('td', {}, key), h('td', {}, String(value))))))),
    pins.length > 0 && h('div', {}, h('h3', {}, 'Circuit terminals · ' + pins.length),
      h('p', {}, pins.join(' · '))));
}

export function partTopics() {
  return [...ELEMENTS].sort((a, b) => a.name.localeCompare(b.name)).map(info => ({
    id: partTopicId(info.type), section: 'Electronic components', title: info.name,
    summary: info.modelDescription || info.group + ' · ' + info.type, body: () => definition(info)
  }));
}
