import { readFileSync } from 'node:fs';
import { route } from './wiring.mjs';

// Keep the Studio examples' actual pin assignments and joint/shaft geometry.
// Each call returns independent data. Never copy their firmware or serial code.
const part = (id, type, left, top, label, attrs = {}) => ({ id, type, left, top, label, attrs });
const red = '#c46a62', black = '#676d75', signal = '#388b7a', blue = '#668ca3';

export function circuit(week) {
  const base = {
    8: 'dc-motor-pwm', 9: 'stepper-library', 10: 'gear-motor-spur-gears',
    11: 'gear-motor-four-bar', 12: 'servo-scotch-yoke', 13: 'ball-to-servo'
  }[week];
  const src = base && JSON.parse(readFileSync(new URL('../../public/physical/examples/' + base + '.json', import.meta.url)));
  const diagram = src?.diagram ?? { version: 1, parts: [part('board', 'wokwi-arduino-uno', 0, 90, 'Uno')], connections: [] };
  const physics = src?.workbench.physics;
  const controls = {};
  const add = (...args) => diagram.parts.push(part(...args));
  const wire = (a, b, color = signal) => diagram.connections.push([a, b, color, []]);
  const connect = (pin, terminal, color) => wire('board:' + pin, terminal, color);
  const power = (id, plus = 'VCC') => {
    connect('5V', id + ':' + plus, red);
    connect('GND.2', id + ':GND', black);
  };
  function knob(label, value, x = 382, y = 353) {
    add('pot', 'wokwi-potentiometer', x, y, label);
    power('pot');
    connect('A0', 'pot:SIG');
    controls.pot = value;
  }
  function photo(x, y) {
    add('ldr', 'p5comp-photoresistor', x, y, 'Light', { gamma: 0.7, rl10: 50, value: 100 });
    add('divider', 'wokwi-resistor', x + 100, y + 40, '10 kΩ', { value: '10000' });
    connect('5V', 'ldr:1', red);
    wire('ldr:2', 'divider:1');
    connect('A0', 'divider:1');
    connect('GND.2', 'divider:2', black);
    controls.ldr = 100;
  }
  function button(x, y, label) {
    add('btn', 'wokwi-pushbutton', x, y, label);
    connect(2, 'btn:1.l', blue);
    connect('GND.2', 'btn:2.l', black);
    controls.btn = false;
  }
  function led(pin = 9, y = 106, suffix = '', color = 'yellow', tint = blue) {
    const lamp = 'led' + suffix, resistor = suffix ? 'r' + suffix : 'limit';
    add(resistor, 'wokwi-resistor', 365, y - 5.65, '220 Ω', { value: '220' });
    add(lamp, 'wokwi-led', 464, y - 55, 'D' + pin, { color });
    diagram.parts.at(-1).flipX = true;
    connect(pin, resistor + ':1', tint);
    wire(resistor + ':2', lamp + ':A', tint);
    connect('GND.1', lamp + ':C', black);
  }
  function ring(x, y) {
    add('ring', 'wokwi-led-ring', x, y, '10 pixels · D6', { pixels: 10 });
    power('ring');
    connect(6, 'ring:DIN', blue);
  }
  function servo(x, y) {
    add('servo', 'wokwi-servo', x, y, 'Servo · D9');
    power('servo', 'V+');
    connect(9, 'servo:PWM', blue);
  }
  function sonar(x, y, cm) {
    add('sonar', 'wokwi-hc-sr04', x, y, 'Range · cm');
    power('sonar');
    connect(7, 'sonar:TRIG');
    connect(8, 'sonar:ECHO', blue);
    controls.sonar = cm;
  }

  if (week===1 || week===4) {
    diagram.parts[0].top = 130;
    led(13, 62, 'R', 'red', '#d95d44');
    led(12, 156, 'Y', 'yellow', '#dba52c');
    led(11, 250, 'G', 'green', signal);
  }
  switch (week) {
    case 1:
      knob('Tempo', 375, 400, 303);
      break;
    case 2:
      led(9, 176, 'R', 'red', '#d95d44');
      led(10, 60, 'G', 'green', signal);
      knob('Balance', 235, 460, 256);
      button(342, 274, 'Swap');
      break;
    case 3:
      led();
      photo(350, 235);
      break;
    case 4:
      sonar(355, 303, 125);
      break;
    case 5:
      ring(360, 60);
      knob('Pace', 370, 390, 302);
      break;
    case 6:
      ring(360, 60);
      add('tilt', 'wokwi-tilt-switch', 372, 325, 'Tilt');
      power('tilt');
      connect('A0', 'tilt:OUT');
      controls.tilt = 0;
      break;
    case 7:
      led();
      knob('Pen', 281, 373, 218);
      break;
    case 8:
    case 9:
    case 10:
      knob('Speed / direction', 810);
      break;
    case 11:
      knob('Drive', 660);
      break;
    case 12:
      knob('Travel', 225);
      break;
    case 13:
      controls.pot = 512;
      Object.assign(diagram.parts.find(p => p.id === 'pot'), { label:'Proximity', left:278, top:362 });
      diagram.connections.find(w => w[1] === 'pot:GND')[0] = 'board:GND.2';
      break;
    case 14:
      servo(368, 63);
      button(566, 105, 'Park');
      sonar(357, 255, 60);
      break;
    case 15:
      servo(360, 60);
      ring(600, 40);
      photo(360, 292);
      button(611, 294, 'Fold');
      break;
  }
  route(diagram, week);
  return { diagram, controls, physics };
}
