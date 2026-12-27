import { expect, test, vi } from 'vitest';
import { CircuitSession } from '../session.js';
import { blankProject, buildInput, buildKey, splitProject } from '../project.js';

function setup() {
  const board = splitProject(blankProject());
  const host = {
    board: () => board, data: board.circuit, controls: {}, signalNames: () => ['x', 'y'],
    compilerMode: 'browser', topology: () => ({ board: 'uno' }), prepare: async () => null,
    status: vi.fn(), publish: vi.fn(), mark: vi.fn(), reset: vi.fn(), log: vi.fn(),
    cache: vi.fn(), paint: vi.fn(), line: vi.fn(), send: vi.fn()
  };
  const serial = Object.assign(new EventTarget(), {
    connected: false, port: null, releasePort: vi.fn(), disconnect: vi.fn(), write: vi.fn()
  });
  const compiler = vi.fn();
  const worker = vi.fn(() => ({ postMessage: vi.fn(), terminate: vi.fn() }));
  const session = new CircuitSession(host, { serial, compiler, worker });
  const artifact = { source: board.code, buildKey: buildKey(buildInput(board)), hex: ':00000001FF' };
  return { board, host, serial, compiler, worker, session, artifact };
}

test('a matched imported artifact may simulate, but upload always compiles from the current sketch', async () => {
  const { board, serial, compiler, session, artifact, host } = setup();
  board.circuit.artifact = artifact;
  await session.run();
  expect(session.worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ hex: artifact.hex }));
  expect(compiler).not.toHaveBeenCalled();
  await session.stop();
  serial.connected = true;
  compiler.mockRejectedValue(new Error('StudentSketch.ino:4: error: invalid source'));
  await session.upload();
  expect(compiler).toHaveBeenCalledWith(buildInput(board), expect.anything());
  expect(host.mark).toHaveBeenCalledWith({ file: 'StudentSketch.ino', line: 4, message: 'invalid source' });
  expect(serial.releasePort).not.toHaveBeenCalled();
  expect(session.connected).toBe(true);
  session.destroy();
});

test('editing while compiling cancels the stale upload before the device is reset', async () => {
  const { board, serial, compiler, session, artifact, host } = setup();
  serial.connected = true;
  compiler.mockImplementation(async () => {
    board.code += '\n// later edit';
    return { ok: true, hex: artifact.hex };
  });
  await session.upload();
  expect(host.status).toHaveBeenCalledWith(expect.stringMatching(/changed during the build/), true);
  expect(serial.releasePort).not.toHaveBeenCalled();
  expect(host.cache).not.toHaveBeenCalled();
  session.destroy();
});

test('a late compiler result cannot start a stopped worker', async () => {
  const { compiler, worker, session, artifact, host } = setup();
  const gate = Promise.withResolvers();
  compiler.mockReturnValue(gate.promise);
  const task = session.run();
  await session.stop();
  gate.resolve({ ok: true, hex: artifact.hex });
  await task;
  expect(worker).not.toHaveBeenCalled();
  expect(host.cache).not.toHaveBeenCalled();
  expect(session.busy).toBe(false);
  session.destroy();
});

test('serial bytes and incomplete lines cannot leak between successive circuit runs', async () => {
  const { session, board, host, artifact } = setup();
  board.circuit.artifact = artifact;
  await session.run();
  const old = session.worker;
  const incoming = text => ({ data: { type: 'serial', bytes: [...new TextEncoder().encode(text)] } });
  old.onmessage(incoming('12,'));
  const queued = session.write([1, 2, 3]);
  await session.stop();
  await queued;
  await session.run();
  old.onmessage(incoming('33,44\n'));
  session.worker.onmessage(incoming('7,'));
  session.worker.onmessage(incoming('8\r\n'));
  expect(host.line.mock.calls).toEqual([['rx', '7,8', { x: 7, y: 8 }]]);
  expect(old.postMessage).toHaveBeenCalledTimes(1);
  session.destroy();
});
