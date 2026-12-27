/** Optional local development compiler. Static deployments use the browser worker. */
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { boards } from '../src/physical/shared/boards/boards.js';
import { validateCompileInput } from '../src/physical/shared/compile/sketch.js';

export async function compileLocal(input, signal) {
  validateCompileInput(input);
  const { source, files = {}, board } = input;
  const dir = await mkdtemp(join(tmpdir(), 'ams-arduino-'));
  try {
    const sketch = join(dir, 'StudentSketch'), output = join(dir, 'out');
    await mkdir(sketch);
    await writeFile(join(sketch, 'StudentSketch.ino'), source);
    for (const [name, text] of Object.entries(files)) await writeFile(join(sketch, name), text);
    const { stdout, stderr } = await promisify(execFile)('arduino-cli',
      ['compile', '--fqbn', boards[board].fqbn, '--output-dir', output, sketch],
      { cwd: dir, signal, timeout: 120000, maxBuffer: 2 ** 20 });
    return { ok: true, stdout, stderr, hex: await readFile(join(output, 'StudentSketch.ino.hex'), 'utf8') };
  } finally { await rm(dir, { recursive: true, force: true }); }
}

export function arduinoCompiler() {
  return {
    name: 'studio-arduino-cli',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__ams/arduino/compile', async (req, res) => {
        const reply = (status, data) => {
          if (res.destroyed) return;
          res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify(data));
        };
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
        const host = req.headers.host;
        if (!local || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
          !['http://' + host, 'https://' + host].includes(req.headers.origin) ||
          req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) {
          return reply(403, { ok: false, stderr: 'Use the local Studio development server to compile with Arduino CLI.' });
        }
        const controller = new AbortController();
        res.once('close', () => controller.abort());
        try {
          const chunks = [];
          let length = 0;
          for await (const chunk of req) {
            length += chunk.length;
            if (length > 2 ** 20) return reply(413, { ok: false, stderr: 'Sketch request is too large.' });
            chunks.push(chunk);
          }
          reply(200, await compileLocal(JSON.parse(Buffer.concat(chunks).toString()), controller.signal));
        } catch (error) {
          reply(400, { ok: false, stderr: error.code === 'ENOENT' ? 'Arduino CLI was not found. Choose Browser compiler or install arduino-cli.' : error.stderr || error.message });
        }
      });
    }
  };
}
