import { expect, it } from 'vitest';
import { drawingSetup } from '../src/workbench/drawingSetup.js';

it('understands a new scene plus a named pen stroke', () => {
  expect(drawingSetup('start a new scene and set pen stroke to red pls')).toEqual({
    newScene: true, brush: 'pen', stroke: '#c8322d', color: 'red'
  });
  expect(drawingSetup('Please make a new scene with a red pen')).toBeTruthy();
  expect(drawingSetup('use a blue pencil')).toMatchObject({ newScene: false, brush: 'pencil' });
  expect(drawingSetup('set the ink color to #ffeedd')).toMatchObject({ brush: 'ink', stroke: '#ffeedd' });
});

it('does not run a partial command or recolor a selection', () => {
  for (const phrase of ['start a new scene and animate a circle', 'new scene?', 'turn this red', 'set pen stroke to red and draw a cat', 'new scene with nonsense'])
    expect(drawingSetup(phrase)).toBeNull();
});
