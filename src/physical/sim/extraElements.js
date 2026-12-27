import { LitElement, html, svg, css } from "lit";
import { extraCatalog } from "./extraCatalog.js";
class ModuleSymbol extends LitElement {
  static properties = {
    energized: { type: Boolean },
    active: { type: Boolean },
  };
  static styles = css`
    :host {
      display: inline-block;
    }
    svg {
      display: block;
    }
    text {
      font-family: system-ui;
      font-size: 8px;
      fill: #eee;
    }
    .pin {
      fill: #baa77e;
    }
    .board {
      fill: #3e5963;
      stroke: #91a1a5;
    }
  `;
  get definition() {
    return extraCatalog.find((e) => e.type === this.tagName.toLowerCase());
  }
  get pinInfo() {
    return this.definition.pins.map((name, i) => ({
      name,
      x: i < this.definition.pins.length / 2 ? 3 : 137,
      y: 18 + (i % (this.definition.pins.length / 2)) * 16,
      signals: [],
    }));
  }
  render() {
    const relay = this.tagName.toLowerCase().includes("relay");
    const h = relay ? 90 : 150;
    return html`<svg width="140" height=${h} viewBox=${`0 0 140 ${h}`}>
      <rect class="board" x="3" y="3" width="134" height=${h - 6} rx="5" />
      <rect
        x="47"
        y="30"
        width="46"
        height="35"
        rx="3"
        fill=${this.energized ? "#799b85" : "#526b83"}
      />
      <text x="70" y="22" text-anchor="middle">
        ${relay ? "RELAY" : "A4988"}
      </text>
      ${relay ? svg`<path d=${this.energized ? "M55 50 L83 40" : "M55 50 L83 60"} stroke="#eee" stroke-width="2"/>` : svg`<text x="70" y="51" text-anchor="middle">STEP / DIR</text>`}${this.pinInfo.map((p) => svg`<circle class="pin" cx=${p.x} cy=${p.y} r="2.5"/><text x=${p.x === 3 ? 10 : 130} y=${p.y + 3} text-anchor=${p.x === 3 ? "start" : "end"}>${p.name}</text>`)}
    </svg>`;
  }
}
class RelaySymbol extends ModuleSymbol {}
class DriverSymbol extends ModuleSymbol {}
class PixelStrip extends LitElement {
  static properties = { pixels: { type: Number }, colors: { state: true } };
  static styles = css`
    :host {
      display: inline-block;
    }
    svg {
      display: block;
    }
    text {
      font: 7px system-ui;
      fill: #eee;
    }
  `;
  constructor() {
    super();
    this.pixels = 8;
    this.colors = [];
  }
  get pinInfo() {
    return [
      { name: "VCC", x: 4, y: 8, signals: [] },
      { name: "GND", x: 4, y: 20, signals: [] },
      { name: "DIN", x: 4, y: 32, signals: [] },
      { name: "DOUT", x: this.width - 4, y: 32, signals: [] },
    ];
  }
  get width() {
    return Math.max(100, Math.min(256, this.pixels) * 20 + 40);
  }
  setPixel(index, color) {
    this.colors[index] = color;
    this.requestUpdate();
  }
  reset() {
    this.colors = [];
    this.requestUpdate();
  }
  render() {
    return html`<svg
      width=${this.width}
      height="42"
      viewBox=${`0 0 ${this.width} 42`}
    >
      <rect
        x="4"
        y="2"
        width=${this.width - 8}
        height="38"
        rx="4"
        fill="#333"
      />
      ${Array.from({ length: Math.min(256, this.pixels) }, (_, i) => {
        const c = this.colors[i] || { r: 0, g: 0, b: 0 };
        return svg`<rect x=${25 + i * 20} y="11" width="14" height="18" rx="2" fill=${`rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`} stroke="#999"/>`;
      })}${this.pinInfo.map((p) => svg`<circle cx=${p.x} cy=${p.y} r="2" fill="#c6b98a"/>`)}
    </svg>`;
  }
  updated(changes) {
    if (changes.has("pixels"))
      this.dispatchEvent(new CustomEvent("pininfo-change"));
  }
}
if (!customElements.get("wokwi-relay-module"))
  customElements.define("wokwi-relay-module", RelaySymbol);
if (!customElements.get("wokwi-a4988"))
  customElements.define("wokwi-a4988", DriverSymbol);
if (!customElements.get("wokwi-led-strip"))
  customElements.define("wokwi-led-strip", PixelStrip);

