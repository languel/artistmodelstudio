import { expect, it } from 'vitest';
import { evaluate } from 'walzerjs';
import { compile } from '../audio/walzerCompiler.js';
import { snippetsFor } from './snippets.js';

it('ships playable, sample-free Walzer demos with source ranges for every event', async () => {
  const { builtin } = snippetsFor('walzer');
  expect(builtin.filter(snippet => !snippet.longForm)).toHaveLength(7);
  for (const { code, title } of builtin) {
    const { score, sources, warnings, locations } = await compile(code, evaluate(code).cps);
    expect(warnings, title).toEqual([]);
    expect(sources, title).toEqual({});
    expect(score.events.length, title).toBeGreaterThan(0);
    expect(locations, title).toHaveLength(score.events.length);
    expect(locations.every(ranges => ranges?.some(({ start, end }) => start >= 0 && end <= code.length && end > start)), title).toBe(true);
  }
});

it('ships three different one-shot arrangements in the requested duration range', async () => {
  const sections = [
    { id: 'shifted-cells-long', cps: 128 / 240, tracks: ['pulse', 'suspension', 'cross', 'afterimage'] },
    { id: 'night-bus-long', cps: 174 / 240, tracks: ['air', 'kick', 'tunnel', 'reese', 'finalChord'] },
    { id: 'crooked-courtyard-long', cps: 144 / 210, tracks: ['gaidaDrone', 'gaidaDance', 'kaval', 'breakStick'] }
  ];
  const snippets = snippetsFor('walzer').builtin.filter(snippet => snippet.longForm);
  expect(snippets.map(snippet => snippet.id)).toEqual(sections.map(section => section.id));
  for (const [index, snippet] of snippets.entries()) {
    const { cps, tracks } = sections[index];
    const { score } = await compile(snippet.code, cps);
    expect(score.loop, snippet.title).toBe(false);
    expect(score.seconds + score.tail, snippet.title).toBeGreaterThanOrEqual(180);
    expect(score.seconds + score.tail, snippet.title).toBeLessThanOrEqual(240);
    expect(score.tracks.map(track => track.name)).toEqual(expect.arrayContaining(tracks));
    if (snippet.id === 'crooked-courtyard-long') {
      const voicesIn = (from, to) => new Set(score.events
        .filter(event => {
          const bar = event.t * cps + 1e-6;
          return bar >= from && bar < to;
        })
        .map(event => score.tracks[event.track].name));
      expect(voicesIn(0, 4)).toEqual(new Set(['gaidaDrone']));
      expect(voicesIn(56, 71)).toEqual(new Set(['breakBass', 'breakStick', 'breakFlams']));
    }
  }
});
