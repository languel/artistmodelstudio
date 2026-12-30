// Keep the same dispatcher (and undo, logging and error semantics) on every bridge.
export function registerWebTools(context, tools, call) {
  if (!context) return [];
  const specs = tools.map(t => ({ ...t, execute: async (args = {}) => {
    try {
      const result = await call(t.name, args);
      return { content: [{ type: 'text', text: JSON.stringify(result ?? null) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  } }));
  const registered = [];
  if (typeof context.registerTool === 'function') {
    for (const spec of specs) {
      try { context.registerTool(spec); registered.push(spec.name); }
      catch (error) { console.warn('WebMCP registration failed', spec.name, error); }
    }
  } else if (typeof context.provideContext === 'function') {
    context.provideContext({ tools: specs });
    return specs.map(t => t.name);
  }
  return registered;
}
