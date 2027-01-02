// Emit readable p5 sketches. Values always come from the Uno's serial stream.
// Waiting for the first complete line also covers a stopped or disconnected board.
export function display(week, name) {
  const [columns, prompt, body, extra = ''] = drawings[week];
  const first = columns.split(' ')[0];
  return `// @receive ${columns}
// DDA647 · Physical Computing · FA26
const paper = '#f6f1e5', ink = '#19383a', pale = '#dcded1';
const cider = '#df593e', leaf = '#187e70', honey = '#eba32d';
${extra}
function setup() {
  createCanvas(480, 460);
  pixelDensity(1);
  frameRate(30);
  textFont('monospace');
}

function label(words, x, y, size = 16, tone = ink) {
  noStroke();
  fill(tone);
  textSize(size);
  text(words, x, y);
}

function draw() {
  background(paper);
  textAlign(LEFT, CENTER);
  label('${name}', 24, 34, 21);
  stroke(ink);
  strokeWeight(1);
  line(24, 61, 456, 61);
  line(24, 404, 456, 404);
  textAlign(CENTER, CENTER);
  noStroke();
  const s = ams.serial.signals;
  if (!ams.serial.connected || s.${first} == null) {
    label('Waiting for the Uno', 240, 195, 22);
    label('PComp settings → Run simulation', 240, 240);
    label('${prompt}', 240, 432, 15);
    return;
  }
  label('${prompt}', 240, 432, 15);
${body}
}
`;
}

