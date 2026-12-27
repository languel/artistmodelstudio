// Compact display RAM travels to the UI only when the program changes it.
export class OLED {
  constructor() {
    this.memory = new Uint8Array(1024);
    this.x = this.page = this.x0 = this.y0 = 0;
    this.x1 = 127; this.y1 = 7;
    this.mode = 2;
    this.dirty = true;
    this.args = [];
  }
  begin() { this.control = null; }
  read() { return 255; }
  write(value) {
    if (this.control == null) { this.control = value; return; }
    if (this.control & 64) {
      this.memory[this.page * 128 + this.x] = value;
      this.dirty = true;
      if (this.mode === 1) {
        if (++this.page > this.y1) {
          this.page = this.y0;
          if (++this.x > this.x1) this.x = this.x0;
        }
      } else if (++this.x > this.x1) {
        this.x = this.x0;
        if (this.mode === 0 && ++this.page > this.y1) this.page = this.y0;
      }
    } else this.command(value);
    if (this.control & 128) this.control = null;
  }
  command(value) {
    if (this.remaining) {
      this.args.push(value);
      if (--this.remaining) return;
      const [a, b] = this.args;
      if (this.op === 0x20) this.mode = a & 3;
      if (this.op === 0x21) { this.x = this.x0 = a & 127; this.x1 = b & 127; }
      if (this.op === 0x22) { this.page = this.y0 = a & 7; this.y1 = b & 7; }
      return;
    }
    this.op = value;
    this.args = [];
    if ([0x20, 0x81, 0x8d, 0xa8, 0xd3, 0xd5, 0xd9, 0xda, 0xdb].includes(value)) this.remaining = 1;
    else if (value === 0x21 || value === 0x22) this.remaining = 2;
    else if (value < 16) this.x = (this.x & 112) | value;
    else if (value < 32) this.x = (this.x & 15) | ((value & 7) << 4);
    else if ((value & 248) === 0xb0) this.page = value & 7;
    else if (value === 0xae || value === 0xaf) this.on = value === 0xaf;
    else if (value === 0xa6 || value === 0xa7) this.inverse = value === 0xa7;
    else if (value === 0xa4 || value === 0xa5) this.all = value === 0xa5;
    this.dirty = true;
  }
  snapshot() {
    this.dirty = false;
    return { oled: this.memory, displayOn: !!this.on, inverse: !!this.inverse, all: !!this.all };
  }
}

export class TFT {
  constructor() {
    this.memory = new Uint16Array(240 * 320);
    this.reset();
  }
  reset() {
    this.x0 = this.y0 = this.orientation = 0;
    this.x1 = 239; this.y1 = 319;
    this.on = this.inverse = false;
    this.dirty = true;
    this.memory.fill(0);
  }
  transfer(value, data) {
    if (!data) {
      this.op = value;
      this.count = 0;
      this.pending = 0;
      if (value === 1) this.reset();
      if (value === 0x2c) { this.x = this.x0; this.y = this.y0; }
      if (value === 0x28 || value === 0x29) { this.on = value === 0x29; this.dirty = true; }
      if (value === 0x20 || value === 0x21) { this.inverse = value === 0x21; this.dirty = true; }
    } else if (this.op === 0x36) {
      this.orientation = value;
    } else if (this.op === 0x2a || this.op === 0x2b) {
      this.pending = (this.pending << 8) | value;
      if (++this.count === 4) {
        const start = this.pending >>> 16, end = this.pending & 65535;
        if (this.op === 0x2a) { this.x0 = start; this.x1 = end; }
        else { this.y0 = start; this.y1 = end; }
      }
    } else if (this.op === 0x2c || this.op === 0x3c) {
      if (!(this.count++ & 1)) { this.pending = value << 8; return 255; }
      const swap = this.orientation & 32;
      let x = swap ? this.y : this.x;
      let y = swap ? this.x : this.y;
      if (!(this.orientation & 64)) x = 239 - x;
      if (this.orientation & 128) y = 319 - y;
      if (x >= 0 && x < 240 && y >= 0 && y < 320) this.memory[y * 240 + x] = this.pending | value;
      if (++this.x > this.x1) { this.x = this.x0; if (++this.y > this.y1) this.y = this.y0; }
      this.dirty = true;
    }
    return 255;
  }
  snapshot() {
    this.dirty = false;
    return { tft: this.memory, displayOn: this.on, inverse: this.inverse };
  }
}

export function paintScreen(el, state) {
  if (state.oled) {
    const pixels = el.imageData.data;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
      const bit = state.oled[(y >> 3) * 128 + x] & (1 << (y & 7));
      const lit = state.displayOn && (!!(state.all || bit) !== state.inverse);
      const i = (y * 128 + x) * 4;
      pixels[i] = lit ? 193 : 8;
      pixels[i + 1] = lit ? 242 : 17;
      pixels[i + 2] = lit ? 255 : 26;
      pixels[i + 3] = 255;
    }
    el.redraw();
  } else if (el.canvas) {
    const ctx = el.canvas.getContext('2d');
    const image = ctx.createImageData(240, 320);
    for (let i = 0; i < state.tft.length; i++) {
      const color = state.displayOn ? state.tft[i] ^ (state.inverse ? 65535 : 0) : 0;
      image.data[4 * i] = (color >> 11) * 255 / 31;
      image.data[4 * i + 1] = ((color >> 5) & 63) * 255 / 63;
      image.data[4 * i + 2] = (color & 31) * 255 / 31;
      image.data[4 * i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }
}
