import { describe, it, expect } from 'vitest';
import { formatSource, minifySource } from '../src/workbench/codeTools.js';
import { compile } from '../src/audio/walzerCompiler.js';
import { findControls } from '../src/process/controls.js';

const sketch = `import * as THREE from 'three'
// @param size = 1 (0.2..3 step:0.1)
const speed = 1 /* 0..5 */
let spin = true /* toggle */
const colors = ['#e63946','steelblue'] /* palette */
function f(a,b){return a+b}
`;

describe('format and minimize', () => {
  it('formats, keeping the comments that make controls (and the semicolon style)', async () => {
    const r = await formatSource(sketch, 'three');
    expect(r.error).toBeUndefined();
    expect(r.text).toContain('function f(a, b) {');
    expect(findControls(r.text).map(c => c.kind).sort()).toEqual(['color', 'palette', 'range', 'range', 'toggle'].filter(k => k !== 'color').sort());
    expect(r.text).not.toMatch(/;\s*$/m);
  });
  it('formats Walzer labels without changing literal syntax or the compiled music', async () => {
    const source = `const hit='sine'\n$:note("c4 g4").s(hit).gain(.2)\n`;
    const formatted = await formatSource(source, 'walzer');
    expect(formatted.error).toBeUndefined();
    expect(formatted.text).toContain("const hit = 'sine'");
    expect(formatted.text).toContain('$: note("c4 g4").s(hit).gain(0.2)');
    expect((await compile(formatted.text, .5)).score).toEqual((await compile(source, .5)).score);
  });

  it('minifies Walzer without changing the compiled score', async () => {
    const source = `const voice = 'sine'
bass: note("c2 g2").s(voice).gain(.25)
lead: note("g4 bb4").s("triangle").gain(.1)
`;
    const minified = await minifySource(source, 'walzer');
    expect(minified.error).toBeUndefined();
    expect(minified.text.length).toBeLessThan(source.length);
    expect((await compile(minified.text, .5)).score).toEqual((await compile(source, .5)).score);
  });

  it('formats only a range', async () => {
    const r = await formatSource('const a=1\nconst b=2\n', 'ams', { from: 0, to: 9 });
    expect(r.text.startsWith('const a = 1')).toBe(true);
    expect(r.text).toContain('const b=2');
  });
  it('reports a syntax error with its line', async () => {
    const r = await formatSource('const = 1', 'p5');
    expect(r.error.message).toBeTruthy();
  });
  it('minimizes, keeping control comments, and the controls still read', async () => {
    const r = await minifySource(sketch, 'three');
    expect(r.error).toBeUndefined();
    expect(r.text.length).toBeLessThan(sketch.length);
    expect(r.text).toContain('/* 0..5 */');
    expect(findControls(r.text).filter(c => c.live).map(c => c.name).sort()).toEqual(['colors', 'size', 'speed', 'spin']);
  });

  it('keeps every control attached to its value in code with semicolons (Prettier puts the comment after the semicolon)', async () => {
    const src = "const speed = 1 /* 0..4 */;\nconst spin = true /* toggle */\nconst shape = 'torus' /* box|sphere */\nconst colors = ['#e0a030', '#c8664f'] /* palette */;\nconst ground = '#141414' /* color */;\nlet n = 3 /* 0..9 */, m = 4;\nfunction f(a,b){return a+b}\n";
    const r = await formatSource(src, 'three', null, { width: 72 });
    expect(r.error).toBeUndefined();
    expect(r.text).toContain('function f(a, b) {');
    const before = findControls(src).map(c => `${c.kind}:${c.name || ''}`).sort(), after = findControls(r.text).map(c => `${c.kind}:${c.name || ''}`).sort();
    expect(after).toEqual(before);
    expect(findControls(r.text).filter(c => c.live).length).toBe(5);   // the declarations stay live
    expect(r.text).toContain('const speed = 1 /* 0..4 */;');
    expect(r.text).not.toMatch(/;\s*\/\*\s*(0\.\.4|toggle|color|palette)/);
  });
});