class DCMotor extends LitElement {
  static properties = { angle: { type: Number }, rpm: { type: Number } };
  static styles = css`
    :host {
      display: inline-block;
    }
    svg {
      display: block;
    }
    text {
      font: 600 10px system-ui, -apple-system, sans-serif;
      fill: var(--ui-text, #e6e8e6);
      paint-order: stroke;
      stroke: var(--ui-bg, transparent);
      stroke-width: 2.5px;
      stroke-linejoin: round;
    }
  `;
  constructor() {
    super();
    this.angle = 0;
    this.rpm = 0;
  }
  get pinInfo() {
    return [
      { name: "+", x: 6, y: 28, signals: [] },
      { name: "-", x: 6, y: 52, signals: [] },
    ];
  }
  render() {
    const gear = this.tagName === "P5COMP-GEAR-MOTOR";
    return html`<svg width="126" height="100" viewBox="0 0 126 100">
      <path d="M6 28H25 M6 52H25" stroke="#999" stroke-width="3" />
      <rect
        x="23"
        y="13"
        width="66"
        height="55"
        rx="8"
        fill=${gear ? "#e8bd53" : "#b9c3c7"}
        stroke="#657078"
      />
      <circle cx="73" cy="40" r="21" fill="#e6e9e8" stroke="#657078" />
      <g transform=${`rotate(${this.angle % 360} 73 40)`}>
        <path d="M73 40L90 40" stroke="#345d73" stroke-width="4" />
        <circle cx="73" cy="40" r="4" fill="#657078" />
      </g>
      <circle cx="6" cy="28" r="3" fill="#c47960" />
      <circle cx="6" cy="52" r="3" fill="#56636a" />
      <text x="10" y="24">+</text>
      <text x="10" y="65">−</text>
      <text x="60" y="82" text-anchor="middle">
        ${gear ? "GEAR" : "DC"} · ${Math.round(this.rpm)} rpm
      </text>
    </svg>`;
  }
}
class GearMotor extends DCMotor {}
class HBridge extends ModuleSymbol {
  get pinInfo() {
    const left = [
      "VCC",
      "GND",
      "VMOT",
      "ENA",
      "IN1",
      "IN2",
      "IN3",
      "IN4",
      "ENB",
    ];
    const right = ["OUT1", "OUT2", "OUT3", "OUT4"];
    return [
      ...left.map((name, i) => ({ name, x: 3, y: 18 + i * 16, signals: [] })),
      ...right.map((name, i) => ({
        name,
        x: 137,
        y: 42 + i * 24,
        signals: [],
      })),
    ];
  }
  render() {
    return html`<svg width="140" height="162" viewBox="0 0 140 162">
      <rect class="board" x="3" y="3" width="134" height="156" rx="5" />
      <text x="75" y="20" text-anchor="middle">H-BRIDGE</text>
      <rect x="52" y="47" width="35" height="68" rx="3" fill="#30383d" />
      ${this.pinInfo.map((p) => svg`<circle class="pin" cx=${p.x} cy=${p.y} r="2.5"/><text x=${p.x === 3 ? 10 : 130} y=${p.y + 3} text-anchor=${p.x === 3 ? "start" : "end"}>${p.name}</text>`)}
    </svg>`;
  }
}
class ACSource extends LitElement {
  static properties = {
    volts: { type: Number },
    frequency: { type: Number },
  };
  static styles = css`
    :host { display: inline-block; }
    svg { display: block; }
    text { font-family: system-ui, sans-serif; fill: #e6e8e6; }
  `;
  constructor() {
    super();
    this.volts = 120;
    this.frequency = 60;
  }
  get pinInfo() {
    return [
      { name: "L", x: 76, y: 24, signals: [] },
      { name: "N", x: 76, y: 56, signals: [] },
    ];
  }
  render() {
    return html`<svg width="80" height="80" viewBox="0 0 80 80">
      <rect x="4" y="4" width="68" height="72" rx="8" fill="#2c3034" stroke="#c45b4a" stroke-width="1.6" />
      <circle cx="34" cy="36" r="18" fill="#1e2124" stroke="#e8bd53" stroke-width="1.5" />
      <path d="M22 36 Q28 24 34 36 T46 36" fill="none" stroke="#e8bd53" stroke-width="2.2" stroke-linecap="round" />
      <text x="34" y="66" text-anchor="middle" font-size="8.5" font-weight="600">${this.volts}V~ ${this.frequency}Hz</text>
      <circle cx="76" cy="24" r="3" fill="#d96b52" />
      <text x="68" y="27" text-anchor="end" font-size="8" fill="#f0a290">L</text>
      <circle cx="76" cy="56" r="3" fill="#6b96b8" />
      <text x="68" y="59" text-anchor="end" font-size="8" fill="#9bc0dc">N</text>
    </svg>`;
  }
}

