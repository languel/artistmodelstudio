import { expect, it } from 'vitest';
import { compile } from '../audio/walzerCompiler.js';
import { snippetsFor } from './snippets.js';

it('ships playable, sample-free Walzer demos with source ranges for every event', async () => {
  const { builtin } = snippetsFor('walzer');
  expect(builtin).toHaveLength(7);
  for (const { code, title } of builtin) {
    const { score, sources, warnings, locations } = await compile(code, .5);
    expect(warnings, title).toEqual([]);
    expect(sources, title).toEqual({});
    expect(score.events.length, title).toBeGreaterThan(0);
    expect(locations, title).toHaveLength(score.events.length);
    expect(locations.every(ranges => ranges?.some(({ start, end }) => start >= 0 && end <= code.length && end > start)), title).toBe(true);
  }
});
