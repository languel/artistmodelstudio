// The protocol clocks and the RTC both advance on emulated CPU cycles. No
// browser timers or host clock reads, so pausing a lesson pauses every device.
import { OLED, TFT } from './screens.js';
import { MemoryCard } from './sdCard.js';
import { AVRTWI, twiConfig, AVRSPI, spiConfig, AVREEPROM, eepromConfig, EEPROMMemoryBackend } from 'avr8js';

export function busDevices(diagram, board, id, equal, warnings) {
  if (!board) return [];
  const devices = [];
  const [data, clock] = board === 'mega' ? ['20', '21'] : ['A4', 'A5'];
  for (const part of diagram.parts) {
    const { type, attrs = {} } = part;
    const lcd = type.startsWith('wokwi-lcd') && attrs.pins === 'i2c';
    const rtc = type === 'wokwi-ds1307';
    const imu = type === 'wokwi-mpu6050';
    const oled = type === 'wokwi-ssd1306';
    if (!lcd && !rtc && !imu && !oled) continue;
    const linked = (pin, terminal) => equal(part.id + ':' + pin, id + ':' + terminal);
    const high = pin => linked(pin, '5V') || (imu && linked(pin, '3.3V'));
    const supply = oled ? high('VIN') || linked('3V3', '3.3V') : high(rtc ? '5V' : 'VCC');
    const powered = supply && linked('GND', 'GND.1');
    const wired = powered && linked(oled ? 'DATA' : 'SDA', data) && linked(oled ? 'CLK' : 'SCL', clock);
    const address = lcd || oled ? Number(attrs.i2cAddress ?? (lcd ? 0x27 : 0x3c)) : imu && high('AD0') ? 0x69 : 0x68;
    const device = { id: part.id, type, attrs, powered, wired, address };
    if (!wired) warnings.push(part.id + ': connect power, ground, SDA (' + data + ') and SCL (' + clock + ').');
    else if (!Number.isInteger(address) || address < 8 || address > 119) {
      device.wired = false;
      warnings.push(part.id + ': invalid I2C address.');
    }
    devices.push(device);
  }
  for (const d of devices) {
    if (!d.wired) continue;
    const same = devices.filter(p => p.wired && p.address === d.address);
    if (same.length > 1) {
      warnings.push('I2C address conflict at 0x' + d.address.toString(16) + ' on ' + same.map(p => p.id).join(', '));
      for (const p of same) p.wired = false;
    }
  }
  return devices;
}

export function spiDevices(parts, kind, id, target, equal, warnings) {
  const [mosi, miso, sck] = kind === 'mega' ? ['51', '50', '52'] : ['11', '12', '13'];
  const devices = [];
  for (const part of parts) {
    const card = part.type === 'wokwi-microsd-card';
    if (!card && part.type !== 'wokwi-ili9341') continue;
    const pin = name => target(part.id + ':' + name);
    const wired = (name, to) => equal(part.id + ':' + name, id + ':' + to);
    const cs = pin('CS'), dc = pin('D/C');
    if (!(wired('VCC', '5V') || wired('VCC', '3.3V')) || !wired('GND', 'GND.1') ||
        !wired('SCK', sck) || !wired(card ? 'DI' : 'MOSI', mosi) ||
        (card ? !wired('DO', miso) : dc == null) || (cs == null && !wired('CS', 'GND.1'))) {
      warnings.push(part.id + ': check power, ground, chip select and hardware SPI wiring.');
      continue;
    }
    devices.push({ id: part.id, card, cs, dc });
  }
  return devices;
}

const bcd = n => (Math.floor(n / 10) << 4) | (n % 10);
const decimal = b => (b >> 4) * 10 + (b & 15);
function clockChip(part, now) {
  const r = new Uint8Array(64);
  const start = Date.parse(part.attrs.startTime || '2000-01-01T00:00:00Z');
  let date = new Date(Number.isFinite(start) ? start : Date.UTC(2000, 0, 1));
  let epoch = 0, weekday = date.getUTCDay() + 1;
  function refresh() {
    if (r[0] & 128) return;
    const elapsed = Math.floor(now()) - epoch;
    const d = new Date(+date + elapsed * 1000);
    const hour = d.getUTCHours();
    const days = Math.floor(+d / 86400000) - Math.floor(+date / 86400000);
    r.set([bcd(d.getUTCSeconds()), bcd(d.getUTCMinutes()),
      r[2] & 64 ? 64 | (hour >= 12 ? 32 : 0) | bcd(hour % 12 || 12) : bcd(hour),
      (weekday - 1 + days) % 7 + 1, bcd(d.getUTCDate()), bcd(d.getUTCMonth() + 1), bcd(d.getUTCFullYear() % 100)]);
  }
  refresh();
  return {
    registers: r, refresh,
    commit() {
      epoch = Math.floor(now());
      weekday = r[3] || 1;
      const hour = r[2] & 64 ? decimal(r[2] & 31) % 12 + (r[2] & 32 ? 12 : 0) : decimal(r[2] & 63);
      date = new Date(Date.UTC(2000 + decimal(r[6]), decimal(r[5]) - 1, decimal(r[4]), hour, decimal(r[1]), decimal(r[0] & 127)));
    }
  };
}