class ACLamp extends LitElement {
  static properties = {
    value: { type: Boolean },
    brightness: { type: Number },
    color: { type: String },
    watts: { type: Number },
  };
  static styles = css`
    :host { display: inline-block; }
    svg { display: block; overflow: visible; }
    text { font-family: system-ui, sans-serif; fill: #d8d8da; }
  `;
  constructor() {
    super();
    this.value = false;
    this.brightness = 0;
    this.color = "#f6d365";
    this.watts = 60;
  }
  get pinInfo() {
    return [
      { name: "1", x: 4, y: 58, signals: [] },
      { name: "2", x: 76, y: 58, signals: [] },
    ];
  }
  render() {
    const on = Boolean(this.value || this.brightness > 0.05);
    const glow = this.color || "#f6d365";
    return html`<svg width="80" height="84" viewBox="0 0 80 84">
      ${on ? svg`<circle cx="40" cy="30" r="28" fill=${glow} opacity="0.28" />` : ""}
      <circle cx="40" cy="30" r="20" fill=${on ? glow : "#2b3033"} stroke=${on ? "#fff4c2" : "#78848c"} stroke-width="1.6" />
      <path d="M33 44 L33 31 L37 25 L40 31 L43 25 L47 31 L47 44" fill="none" stroke=${on ? "#7a4400" : "#5a6368"} stroke-width="1.6" stroke-linejoin="round" />
      <rect x="30" y="48" width="20" height="16" rx="3" fill="#646d73" stroke="#9aa3a8" stroke-width="1" />
      <path d="M30 53h20M30 58h20" stroke="#454c51" stroke-width="1.2" />
      <path d="M4 58h26M50 58h26" stroke="#9aa3a8" stroke-width="2" />
      <circle cx="4" cy="58" r="3" fill="#baa77e" />
      <circle cx="76" cy="58" r="3" fill="#baa77e" />
      <text x="40" y="78" text-anchor="middle" font-size="8.5">${on ? `LAMP ON · ${this.watts}W` : "LAMP OFF"}</text>
    </svg>`;
  }
}

class ACFan extends LitElement {
  static properties = {
    value: { type: Boolean },
    brightness: { type: Number },
    watts: { type: Number },
  };
  static styles = css`
    :host { display: inline-block; }
    svg { display: block; }
    text { font-family: system-ui, sans-serif; fill: #d8d8da; }
    @keyframes p5comp-fan-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .blades.spinning {
      transform-origin: 40px 34px;
      animation: p5comp-fan-spin 0.45s linear infinite;
    }
  `;
  constructor() {
    super();
    this.value = false;
    this.brightness = 0;
    this.watts = 45;
  }
  get pinInfo() {
    return [
      { name: "1", x: 4, y: 64, signals: [] },
      { name: "2", x: 76, y: 64, signals: [] },
    ];
  }
  render() {
    const on = Boolean(this.value || this.brightness > 0.05);
    return html`<svg width="80" height="86" viewBox="0 0 80 86">
      <circle cx="40" cy="34" r="26" fill="#23282b" stroke=${on ? "#5ca688" : "#707a80"} stroke-width="2" />
      <g class=${on ? "blades spinning" : "blades"}>
        <ellipse cx="40" cy="19" rx="5.5" ry="12" fill=${on ? "#5ca688" : "#5a666d"} />
        <ellipse cx="40" cy="49" rx="5.5" ry="12" fill=${on ? "#5ca688" : "#5a666d"} />
        <ellipse cx="25" cy="34" rx="12" ry="5.5" fill=${on ? "#4e8da6" : "#5a666d"} />
        <ellipse cx="55" cy="34" rx="12" ry="5.5" fill=${on ? "#4e8da6" : "#5a666d"} />
      </g>
      <circle cx="40" cy="34" r="5" fill="#d8d8da" />
      <path d="M4 64h22M54 64h22" stroke="#9aa3a8" stroke-width="2" />
      <circle cx="4" cy="64" r="3" fill="#baa77e" />
      <circle cx="76" cy="64" r="3" fill="#baa77e" />
      <text x="40" y="80" text-anchor="middle" font-size="8.5">${on ? `FAN ON · ${this.watts}W` : "FAN OFF"}</text>
    </svg>`;
  }
}

customElements.define("p5comp-dc-motor", DCMotor);
customElements.define("p5comp-gear-motor", GearMotor);
customElements.define("p5comp-hbridge", HBridge);
customElements.define("p5comp-ac-source", ACSource);
customElements.define("p5comp-ac-lamp", ACLamp);
customElements.define("p5comp-ac-fan", ACFan);
