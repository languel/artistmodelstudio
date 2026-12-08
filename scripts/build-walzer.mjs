// Serve Walzer's worker, worklet, WASM and notices together under the application's base.
import { cp, mkdir, readdir } from 'node:fs/promises';
import { build } from 'esbuild';

const pkg = 'node_modules/walzerjs', out = 'public/walzer';
await mkdir(out, { recursive: true });
for (const file of await readdir(pkg + '/dist-lib')) {
  if (file.endsWith('.js')) await cp(pkg + '/dist-lib/' + file, out + '/' + file);
}
await cp(pkg + '/public/engine', out + '/engine', { recursive: true });
for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.txt']) await cp(pkg + '/' + file, out + '/' + file);
await build({
  entryPoints: ['src/audio/walzerCompiler.js'], outfile: out + '/compiler.js',
  bundle: true, format: 'iife', globalName: 'AMS_WALZER', minify: true,
  define: { 'import.meta.url': JSON.stringify('https://localhost/') }
});
