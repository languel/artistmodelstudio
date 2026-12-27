// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { examplesMenu } from '../src/workbench/examplesMenu.js';
import { EXERCISES } from '../src/process/exercises.js';
import { ProcessStore } from '../src/process/document.js';
import { runScript } from '../src/process/script.js';

afterEach(() => document.body.replaceChildren());
function open() {
  const app = { store: new ProcessStore(), runScript, goToBoard: vi.fn(), log: vi.fn(),
    walkthroughs: { list: () => [] }, physical: { example: vi.fn() } };
  const root = examplesMenu(app, () => root.remove());
  document.body.append(root);
  const input = root.querySelector('input');
  const search = value => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    return [...root.querySelectorAll('button')];
  };
  return { root, app, search };
}

it('searches across folders and opens the selected circuit', () => {
  const { root, app, search } = open();
  expect(root.querySelector('details[open]')).toBeNull();
  expect(search('no-such-example-zzz')).toHaveLength(0);
  const [button] = search('SERVO mechanisms ball');
  expect(button.textContent).toMatch(/Ball to servo/);
  expect(root.querySelectorAll('details:not([open])')).toHaveLength(0);
  button.click();
  expect(app.physical.example).toHaveBeenCalledWith('examples/ball-to-servo.json');
  expect(root.isConnected).toBe(false);
});

it('indexes individual slides from the Docs lessons', async () => {
  const { root, search } = open();
  search('three.js laser harp');
  await vi.waitFor(() => expect(root.textContent).toContain('2.1 · Laser harp'));
  expect(root.textContent).not.toContain('HelloLED');
});

it('opens Docs exercises on new boards without replacing existing work', () => {
  const { app, search } = open();
  app.store.updateBoard('main', { code: '// in progress' });
  for (const exercise of EXERCISES) {
    search(exercise.title)[0].click();
    expect(app.store.doc.boards.at(-1).code).toBe(exercise.source);
  }
  expect(app.store.doc.artboard.code).toBe('// in progress');
  expect(app.log).not.toHaveBeenCalled();
});
