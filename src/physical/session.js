import { compileSketch } from './shared/compile/client.js';
import { SerialConnection } from './shared/serial/SerialConnection.js';
import { flashMega } from './shared/serial/AVRUploader.js';
import { flashUno } from './shared/serial/UnoUploader.js';
import { boardForId } from './shared/boards/boards.js';
import { buildInput, buildKey, matchingFirmware } from './project.js';
import { parseSignals } from './shared/serial/signals.js';

const createWorker = () => new Worker(new URL('./sim/worker.js', import.meta.url), { type: 'module' });

export function diagnostic(error) {
  const text = error?.message || String(error);
  const match = text.match(/([\w.-]+\.(?:ino|cpp|hpp|h|c)):(\d+)(?::\d+)?:\s*(?:fatal )?error:\s*([^\n]+)/);
  return { file: match?.[1], line: Number(match?.[2]) || 1, message: match?.[3] || text.split('\n')[0] };
}

/** Own exactly one transport. Port handles, worker state, and execution privileges never
 * go into a document. The same serial path serves simulation, monitor and linked sketches. */
export class CircuitSession {
  constructor(host, { serial = new SerialConnection(), compiler = compileSketch, worker = createWorker } = {}) {
    this.host = host;
    this.serial = serial;
    this.compiler = compiler;
    this.createWorker = worker;
    this.pending = '';
    this.decoder = new TextDecoder();
    this.generation = 0;
    this.queue = Promise.resolve();
    this.events = new AbortController();
    const options = { signal: this.events.signal };
    serial.addEventListener('bytes', e => this.receive(e.detail), options);
    serial.addEventListener('ended', () => this.stop(), options);
    serial.addEventListener('error', e => this.failure(e.detail), options);
    globalThis.navigator?.serial?.addEventListener?.('disconnect', e => {
      if (serial.port && (e.target === serial.port || e.port === serial.port)) this.stop();
    }, options);
  }
  get mode() { return this.serial.connected ? 'usb' : 'simulation'; }
  get connected() { return !!this.worker || (!this.serial.releasing && this.serial.connected); }
  get running() { return !!this.worker && !this.paused; }
  get busy() { return !!this.task || !!this.flashing || !!this.serial.releasing; }

  status(message, error = false) { if (!this.closed) this.host.status(message, error); }
  log(text) { if (text && !this.closed) this.host.log(String(text).trim()); }
  failure(err) {
    if (this.closed || err?.name === 'AbortError' || err?.name === 'NotFoundError') return;
    this.status(diagnostic(err).message, true);
    this.log(err.message);
  }
  async perform(fn) {
    if (this.busy || this.closed) return;
    const controller = this.task = new AbortController();
    const check = () => {
      if (controller.signal.aborted || this.closed) throw new DOMException('Cancelled', 'AbortError');
    };
    this.host.publish();
    try { await fn(check, controller.signal); }
    catch (err) { if (!controller.signal.aborted) this.failure(err); }
    finally {
      if (this.task === controller) this.task = null;
      if (!this.closed) this.host.publish();
    }
  }
  resetWorker() {
    this.generation++;
    this.worker?.terminate();
    this.worker = null;
    this.paused = false;
    this.pending = '';
    this.decoder = new TextDecoder();
    this.host.reset();
  }
  async stop() {
    if (this.flashing) return;
    this.task?.abort();
    this.resetWorker();
    try {
      if (this.serial.port) {
        const closed = this.serial.disconnect();
        if (!this.closed) this.host.publish();
        await closed;
      }
      this.status('Stopped');
    } catch (err) { this.failure(err); }
    if (!this.closed) this.host.publish();
  }
  pause() {
    if (!this.worker) return;
    this.paused = !this.paused;
    this.worker.postMessage({ type: 'pause', paused: this.paused });
    this.status(this.paused ? 'Paused' : 'Running');
    this.host.publish();
  }

  async firmware(check, signal, fresh) {
    const board = this.host.board(), input = buildInput(board), key = buildKey(input);
    const artifact = board.circuit.artifact;
    const current = () => {
      check();
      if (buildKey(buildInput(this.host.board())) !== key) throw Error('Sketch or target changed during the build. Compile again.');
    };
    // Imported HEX is a simulation optimization. Always rebuild from visible source for hardware.
    if (!fresh && matchingFirmware(artifact, input)) return { hex: artifact.hex, input, current };
    this.host.mark(null);
    const progress = message => {
      if (signal.aborted) return;
      this.status(message);
      if (message !== this.lastProgress) this.log(message);
      this.lastProgress = message;
    };
    let result;
    try {
      result = await this.compiler(input, { signal, progress, mode: this.host.compilerMode,
        url: (import.meta.env?.BASE_URL || '/') + '__ams/arduino/compile' });
      current();
      if (!result.ok || !result.hex?.trim().startsWith(':')) throw Error(result.stderr || 'Compiler returned no firmware.');
    } catch (err) {
      if (!signal.aborted) this.host.mark(diagnostic(err));
      throw err;
    }
    this.log(result.stdout);
    this.log(result.stderr);
    this.host.cache({ source: input.source, buildKey: key, hex: result.hex, compiler: result.backend });
    this.status('Compiled · ' + input.board.toUpperCase());
    return { hex: result.hex, input, current };
  }
  compile() { return this.perform((check, signal) => this.firmware(check, signal, true)); }

