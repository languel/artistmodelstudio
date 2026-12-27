/**
 * Format and minimize code (the editor's Alt+Shift+F and Alt+Shift+M): Prettier and Terser, loaded the first time
 * they are used. Both keep the comments that make controls (`0.4 /* 0..1 *\/`, `// @param …`, toggle, color, palette),
 * so a formatted or minimized sketch still has its sliders.
 */
import { javascriptLanguage } from '@codemirror/lang-javascript';

let clangReady;
const PARSER = { walzer: 'babel', ams: 'babel', p5: 'babel', three: 'babel', markdown: 'markdown', html: 'html' };

/** A comment that is a control: kept by the minimizer. */
export const isControlComment = text => /^\s*(?:-?[\d.]+\s*(?:\.{2,3}|…)|toggle|on\/off|bool(?:ean)?|colou?r|palette|[^*\n|]+\|[^*\n]+\s*$|@param)/.test(text);

const errorOf = e => ({ message: String(e?.message || e).split('\n')[0].replace(/\s*\(\d+:\d+\)\s*$/, ''), line: e?.loc?.start?.line || e?.loc?.line || Number(/\((\d+):\d+\)/.exec(e?.message || '')?.[1]) || 0 });

// Walzer evaluates double-quoted mini-notation and single-quoted JS strings differently.
function stringRanges(text) {
  const ranges = [];
  javascriptLanguage.parser.parse(text).iterate({
    enter(node) { if (node.name === 'String') ranges.push({ from: node.from, to: node.to }); }
  });
  return ranges;
}

function preserveWalzerStrings(source, formatted) {
  const before = stringRanges(source);
  const after = stringRanges(formatted);
  if (before.length !== after.length) throw new Error('Formatting changed the Walzer string literals.');
  let cursor = 0;
  let result = '';
  for (const [i, span] of after.entries()) {
    result += formatted.slice(cursor, span.from) + source.slice(before[i].from, before[i].to);
    cursor = span.to;
  }
  return result + formatted.slice(cursor);
}

/**
 * The text formatted. `range` ({ from, to }, offsets): only that part is formatted (Prettier widens it to whole statements).
 * Resolves { text } or { error: { message, line } }.
 */
export async function formatSource(text, language, range = null, opts = {}) {
  if (language === 'arduino') {
    try {
      const clang = await import('@wasm-fmt/clang-format/vite');
      await (clangReady ||= clang.default());
      const part = range ? text.slice(range.from, range.to) : text;
      const result = clang.format(part, 'sketch.cpp', JSON.stringify({ BasedOnStyle: 'LLVM', IndentWidth: 2, ColumnLimit: opts.width || 90 }));
      return { text: range ? text.slice(0, range.from) + result.trimEnd() + text.slice(range.to) : result };
    } catch (e) { return { error: errorOf(e) }; }
  }
  const parser = PARSER[language];
  if (!parser) return { error: { message: 'Nothing to format here.', line: 0 } };
  try {
    const [{ format }, plugins] = await Promise.all([import('prettier/standalone'), loadPlugins(parser)]);
    // Studio code is written without semicolons; keep whichever the text mostly uses.
    const lines = text.split('\n').filter(l => l.trim() && !/^\s*(\/\/|\/\*|\*)/.test(l));
    const semi = lines.filter(l => /;\s*(\/\/.*)?$/.test(l)).length * 2 >= lines.length;
    const walzer = language === 'walzer';
    const formatted = await format(text, { parser, plugins, semi, singleQuote: !walzer, ...(walzer ? { quoteProps: 'preserve' } : {}), tabWidth: 2, printWidth: opts.width || 90, embeddedLanguageFormatting: 'off', ...(range ? { rangeStart: range.from, rangeEnd: range.to } : {}) });
    if (walzer) return { text: preserveWalzerStrings(text, formatted) };
    // Prettier puts a comment after the semicolon (1; /* 0..4 */): a control's comment belongs right after its value (1 /* 0..4 */;).
    const home = formatted.replace(/;([ \t]*)(\/\*([^*]*(?:\*(?!\/)[^*]*)*)\*\/)/g, (m, sp, c, body) => (isControlComment(body) ? ` ${c};` : m));
    return { text: opts.wrapComments ? wrapComments(home, opts.width || 90) : home };
  } catch (e) { return { error: errorOf(e) }; }
}
/** Whole-line // comments wrapped to a width (Prettier leaves comments as they are). */
export function wrapComments(text, width) {
  return text.split('\n').flatMap(line => {
    const m = /^(\s*)\/\/ ?(.*)$/.exec(line);
    if (!m || line.length <= width) return [line];
    const [, pad, body] = m, room = Math.max(20, width - pad.length - 3), out = [];
    let cur = '';
    for (const w of body.split(/\s+/)) { if (cur && (cur + ' ' + w).length > room) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; }
    if (cur) out.push(cur);
    return out.map(t => `${pad}// ${t}`);
  }).join('\n');
}
async function loadPlugins(parser) {
  if (parser === 'markdown') return [await import('prettier/plugins/markdown')];
  if (parser === 'html') return [await import('prettier/plugins/html'), await import('prettier/plugins/babel'), await import('prettier/plugins/estree')];
  return [await import('prettier/plugins/babel'), await import('prettier/plugins/estree')];
}

export const canMinify = language => ['ams', 'p5', 'three', 'walzer'].includes(language);

/** The code with whitespace and comments (but not control comments) removed. Resolves { text } or { error }. */
export async function minifySource(text, language) {
  if (!canMinify(language)) return { error: { message: 'Minify works on Studio, p5.js, three.js and Walzer code.', line: 0 } };
  try {
    const { minify } = await import('terser');
    const r = await minify(text, { module: /^\s*(import|export)\b/m.test(text), compress: false, mangle: false, parse: { bare_returns: true }, format: { quote_style: 3, comments: (_, c) => isControlComment(c.value) } });
    if (language === 'walzer') return { text: preserveWalzerStrings(text, r.code) + '\n' };
    // A control stays on a line of its own (that is what lets it change while the sketch runs).
    const own = r.code.replace(/(?<=.)((?:const|let|var) [\w$]+=[^;\n]*?\/\*([^*]*)\*\/;?)/g, (m, decl, c) => (isControlComment(c) ? `\n${decl}\n` : m)).replace(/\n{2,}/g, '\n');
    return { text: own.replace(/;?\s*$/, '\n') };
  } catch (e) { return { error: { message: String(e?.message || e), line: e?.line || 0 } }; }
}