const drawings = {
  1: ['beat a b c', 'Turn Tempo to stretch all three clocks.', `  const values = [s.a, s.b, s.c];
  const colors = [cider, honey, leaf];
  historyRows.push(values);
  if (historyRows.length > 90) historyRows.shift();
  for (let i = 0; i < 3; i++) {
    const y = 115 + 92 * i;
    fill(values[i] ? colors[i] : pale);
    circle(58, y, 54);
    fill(pale);
    rect(108, y - 17, 270, 34);
    fill(colors[i]);
    historyRows.forEach((row, j) => {
      if (row[i]) rect(375 - 3 * (historyRows.length - 1 - j), y - 17, 3, 34);
    });
    label('×' + (i + 1), 422, y, 20);
  }
  label('Switch every ' + s.beat + ' / ' + s.beat*2 + ' / ' + s.beat*3 + ' ms', 240, 370);`,
  'const historyRows = [];\n'],
  2: ['knob pressed warm cool', 'Turn Balance. Hold Swap to trade sides.', `  const duty = [s.warm, s.cool];
  for (let i = 0; i < 2; i++) {
    const x = 140 + i * 200;
    const tone = i ? leaf : cider;
    fill(pale);
    circle(x, 202, 162);
    fill(tone);
    circle(x, 202, 160 * sqrt(duty[i] / 255));
    label('D' + (9+i) + '  ' + round(100 * duty[i] / 255) + '%', x, 311, 21);
  }
  label('A0  ' + s.knob + (s.pressed ? '   /   swapped' : '   /   normal'), 240, 371, 18);`],
  3: ['light filtered glow', 'Change Light in Inputs. Watch the lag.', `  fill(ink);
  rect(28, 83, 424, 222, 4);
  for (let n = 10; n > 0; n--) {
    fill(lerpColor(color(ink), color(honey), s.glow / 255 * (11-n) / 10));
    circle(240, 194, 21*n);
  }
  fill(paper);
  circle(240, 194, 10 + s.glow * 0.12);
  label('A0  ' + s.light + '    filtered  ' + s.filtered, 240, 337);
  label('LED duty  ' + round(100*s.glow/255) + '%', 240, 373, 21);`],
  4: ['cm zone', 'Inputs → Range. Try 15, 55 and 120 cm.', `  const tones = [pale, cider, honey, leaf];
  const bands = ['No echo', 'Near', 'Middle', 'Far'];
  const limits = ['1–30', '31–80', '81+'];
  for (let i = 1; i <= 3; i++) {
    const x = 105 + 135 * (i - 1);
    fill(s.zone === i ? tones[i] : pale);
    rect(x - 62, 95, 124, 145, 62, 62, 3, 3);
    label(bands[i], x, 187, 20, s.zone === i && i !== 2 ? paper : ink);
    label(limits[i-1], x, 265);
  }
  label(s.cm < 0 ? 'No echo' : s.cm + ' cm', 240, 338, 39);
  label(s.zone ? bands[s.zone] : 'All LEDs off', 240, 378);`],
  5: ['head tick', 'Turn Pace. Follow the tail across zero.', `  for (let i = 0; i < 10; i++) {
    const t = TWO_PI * i / 10 - HALF_PI;
    const age = (s.head - i + 10) % 10;
    const a = age < 5 ? pow(0.65, age) : 0;
    fill(lerpColor(color(pale), color(cider), a));
    circle(240 + 112 * cos(t), 219 + 112 * sin(t), 39 + 12 * a);
    label(i, 240 + 112 * cos(t), 219 + 112 * sin(t), 16, !age ? paper : ink);
  }
  label(s.tick + ' ms', 240, 218, 25);
  label('10 steps per revolution', 240, 378);`],
  6: ['tilted head pulse', 'Inputs → Tilt changes the cuff pattern.', `  fill(ink);
  rect(167, 78, 146, 278, 73);
  fill('#355455');
  rect(27, 150, 426, 129, 55);
  for (let i = 0; i < 10; i++) {
    const lit = (i - s.head + 10) % 5 === 0;
    if (s.tilted) fill(lit ? honey : ink);
    else fill(12, 75 + s.pulse, 100 + s.pulse);
    rect(46 + 39*i, 179, 34, 70, 17);
  }
  label(s.tilted ? 'Tilt  /  opposite pairs' : 'Rest  /  breathing', 240, 378, 18);`],
  7: ['knob pen mirror', 'Turn Pen. Click the drawing to mirror.', `  trace.push(s.pen);
  if (trace.length > 140) trace.shift();
  stroke(pale);
  for (let y = 100; y <= 300; y += 50) line(30, y, 450, y);
  noFill();
  stroke(s.mirror ? cider : leaf);
  strokeWeight(4);
  beginShape();
  trace.forEach((v,i) => vertex(450 - 3*(trace.length-i-1), 300 - v*200/1023));
  endShape();
  noStroke();
  fill(ink);
  circle(450, 300 - s.pen*200/1023, 13);
  label('A0  ' + s.knob + '    →    pen  ' + s.pen, 240, 341, 20);
  label(s.mirror ? 'Mirrored' : 'Direct', 240, 378, 17, s.mirror ? cider : leaf);`,
  `const trace = [];

function mousePressed() {
  if (ams.serial.connected) ams.serial.writeLine('m');
}
`],
  8: ['knob command', 'Center the knob, then cross the stop band.', `  const x = 240 + 190 * s.command / 255;
  const tone = s.command < 0 ? cider : leaf;
  fill(pale);
  rect(50, 189, 380, 48, 24);
  fill(tone);
  rect(min(240, x), 189, abs(x - 240), 48);
  fill(ink);
  rect(238, 177, 4, 72);
  circle(x, 213, 28);
  label('−255', 55, 272);
  label('0', 240, 272);
  label('+255', 425, 272);
  label(s.command ? (s.command > 0 ? 'Forward' : 'Reverse') : 'Stop', 240, 120, 28);
  label('PWM  ' + abs(s.command) + '    A0  ' + s.knob, 240, 338, 21);
  label('Stop band  480–544', 240, 377);`],
  9: ['knob rpm stepIndex', 'Change direction. Stop on a single step.', `  for (let i = 0; i < 200; i++) {
    const a = i * TWO_PI / 200 - HALF_PI;
    const radius = i % 10 ? 116 : 107;
    stroke(i % 10 ? pale : ink);
    strokeWeight(2);
    line(240 + radius*cos(a), 218 + radius*sin(a), 240 + 126*cos(a), 218 + 126*sin(a));
  }
  const t = s.stepIndex * TWO_PI / 200 - HALF_PI;
  noStroke();
  fill(s.rpm < 0 ? cider : leaf);
  circle(240 + 111*cos(t), 218 + 111*sin(t), 23);
  label(s.stepIndex, 240, 207, 40);
  label('of 200 steps', 240, 249);
  label('Target  ' + s.rpm + ' rpm', 240, 376, 19);`],
  10: ['command driver follower', 'Reverse the driver. Watch the other gear.', `  // Ideal ratio from the Uno. Inspect the actual contact on the circuit.
  const teeth = [12, 18], speed = [s.driver/10, s.follower/10];
  for (let i = 0; i < 2; i++) {
    const x = i ? 326 : 146;
    const radius = teeth[i] * 6;
    const tone = i ? leaf : cider;
    push();
    translate(x, 209);
    fill(tone);
    circle(0, 0, radius*2 - 12);
    rotate(i ? PI/18 : 0);
    for (let j = 0; j < teeth[i]; j++) {
      rect(-9, -radius-7, 18, 20, 3);
      rotate(TWO_PI/teeth[i]);
    }
    pop();
    label(teeth[i] + 'T', x, 209, 22, paper);
    label(speed[i].toFixed(1) + ' rpm', x, 344, 17);
  }
  label('Ideal ratio  −12 / 18', 240, 382);`],
  11: ['demand command', 'Go below 45, then slowly climb past 100.', `  const bars = [s.demand, s.command];
  for (let i = 0; i < 2; i++) {
    const y = 151 + i*110;
    label((i ? 'Motor' : 'Demand') + '   ' + bars[i], 240, y-26, 18);
    fill(pale);
    rect(49, y, 382, 36);
    fill(i ? leaf : cider);
    rect(49, y, 382*bars[i]/255, 36);
    fill(ink);
    for (const cutoff of [45, 100]) rect(48 + 382*cutoff/255, y-8, 2, 52);
  }
  label(s.command ? 'Moving' : 'Stuck', 240, 345, 24);
  label('Code model  /  stop < 45, start > 100', 240, 380);`],
  12: ['knob angle', 'Compare travel at 30°, 90° and 150°.', `  const a = radians(s.angle - 90);
  const x = 143 + 110*cos(a), y = 218 + 110*sin(a);
  stroke(pale);
  strokeWeight(2);
  noFill();
  circle(143, 218, 220);
  stroke(leaf);
  strokeWeight(14);
  line(x, 218, x + 139, 218);
  noStroke();
  fill(leaf);
  rect(x-17, 89, 34, 258, 17);
  fill(paper);
  rect(x-9, 97, 18, 242, 9);
  stroke(ink);
  strokeWeight(9);
  line(143, 218, x, y);
  noStroke();
  fill(cider);
  circle(x, y, 17);
  circle(143, 218, 17);
  label(s.angle + '°    reach  ' + round(100*cos(a)) + '% of radius', 240, 376, 18);`],
  13: ['proximity opened angle', 'Drag the ball toward the range sensor.', `  // The ball is a physics input. A0 rises as it approaches.
  fill(ink);
  rect(80, 99, 320, 194, 100, 100, 0, 0);
  fill(leaf);
  const gap = s.opened ? 115 : 0;
  rect(80, 186, 160-gap, 107);
  rect(240+gap, 186, 160-gap, 107);
  fill(honey);
  circle(240, 140, 12 + s.proximity * 0.052);
  label(s.opened ? 'Open' : 'Closed', 240, 245, 18, paper);
  label('A0  ' + s.proximity + '    servo  ' + s.angle + '°', 240, 338, 21);
  label('Open above 700  /  close below 450', 240, 378);`],
  14: ['cm parked target angle', 'Compare Park and No echo in Inputs.', `  const fault = s.cm < 0;
  const tone = fault || s.parked ? cider : leaf;
  const state = fault ? 'No echo' : s.parked ? 'Park held' : s.cm + ' cm';
  stroke(pale);
  strokeWeight(14);
  noFill();
  arc(240, 279, 308, 308, PI, TWO_PI);
  const t = radians(s.target + 180);
  noStroke();
  fill(cider);
  circle(240 + 154*cos(t), 279 + 154*sin(t), 22);
  const a = radians(s.angle + 180);
  stroke(ink);
  strokeWeight(8);
  line(240, 279, 240 + 135*cos(a), 279 + 135*sin(a));
  noStroke();
  fill(tone);
  circle(240, 279, 26);
  label(state, 240, 91, 22, tone);
  label('Target  ' + s.target + '°', 240, 337, 17, cider);
  label('Arm command  ' + s.angle + '°', 240, 374, 21);`],
  15: ['light folded opening angle', 'Lower the light. Hold Fold to close.', `  const u = s.opening / 100;
  fill(ink);
  rect(26, 76, 428, 287, 5);
  push();
  translate(240, 219);
  rotate(u * HALF_PI);
  for (let i = 0; i < 10; i++) {
    const heat = constrain(10*u - i, 0, 1);
    fill(lerpColor(color('#467875'), color('#f67546'), heat));
    ellipse(0, -24-51*u, 15+26*u, 33+78*u);
    fill(honey);
    circle(0, -41-77*u, 3+7*heat);
    rotate(TWO_PI/10);
  }
  fill(paper);
  circle(0, 0, 18+27*u);
  pop();
  const state = s.folded ? 'Fold held' : s.opening + '% open';
  label('A0 ' + s.light + '   /   ' + state + '   /   ' + s.angle + '°', 240, 385, 17);`]
};
