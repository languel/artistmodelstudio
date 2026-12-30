import { describe, it, expect, vi } from 'vitest';
import { AgentArtist } from '../src/artists/AgentArtist.js';
import { runPi } from '../src/artists/piLoop.js';
import { splitTasks } from '../src/workbench/piTasks.js';
import { registerWebTools } from '../src/workbench/webTools.js';

describe('external agent turns', () => {
  it('rejects late replies, overlaps and cancellation races', async () => {
    const a = new AgentArtist(), c = new AbortController();
    const first = a.complete({ kind: 'chat', signal: c.signal });
    const id = a.asking.id;
    await expect(a.complete({})).rejects.toThrow(/already/);
    expect(a.answer('hello')).toBe(false);
    expect(a.answer('hello', id)).toBe(true);
    expect(await first).toBe('hello');
    const second = a.complete({ kind: 'chat' });
    c.abort();
    expect(a.answer('late', id)).toBe(false);
    expect(a.answer('world', a.asking.id)).toBe(true);
    expect(await second).toBe('world');
  });
  it('expires abandoned requests', async () => {
    vi.useFakeTimers();
    try {
      const a = new AgentArtist();
      const check = expect(a.complete({})).rejects.toThrow(/three minutes/);
      vi.advanceTimersByTime(180001);
      await check;
      expect(a.asking).toBeNull();
    } finally { vi.useRealTimers(); }
  });
});

describe('Pi tasks', () => {
  it('carries shared instructions into each task', () => {
    expect(splitTasks('Make a guide\n1. Explain\n2. Draw')).toEqual(['Make a guide\nExplain', 'Make a guide\nDraw']);
    expect(splitTasks('Just one')).toEqual(['Just one']);
  });
  const turn = args => ({ message: { tool_calls: [{ function: { name: 'draw', arguments: args } }] } });
  it('returns errors and successful observations to the model before finishing', async () => {
    const generate = vi.fn().mockResolvedValueOnce(turn({})).mockResolvedValueOnce(turn('{"x":5}')).mockResolvedValueOnce({ message: { content: 'Ready' } });
    const execute = ({ x }) => { if (!x) throw Error('need x'); return { id: 'new' }; };
    const result = await runPi({ messages: [], tools: [{ name: 'draw', execute }], generate });
    expect(result.rounds).toBe(3);
    expect(result.calls[0].error).toBe('need x');
    expect(generate.mock.calls[2][0].at(-1).content).toContain('new');
  });
  it('stops a loop without reapplying duplicate edits', async () => {
    const execute = vi.fn();
    await expect(runPi({ messages: [], tools: [{ name: 'draw', execute }], generate: () => turn({}) })).rejects.toThrow(/repeated/);
    expect(execute).toHaveBeenCalledTimes(1);
  });
  it('does not apply a tool after cancellation during inference', async () => {
    const c = new AbortController(), execute = vi.fn();
    await expect(runPi({ messages: [], signal: c.signal, tools: [{ name: 'draw', execute }],
      generate() { c.abort(); return turn({}); } })).rejects.toThrow();
    expect(execute).not.toHaveBeenCalled();
  });
});

it('supports both WebMCP registration methods, including tool errors', async () => {
  const specs = [{ name: 'read' }, { name: 'fail' }];
  for (const modern of [true, false]) {
    const tools = [];
    const context = modern ? { registerTool: t => tools.push(t) } : { provideContext: t => tools.push(...t.tools) };
    registerWebTools(context, specs, name => { if (name === 'fail') throw Error('unknown'); return { ok: true }; });
    expect(JSON.parse((await tools[0].execute()).content[0].text)).toEqual({ ok: true });
    expect((await tools[1].execute()).isError).toBe(true);
  }
});
