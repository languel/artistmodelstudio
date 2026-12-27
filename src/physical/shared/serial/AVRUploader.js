// Mega 2560 STK500v2 over the same Web Serial port the monitor released.
// Packet layout follows ArduinoCore-avr bootloaders/stk500v2/stk500boot.c.
import { parseHex } from './UnoUploader.js';

const xor = bytes => bytes.reduce((sum, byte) => sum ^ byte, 0);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function flashMega(port, hex, progress = () => {}) {
  const firmware = parseHex(hex, 253952, 256);
  let reader, writer, pending, seq = 1;
  const rx = [];
  async function take(n, deadline) {
    while (rx.length < n) {
      let timer;
      try {
        pending ||= reader.read();
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Mega bootloader response timed out.')), Math.max(0, deadline - Date.now()));
        });
        const { value, done } = await Promise.race([pending, timeout]);
        pending = null;
        if (done) throw Error('Upload port disconnected.');
        rx.push(...value);
      } finally { clearTimeout(timer); }
    }
    return rx.splice(0, n);
  }
  async function command(data, timeout = 2000) {
    const packet = [0x1b, seq, data.length >> 8, data.length & 255, 0x0e, ...data];
    await writer.write(Uint8Array.from([...packet, xor(packet)]));
    const deadline = Date.now() + timeout;
    while (true) {
      if (Date.now() >= deadline) throw Error('Mega bootloader response timed out.');
      if ((await take(1, deadline))[0] !== 0x1b) continue;
      const header = await take(4, deadline);
      const size = header[1] * 256 + header[2];
      if (header[3] !== 0x0e || size < 2 || size > 300) throw Error('Invalid Mega bootloader header.');
      const body = await take(size + 1, deadline);
      if (xor([0x1b, ...header, ...body])) throw Error('Invalid Mega bootloader checksum.');
      if (header[0] !== seq) continue;
      if (body[0] !== data[0] || body[1] !== 0) throw Error('Mega rejected bootloader command ' + data[0]);
      seq = (seq + 1) & 255;
      return body.slice(2, -1);
    }
  }
  await port.open({ baudRate: 115200 });
  try {
    reader = port.readable.getReader();
    writer = port.writable.getWriter();
    progress('Resetting ATmega2560…');
    await port.setSignals({ dataTerminalReady: false, requestToSend: false });
    await delay(250);
    await port.setSignals({ dataTerminalReady: true, requestToSend: false });
    await delay(80);
    for (let attempt = 0; ; attempt++) {
      try { await command([1], 350); break; }
      catch (e) { if (attempt >= 5 || !/timed out/.test(e.message)) throw e; }
    }
    await command([0x10, 200, 100, 25, 32, 0, 0x53, 3, 0xac, 0x53, 0, 0]);
    for (const [i, expected] of [0x1e, 0x98, 0x01].entries()) {
      const [signature, status] = await command([0x1b, 4, 0x30, 0, i, 0]);
      if (signature !== expected || status !== 0) throw Error('Device is not an ATmega2560. Upload stopped.');
    }
    for (const verify of [false, true]) {
      for (let address = 0; address < firmware.length; address += 256) {
        const word = address / 2;
        await command([6, 0x80, word >> 16, (word >> 8) & 255, word & 255]);
        const page = firmware.subarray(address, address + 256);
        if (!verify) {
          await command([0x13, 1, 0, 0xc1, 10, 0x40, 0x4c, 0x20, 0, 0, ...page]);
        } else {
          const reply = await command([0x14, 1, 0, 0x20]);
          if (reply.length !== 257 || reply[256] !== 0 || page.some((byte, i) => byte !== reply[i]))
            throw Error('Verification failed at byte ' + address);
        }
        progress((verify ? 'Verifying' : 'Writing') + ' firmware · ' + Math.round(100 * (address + 256) / firmware.length) + '%');
      }
    }
    await command([0x11, 1, 1]);
  } finally {
    await reader?.cancel().catch(() => {});
    reader?.releaseLock();
    writer?.releaseLock();
    await port.close();
  }
}
