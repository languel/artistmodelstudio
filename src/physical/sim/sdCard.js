// A sparse, volatile FAT16 volume. Single-block read/write commands used by
// Arduino SD.h. No access to host files or to the user's physical SD card.
export class MemoryCard {
  constructor() {
    this.blocks = new Map();
    this.idle = 1;
    this.deselect();
    const boot = new Uint8Array(512);
    const view = new DataView(boot.buffer);
    const word = (at, value) => view.setUint16(at, value, true);
    boot.set([0xeb, 0x3c, 0x90]);
    boot.set(new TextEncoder().encode('STUDIO  '), 3);
    word(11, 512);
    boot[13] = 1;
    word(14, 1);
    boot[16] = 2;
    word(17, 512);
    word(19, 16384);
    boot[21] = 0xf8;
    word(22, 64);
    word(24, 32);
    word(26, 64);
    boot[38] = 0x29;
    boot.set(new TextEncoder().encode('STUDIO     FAT16   '), 43);
    word(510, 0xaa55);
    this.blocks.set(0, boot);
    for (const first of [1, 65]) {
      const fat = new Uint8Array(512);
      fat.set([0xf8, 255, 255, 255]);
      this.blocks.set(first, fat);
    }
  }
  deselect() {
    this.command = [];
    this.response = [];
    this.writing = null;
    this.index = 0;
  }
  transfer(b) {
    if (this.index < this.response.length) return this.response[this.index++];
    if (this.writing != null) {
      if (!this.data) {
        if (b === 0xfe) this.data = [];
      } else {
        this.data.push(b);
        if (this.data.length === 514) {
          this.blocks.set(this.writing, Uint8Array.from(this.data.slice(0, 512)));
          this.writing = null;
          this.response = [5, 0, 255];
          this.index = 0;
        }
      }
      return 255;
    }
    if (!this.command.length && (b & 0xc0) !== 0x40) return 255;
    this.command.push(b);
    if (this.command.length === 6) {
      const [op, a, c, d, e] = this.command;
      const block = ((a << 24) | (c << 16) | (d << 8) | e) >>> 0;
      this.command = [];
      this.index = 0;
      this.response = this.reply(op & 63, block);
    }
    return 255;
  }
  reply(cmd, block) {
    switch (cmd) {
      case 0: this.idle = 1; return [1];
      case 8: return [this.idle, 0, 0, 1, 0xaa];
      case 55: return [this.idle];
      case 41: this.idle = 0; return [0];
      case 58: return [this.idle, 0xc0, 255, 128, 0];
      case 13: return [this.idle, 0];
      case 16: return [block === 512 ? 0 : 64];
      case 9: return [0, 254, 64, 14, 0, 50, 91, 89, 0, 0, 0, 15, 127, 128, 10, 64, 0, 1, 255, 255];
      case 17:
        if (block >= 16384) return [32];
        return [0, 254, ...(this.blocks.get(block) || new Uint8Array(512)), 255, 255];
      case 24:
        if (block >= 16384) return [32];
        this.writing = block;
        this.data = null;
        return [0];
      default: return [this.idle | 4];
    }
  }
}
