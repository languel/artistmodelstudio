import { test, expect } from 'vitest';
import { flashMega } from '../shared/serial/AVRUploader.js';
import { parseHex } from '../shared/serial/UnoUploader.js';

function bootloader({ signature = 0x98, corrupt = false } = {}) {
  let rx, address = 0;
  const check = bytes => bytes.reduce((a, b) => a ^ b, 0);
  const flash = new Uint8Array(262144).fill(255);
  const port = {
    flash, writes: 0, closed: false,
    async open({ baudRate }) {
      expect(baudRate).toBe(115200);
      this.readable = new ReadableStream({ start(controller) { rx = controller; } });
      this.writable = new WritableStream({ write(packet) {
        expect(check(packet)).toBe(0);
        const [start, seq, hi, lo, token, cmd] = packet;
        expect([start, hi * 256 + lo, token]).toEqual([27, packet.length - 6, 14]);
        const data = packet.slice(5, -1);
        const reply = [cmd, 0];
        switch (cmd) {
          case 1: reply.push(8, ...new TextEncoder().encode('AVRISP_2')); break;
          case 0x1b: reply.push([30, signature, 1][data[4]], 0); break;
          case 6: address = 2 * ((data[2] << 16) + (data[3] << 8) + data[4]); break;
          case 0x13: flash.set(data.slice(10), address); port.writes++; break;
          case 0x14: reply.push(...flash.slice(address, address + 256), 0); if (corrupt) reply[3] ^= 1; break;
          case 0x10: case 0x11: break;
          default: throw Error('Unexpected command');
        }
        const frame = [27, seq, reply.length >> 8, reply.length & 255, 14, ...reply];
        rx.enqueue(Uint8Array.from(frame.slice(0, 3)));
        rx.enqueue(Uint8Array.from([...frame.slice(3), check(frame)]));
      } });
    },
    async setSignals() {},
    async close() {
      expect(this.readable.locked || this.writable.locked).toBe(false);
      this.closed = true;
    }
  };
  return port;
}
const sample = ':0400000001020304F2\n:00000001FF';
test('STK500v2 checks the chip, writes pages, verifies split replies and releases both locks', async () => {
  const port = bootloader();
  await flashMega(port, sample);
  expect(port.closed).toBe(true);
  expect(port.writes).toBe(1);
  expect([...port.flash.slice(0, 5)]).toEqual([1, 2, 3, 4, 255]);
});
test('Mega refuses a different device before writing, and catches mismatched flash', async () => {
  const wrong = bootloader({ signature: 0x95 });
  await expect(flashMega(wrong, sample)).rejects.toThrow(/ATmega2560/);
  expect(wrong.writes).toBe(0);
  expect(wrong.closed).toBe(true);
  const bad = bootloader({ corrupt: true });
  await expect(flashMega(bad, sample)).rejects.toThrow(/Verification failed/);
  expect(bad.closed).toBe(true);
});
test('Mega supports high flash addresses while protecting the boot section', () => {
  const hex = ':020000040002F8\n' + sample;
  expect(parseHex(hex, 253952, 256)[131072]).toBe(1);
  expect(() => parseHex(hex)).toThrow(/application flash/);
  expect(() => parseHex(':020000040004F6\n' + sample, 253952, 256)).toThrow(/application flash/);
});
