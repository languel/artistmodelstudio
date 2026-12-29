// One user goal, successive native model turns. Only completed tool results enter the next turn.
export function compact(value, limit = 2400) {
  const text = JSON.stringify(value ?? null, (_, v) => typeof v === 'string' && v.startsWith('data:') ? '[media]' : v);
  return text.length <= limit ? text : text.slice(0, limit) + '… [truncated]';
}

export async function runPi({ messages, tools = [], generate, signal, maxRounds = 12, maxTokens = 1600, status = () => {} }) {
  const specs = tools.map(({ name, description, parameters }) => ({ type: 'function', function: { name, description, parameters } }));
  const byName = new Map(tools.map(t => [t.name, t]));
  const convo = [...messages], calls = [];
  let previous, repeated = 0;
  for (let round = 1; round <= maxRounds; round++) {
    signal?.throwIfAborted();
    status('Pi · ' + round + ' / ' + maxRounds);
    const res = await generate(convo, specs, signal, maxTokens);
    signal?.throwIfAborted();
    if (res.finish_reason === 'cancelled') throw Error('Pi stopped.');
    if (res.finish_reason === 'length') throw Error('Pi reached the response limit. Review the partial task before continuing.');
    const text = res.message.content?.trim() || '';
    const batch = res.message.tool_calls || [];
    if (!batch.length) return { text, calls, rounds: round, finish: 'stop' };
    if (batch.length > 16) throw Error('Pi requested too many actions at once.');
    const signature = JSON.stringify(batch.map(c => c.function));
    repeated = signature === previous ? repeated + 1 : 0;
    previous = signature;
    if (repeated >= 2) throw Error('Pi repeated a step without changing it. Review the work before continuing.');
    const assistant = { role: 'assistant', content: text, tool_calls: [] };
    convo.push(assistant);
    for (const call of batch) {
      signal?.throwIfAborted();
      const name = call.function.name, id = call.id || 'pi_' + calls.length;
      const record = { name };
      try {
        const args = call.function.arguments ?? {};
        record.args = typeof args === 'string' ? JSON.parse(args) : structuredClone(args);
        if (call.errors?.length) throw Error(call.errors.join(', '));
        if (!byName.has(name)) throw Error('Unknown tool ' + name);
        if (repeated) throw Error('Already attempted. Inspect state or try a different action.');
        status('Pi · ' + name.replace(/^ams_/, '').replaceAll('_', ' '));
        record.result = await byName.get(name).execute(structuredClone(record.args));
      } catch (err) { record.error = err.message; }
      calls.push(record);
      assistant.tool_calls.push({ type: 'function', id, function: { name, arguments: record.args || {} } });
      convo.push({ role: 'tool', name, tool_call_id: id, content: record.error ? 'Error: ' + record.error : compact(record.result) });
    }
  }
  return { text: 'Step limit reached. Review the current work and ask Pi to continue.', calls, rounds: maxRounds, finish: 'limit' };
}