function motionChip(part, controls) {
  const registers = new Uint8Array(128);
  const view = new DataView(registers.buffer);
  registers[0x75] = 0x68;
  registers[0x6b] = 0x40;
  return {
    registers,
    refresh() {
      if (registers[0x6b] & 0x80) {
        registers.fill(0);
        registers[0x6b] = 0x40;
      }
      registers[0x75] = 0x68;
      if (registers[0x6b] & 0x40) return;
      const values = controls()[part.id] || [];
      const sample = (offset, value) => view.setInt16(offset, Math.max(-32768, Math.min(32767, Math.round(value))));
      const accel = 16384 >> ((registers[0x1c] >> 3) & 3);
      const gyro = 131 / (1 << ((registers[0x1b] >> 3) & 3));
      for (let i = 0; i < 3; i++) {
        sample(0x3b + 2 * i, accel * (values[i] ?? (i === 2 ? 1 : 0)));
        sample(0x43 + 2 * i, gyro * (values[i + 3] ?? 0));
      }
      sample(0x41, (Number(part.attrs.temperature ?? 25) - 36.53) * 340);
      registers[0x3a] = 1;
    }
  };
}

export function registerDevice(chip) {
  let pointer = 0, first, dirty = false;
  const data = chip.registers;
  return {
    begin() { first = true; chip.refresh(); },
    write(value) {
      if (first) { pointer = value % data.length; first = false; return; }
      data[pointer] = value;
      if (pointer <= 6) dirty = true;
      pointer = (pointer + 1) % data.length;
    },
    read() {
      const value = data[pointer];
      pointer = (pointer + 1) % data.length;
      return value;
    },
    end() { if (dirty) chip.commit?.(); dirty = false; }
  };
}

export function installBuses(runtime, frequency) {
  const { cpu, topology, peripherals } = runtime;
  const mega = runtime.kind === 'mega';
  const memory = new EEPROMMemoryBackend(mega ? 4096 : 1024);
  runtime.eeprom = new AVREEPROM(cpu, memory, mega ? { ...eepromConfig, eepromReadyInterrupt: 60 } : eepromConfig);
  runtime.spi = new AVRSPI(cpu, mega ? { ...spiConfig, spiInterrupt: 48 } : spiConfig, frequency);
  const screens = new Map();
  const spiDevices = (topology.spi || []).map(p => {
    const device = p.card ? new MemoryCard() : new TFT();
    if (!p.card) screens.set(p.id, device);
    return { ...p, device };
  });
  const high = n => {
    const [port, bit] = runtime.pin(n);
    return port.pinState(bit) === 1;
  };
  if (spiDevices.length) runtime.selectSPI = () => {
    for (const p of spiDevices) {
      const selected = p.cs == null || !high(p.cs);
      if (!selected && p.selected) p.device.deselect?.();
      p.selected = selected;
    }
  };
  runtime.selectSPI?.();
  runtime.spi.onByte = value => {
    let reply = 255;
    for (const p of spiDevices) if (p.selected) reply &= p.device.transfer(value, !p.card && high(p.dc));
    cpu.addClockEvent(() => runtime.spi.completeTransfer(reply), runtime.spi.transferCycles);
  };
  runtime.screenChanges = () => {
    const changes = {};
    for (const [id, screen] of screens) if (screen.dirty) changes[id] = screen.snapshot();
    return changes;
  };
  const twi = runtime.twi = new AVRTWI(cpu, mega ? { ...twiConfig, twiInterrupt: 78 } : twiConfig, frequency);
  const devices = new Map();
  for (const p of topology.i2c || []) {
    if (!p.wired) continue;
    if (p.type === 'wokwi-ssd1306') {
      const screen = new OLED();
      screens.set(p.id, screen);
      devices.set(p.address, screen);
      continue;
    }
    const device = p.type === 'wokwi-ds1307' ? registerDevice(clockChip(p, () => cpu.cycles / frequency))
      : p.type === 'wokwi-mpu6050' ? registerDevice(motionChip(p, () => runtime.controls))
      : { write: byte => peripherals.lcdByte(p, byte), read: () => 255 };
    devices.set(p.address, device);
  }
  let active;
  const schedule = done => cpu.addClockEvent(done, Math.ceil(9 * frequency / twi.sclFrequency));
  function finish() { active?.end?.(); active = undefined; }
  twi.eventHandler = {
    start() { finish(); twi.completeStart(); },
    stop() { finish(); twi.completeStop(); },
    connectToSlave(address) {
      active = devices.get(address);
      active?.begin?.();
      schedule(() => twi.completeConnect(!!active));
    },
    writeByte(value) {
      active?.write(value);
      schedule(() => twi.completeWrite(!!active));
    },
    readByte() {
      const byte = active?.read() ?? 255;
      schedule(() => twi.completeRead(byte));
    }
  };
}