  run() {
    return this.perform(async (check, signal) => {
      if (this.serial.port) await this.serial.disconnect();
      check();
      this.resetWorker();
      this.host.publish();
      const topology = this.host.topology();
      const build = topology.board ? await this.firmware(check, signal, false) : null;
      const physics = await this.host.prepare();
      check();
      build?.current();
      for (const warning of topology.warnings || []) this.log(warning);
      const worker = this.worker = this.createWorker();
      worker.onmessage = ({ data }) => {
        if (this.worker !== worker) return;
        if (data.type === 'serial') this.receive(data.bytes);
        if (data.type === 'state') this.host.paint(data);
        if (data.type === 'error') { this.resetWorker(); this.failure(Error(data.message)); this.host.publish(); }
      };
      worker.onerror = event => {
        if (this.worker !== worker) return;
        this.resetWorker();
        this.failure(Error(event.message || 'Simulator failed to start.'));
        this.host.publish();
      };
      worker.postMessage({ type: 'start', hex: build?.hex, topology, controls: this.host.links?.controls ?? this.host.controls, physics });
      this.status(topology.board ? 'Running · ' + topology.board.toUpperCase() : 'Running · analog');
      this.host.publish(true);
    });
  }
  controlsChanged() { this.worker?.postMessage({ type: 'controls', controls: this.host.links?.controls ?? this.host.controls }); }

  async choose(check) {
    if (!globalThis.navigator?.serial) throw Error('Web Serial needs Chrome or Edge on HTTPS or localhost.');
    // Request synchronously within the trusted click. Cancellation keeps the previous session.
    const port = await navigator.serial.requestPort();
    check();
    if (this.serial.port === port) return;
    if (this.serial.port) await this.serial.disconnect();
    check();
    this.resetWorker();
    this.host.publish();
    await this.serial.connect({ port, baudRate: this.host.baud });
    if (this.closed || this.task?.signal.aborted) await this.serial.disconnect();
    check();
  }
  connect() {
    return this.perform(async check => {
      await this.choose(check);
      this.status('USB · ' + this.host.baud + ' baud');
      this.host.publish(true);
    });
  }
  setBaud() {
    if (!this.serial.connected) return;
    return this.perform(async check => {
      const port = await this.serial.releasePort();
      this.resetWorker();
      this.host.publish();
      check();
      await this.serial.reconnect(port, this.host.baud);
      if (this.closed || this.task?.signal.aborted) await this.serial.disconnect();
      check();
      this.status('USB · ' + this.host.baud + ' baud');
      this.host.publish(true);
    });
  }
  upload() {
    return this.perform(async (check, signal) => {
      buildInput(this.host.board());
      if (!this.serial.connected) await this.choose(check);
      const build = await this.firmware(check, signal, true);
      build.current();
      this.generation++;
      const port = await this.serial.releasePort();
      this.pending = '';
      this.decoder = new TextDecoder();
      this.host.publish();
      try {
        build.current();
        this.flashing = true;
        this.host.publish();
        const board = boardForId(build.input.board);
        const progress = message => this.status(message);
        if (board.id === 'mega') await flashMega(port, build.hex, progress);
        else await flashUno(port, build.hex, progress, board.id);
        this.status('Uploaded and verified · ' + board.id.toUpperCase());
      } finally {
        this.flashing = false;
        if (!this.closed && !signal.aborted) {
          await this.serial.reconnect(port, this.host.baud);
          if (this.closed || signal.aborted) await this.serial.disconnect();
          else this.host.publish(true);
        }
      }
    });
  }

  display(bytes) {
    return this.host.data.api === 'firmata'
      ? Array.from(bytes, n => n.toString(16).padStart(2, '0')).join(' ')
      : new TextDecoder().decode(bytes).trim();
  }
  receive(bytes) {
    const data = Uint8Array.from(bytes), lines = [];
    if (this.host.data.api === 'firmata') {
      this.host.line('rx', this.display(data));
      this.host.send('serial-data', { bytes: data, lines });
      return;
    }
    const chunks = (this.pending + this.decoder.decode(data, { stream: true })).split('\n');
    this.pending = chunks.pop().slice(-8192);
    for (const raw of chunks) {
      const line = raw.trim();
      if (!line) continue;
      const values = parseSignals(line);
      // Receiver-specific @receive aliases are applied inside each frame.
      lines.push({ line, values: { ...values } });
      const fields = line.split(/[,\s]+/);
      for (const [index, name] of this.host.signalNames().entries()) {
        if (Number.isFinite(Number(fields[index]))) values[name] = Number(fields[index]);
      }
      this.host.line('rx', line, values);
    }
    this.host.send('serial-data', { bytes: data, lines });
  }
  write(bytes) {
    if (!this.connected || this.closed || this.flashing) return;
    const generation = this.generation;
    if ((this.queuedBytes || 0) + bytes.length > 65536) {
      this.status('Serial queue full. Reduce the send rate.', true);
      return;
    }
    this.queuedBytes = (this.queuedBytes || 0) + bytes.length;
    this.queue = this.queue.then(async () => {
      if (!this.connected || generation !== this.generation) return;
      if (this.serial.connected) await this.serial.write(bytes);
      else this.worker?.postMessage({ type: 'write', bytes: Array.from(bytes) });
      this.host.line('tx', this.display(bytes));
    }).catch(err => this.failure(err)).finally(() => { this.queuedBytes -= bytes.length; });
    return this.queue;
  }
  destroy() {
    this.closed = true;
    this.events.abort();
    this.task?.abort();
    if (!this.flashing) this.stop();
  }
}
