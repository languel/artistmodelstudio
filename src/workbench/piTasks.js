import { nativePrompt, nativeToolset } from './nativeTools.js';
import { compact } from '../artists/piLoop.js';

// A numbered checklist gives each task a fresh inference budget. Carry the actual document
// forward and inspect it again between tasks, instead of stuffing old tool calls into context.
export function splitTasks(text) {
  const lines = text.trim().split(/\n(?=\s*\d+[.)]\s+)/);
  const numbered = /^\s*\d+[.)]\s+/;
  const context = numbered.test(lines[0]) ? '' : lines.shift();
  if (lines.length < 2) return [text];
  return lines.map(line => [context, line.replace(numbered, '').trim()].filter(Boolean).join('\n'));
}

export async function piTasks(app, { artist, text, history, attachments = '', signal, rounds, onCall }) {
  const tasks = splitTasks(text);
  if (tasks.length > 12) throw Error('Pi accepts up to 12 numbered tasks per message.');
  const run = app.piRun = { tasks, index: 0, checks: [], status: 'running' };
  const calls = [];
  const inspect = async () => {
    const state = await window.ams.callTool('ams_wb_state', {}, { quiet: true });
    return { title: state.title, board: state.activeBoard, marks: state.elements, boards: state.boards.map(({ id, title, marks }) => ({ id, title, marks })) };
  };
  try {
    let state = await inspect();
    for (const [index, task] of tasks.entries()) {
      signal.throwIfAborted();
      run.index = index;
      const tools = nativeToolset(app, { brief: task, onCall });
      const user = tasks.length > 1 ? task + attachments : history;
      const result = await artist.chat({
        messages: [
          { role: 'system', content: nativePrompt(app, true) + '\nCurrent workspace: ' + compact(state, 1200) },
          { role: 'user', content: user }
        ],
        tools, signal, maxRounds: rounds
      });
      signal.throwIfAborted();
      calls.push(...result.calls);
      const before = state;
      state = await inspect();
      const changes = state.boards.filter(b => !before.boards.some(old => old.id === b.id && old.marks === b.marks))
        .map(b => ({ id: b.id, title: b.title, marks: b.marks }));
      const errors = result.calls.filter(c => c.error || c.result?.error);
      const issue = result.finish === 'limit' ? result.text : errors.length && errors.length === result.calls.length
        ? errors.at(-1).error || errors.at(-1).result.error : !result.calls.length && tasks.length > 1
          ? 'No tool ran for task ' + (index + 1) + '. Review before continuing.' : null;
      const summary = changes.map(b => b.title + ' · ' + b.marks + (b.marks === 1 ? ' mark' : ' marks')).join(', ');
      run.checks.push({ step: index + 1, marks: state.marks, boards: state.boards.length, changes,
        calls: result.calls.length, errors: errors.length, reply: tasks.length > 1 && summary ? summary : result.text });
      if (issue) throw Error(issue);
    }
    run.status = 'finished';
    return { text: run.checks.map(c => (tasks.length > 1 ? c.step + '. ' : '') + (c.reply || (c.calls + ' calls · ' + c.marks + ' marks'))).join('\n'), calls, finish: 'stop' };
  } catch (error) {
    run.status = signal.aborted ? 'stopped' : 'error';
    run.error = error.message;
    throw error;
  }
}
