export const media = [
{
  title: 'Velocity has a direction',
  look: 'Track the red point. Its position is a pair of coordinates. Every frame adds a velocity vector to that pair. The fading trail shows earlier positions.',
  question: 'What changes if we negate only the y component of velocity?',
  options: ['Vertical direction', 'Horizontal direction'], answer: 0,
  why: 'The horizontal increment remains positive. The same vertical distance is now traveled upward.',
  task: 'Reverse vertical travel by changing the velocity to (2, −1).',
  edit: ['createVector(2, 1)', 'createVector(2, -1)'],
  studio: 'Show your creature family. Mark three successive positions of one body on paper. Draw the displacement arrows. Rebuild the motion with position and velocity vectors.',
  critique: 'Does the path suggest effort or drifting? Compare a trace with your arrows and explain any discrepancy.',
  demo: 3,
  code: `let pos, velocity;
function setup() {
  createCanvas(560, 420);
  pos = createVector(50, 210);
  velocity = createVector(2, 1);
  background('#f4e3bf');
  noStroke();
}
function draw() {
  background(244, 227, 191, 5);
  pos.add(velocity);
  if (pos.x > width || pos.x < 0) velocity.x *= -1;
  if (pos.y > height || pos.y < 0) velocity.y *= -1;
  fill('#c54432');
  circle(pos.x, pos.y, 33);
  fill('#15394b');
  circle(pos.x, pos.y, 13);
}`
},
{
  title: 'When does a particle die?',
  look: 'Each frame adds one spark. Its position, speed and remaining life belong to the spark. Watch the edge of the fountain where older sparks fade away.',
  question: 'If each spark lives 60 frames and one is born per frame, about how many stay alive?',
  options: ['One', 'Sixty'], answer: 1,
  why: 'After the first generation, a death balances each birth. Filtering removes expired objects from the array.',
  task: 'Extend the lifetime to 120 frames. Look for the downward arc.',
  edit: ['const lifetime = 60', 'const lifetime = 120'],
  studio: 'For Living Motion, make a class with birth, motion and death. Draw its life cycle. Compare two forces, then leave the sketch running and inspect the population count.',
  critique: 'What does an old particle do differently? Save a clip long enough to see a full generation.',
  demo: 4,
  code: `const lifetime = 60;
let sparks = [];
function setup() {
  createCanvas(560, 420);
  randomSeed(2);
  noStroke();
}
function draw() {
  background('#142e42');
  sparks.push(new Spark());
  for (const s of sparks) s.step();
  sparks = sparks.filter(s => s.life > 0);
  fill('#edd3a2');
  text(sparks.length, 24, 40);
}
class Spark {
  constructor() {
    this.p = createVector(280, 384);
    this.v = createVector(random(-2, 2), random(-6, -3));
    this.life = lifetime;
  }
  step() {
    this.p.add(this.v);
    this.v.y += 0.09;
    this.life--;
    fill(255, 161, 72, 255 * this.life / lifetime);
    circle(this.p.x, this.p.y, 4 + this.life/5);
  }
}`
},
{
  title: 'Seven days as a portrait',
  look: 'These invented commute times are minutes, Monday through Sunday. Read the dot heights against the numbers. Which day would you ask the traveler about?',
  question: 'If the scale doubles, what happens to the recorded minutes?',
  options: ['They double', 'They stay the same'], answer: 1,
  why: 'The encoding changes. The original list stays intact. A viewer needs units and a scale to recover the values.',
  task: 'Double pixels per minute from 2 to 4.',
  edit: ['const unit = 2', 'const unit = 4'],
  studio: 'Critique Living Motion. Find a dataset you may use. Save its source, units and collection method. Import a short CSV as text, parse the values and check three by hand. Try a second encoding.',
  critique: 'Can a partner recover a specific value? Label missing observations separately from zero.',
  code: `const unit = 2;
function setup() {
  createCanvas(560, 420);
  background('#f4e8d3');
  const csv = '32,41,27,64,38,12,18';
  const minutes = csv.split(',').map(Number);
  fill('#173848');
  textSize(18);
  text('Commute in minutes  /  fictional week', 36, 44);
  textAlign(CENTER);
  for (let i = 0; i < minutes.length; i++) {
    const x = 60 + i * 73;
    const y = 344 - unit * minutes[i];
    stroke('#215467');
    line(x, 344, x, y);
    noStroke();
    fill(i === 3 ? '#bf482d' : '#287878');
    circle(x, y, 28);
    text(minutes[i], x, y - 28);
    text('MTWTFSS'[i], x, 378);
  }
}`
},
{
  title: 'Give the reader a switch',
  look: 'Click the button below the graph. It is a separate HTML element. Its event handler changes a variable that draw reads. Watch what happens to Thursday.',
  question: 'Which function creates the control outside the canvas?',
  options: ['createButton', 'rect'], answer: 0,
  why: 'A DOM button can receive focus and keyboard activation. A rectangle is only a group of pixels.',
  task: 'Change the cutoff to 40 minutes. Count the highlighted days in the filtered view.',
  edit: ['const cutoff = 30', 'const cutoff = 40'],
  studio: 'For Data Portrait, let a viewer change one aspect of the display using a DOM control. Add a plain-language summary, source and units. Test with Tab and Return.',
  critique: 'Which comparison did the switch make easier? Ask the reader what it concealed. Save both states and their captions.',
  code: `const cutoff = 30;
let filtered = true;
const minutes = [32, 41, 27, 64, 38, 12, 18];
function setup() {
  createCanvas(560, 420);
  const button = createButton('Toggle long trips');
  button.position(36, 370);
  button.mousePressed(() => { filtered = !filtered; });
  textSize(19);
  noStroke();
}
function draw() {
  background('#18384b');
  fill('#f6e4c4');
  text(filtered ? 'Over ' + cutoff + ' min' : 'All trips', 36, 42);
  text('Fictional week', 370, 42);
  for (let i = 0; i < minutes.length; i++) {
    const m = minutes[i];
    fill(filtered && m <= cutoff ? '#789299' : '#ffbb64');
    rect(36 + 72*i, 334 - 4*m, 51, 4*m);
    text(m, 47 + 72*i, 318 - 4*m);
  }
}`
},
{
  title: 'Hear a filter',
  look: 'Click the picture for a brief buzz. A sawtooth feeds a low-pass filter. The bars show frequency bins measured by an analyser. Low frequencies are at the left. Click again to repeat.',
  question: 'If we lower the cutoff, which part of the spectrum loses more energy?',
  options: ['High frequencies', 'Low frequencies'], answer: 0,
  why: 'The filter attenuates frequencies above its cutoff. The FFT groups samples into bins spaced by sample rate divided by FFT size.',
  task: 'Lower the cutoff from 4000 to 500. Click the picture again to compare.',
  edit: ['const cutoff = 4000', 'const cutoff = 500'],
  studio: 'Present Data Portrait. Sketch a sound map for Virtual World. Compare a generated signal with a short recording you own. Use the Web Audio lesson to inspect samples, then map one measured band to light.',
  critique: 'Could you tell what changed with your eyes closed? Save your signal diagram and label the sample rate and FFT size.',
  related: 'webaudio',
  code: `const cutoff = 4000;
let ctx, analyser, bins;
function setup() {
  createCanvas(560, 420);
  noStroke();
  textSize(18);
}
function mousePressed() {
  ctx ??= new AudioContext();
  ctx.resume();
  analyser ??= ctx.createAnalyser();
  analyser.fftSize = 1024;
  bins = new Uint8Array(analyser.frequencyBinCount);
  const tone = ctx.createOscillator();
  tone.type = 'sawtooth';
  tone.frequency.value = 220;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.value = 0.04;
  gain.gain.exponentialRampToValueAtTime(
    0.0001, ctx.currentTime + 1.4);
  tone.connect(filter).connect(gain).connect(analyser);
  analyser.connect(ctx.destination);
  tone.start();
  tone.stop(ctx.currentTime + 1.5);
}
function draw() {
  background('#173748');
  fill('#f8d7a1');
  text('Click for sound   /   ' + cutoff + ' Hz cutoff', 28, 45);
  if (bins) analyser.getByteFrequencyData(bins);
  for (let i = 0; i < 126; i++) {
    const h = 4 + (bins ? bins[i] : 0);
    fill('#ef9061');
    rect(28 + 4*i, 339 - h, 3, h);
  }
  fill('#f8d7a1');
  if (ctx) text(ctx.sampleRate + ' samples/s', 28, 389);
}`
},
{
  title: 'Walk through a gate',
  look: 'Drag to orbit this row of gates. WEBGL places the origin in the center. Each pair of pillars has the same dimensions. Distance alone changes its apparent size.',
  question: 'Which coordinate separates successive gates in depth?',
  options: ['y', 'z'], answer: 1,
  why: 'The third argument to translate moves a gate along z. Negative z goes away from the initial camera.',
  task: 'Increase the depth interval to 180. Orbit to inspect the spaces between gates.',
  edit: ['const interval = 80', 'const interval = 180'],
  studio: 'Build a Virtual World with an entrance, a landmark and a destination. Place an audible event at a boundary. Add a visible sound switch. Compare the p5 scene with the Three.js lesson’s cube.',
  critique: 'Let someone navigate without directions. Where did they turn back? Capture a route with an arrival and a silent alternative.',
  related: 'threejs',
  code: `const interval = 80;
function setup() {
  createCanvas(560, 420, WEBGL);
  noStroke();
}
function draw() {
  background('#162737');
  orbitControl();
  ambientLight(145);
  directionalLight(255, 222, 178, 0.4, 0.6, -1);
  rotateY(-0.28);
  rotateX(-0.12);
  for (let i = 0; i < 7; i++) {
    push();
    translate(0, 0, -i * interval);
    fill(i % 2 ? '#63b5b0' : '#ff995f');
    for (const side of [-1, 1]) {
      push();
      translate(side * 148, 0, 0);
      box(25, 280, 32);
      pop();
    }
    translate(0, -140, 0);
    box(321, 25, 32);
    pop();
  }
}`
}
];
