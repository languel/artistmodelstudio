export const systems = [
{
  title: 'A word with weight',
  look: 'Read the word from left to right, then trace the path of its letters. A string has numbered positions starting at zero. The same index can pick a character and set its baseline.',
  question: 'Which character is at index 2 in FALLING?',
  options: ['A', 'L'], answer: 1,
  why: 'F is at zero, A at one and the first L at two. The loop stops one step before length.',
  task: 'Reverse the slope by changing the rise from 32 to −32.',
  edit: ['const rise = 32', 'const rise = -32'],
  studio: 'Present Color Story. Pick a verb and set its letters twice using different typefaces. Give each letter a position determined by its index. Make one setting contradict the verb.',
  critique: 'At what point does the word become a picture? Save the two settings at equal size.',
  demo: 12,
  code: `const rise = 32;
function setup() {
  createCanvas(560, 420);
  background('#f2e7cb');
  textFont('Georgia');
  textSize(92);
  textAlign(CENTER, CENTER);
  const word = 'FALLING';
  for (let i = 0; i < word.length; i++) {
    fill(i === 3 ? '#ce452c' : '#203e4e');
    text(word[i], 60 + i * 73, 210 + (i - 3) * rise);
  }
}`
},
{
  title: 'Who gets to answer?',
  look: 'Click the page several times. One array supplies the questions and another supplies the answers. Turn the index into a tiny conversation.',
  question: 'With three entries, what is the next index after 2 when we use (i + 1) % 3?',
  options: ['0', '3'], answer: 0,
  why: 'Three divided by three leaves a remainder of zero. Offsetting one index deliberately breaks the pairs.',
  task: 'Change the answer offset to 1. Read all three new pairings aloud.',
  edit: ['const offset = 0', 'const offset = 1'],
  studio: 'Write a Q&A between two things that cannot ordinarily talk. Keep one pair literal and let the visitor disturb the rest. Test the last-to-first transition.',
  critique: 'Which accidental reply changed the speaker’s character? Save a transcript with the corresponding index values.',
  code: `const offset = 0;
const questions = ['Who called?', 'Where?', 'When?'];
const replies = ['The tide.', 'At the pier.', 'Before light.'];
let i = 0;
function setup() {
  createCanvas(560, 420);
  textFont('Georgia');
}
function draw() {
  background('#163d47');
  fill('#f3e2b7');
  textSize(42);
  text(questions[i], 40, 140);
  fill('#f7986a');
  textSize(68);
  text(replies[(i + offset) % replies.length], 40, 260);
  textSize(17);
  text(i + 1 + ' / ' + questions.length, 42, 365);
}
function mousePressed() {
  i = (i + 1) % questions.length;
}`
},
{
  title: 'Move the origin',
  look: 'Put a pin through tracing paper. Turn the paper and draw a leaf in the same place each time. translate places the pin. rotate changes the direction of the next local x axis.',
  question: 'What angle separates eight evenly spaced leaves?',
  options: ['90 degrees', '45 degrees'], answer: 1,
  why: 'A full turn divided by eight is 45 degrees. In radians the same operation is TWO_PI divided by eight.',
  task: 'Set the spoke count to 8 and find the diagonal axes.',
  edit: ['const spokes = 5', 'const spokes = 8'],
  studio: 'Share Q&A, then draw a motif around a local origin. Build one ring. Swap the order of translate and rotate and diagram the new pivot before running.',
  critique: 'Which version looks anchored? Include your pivot diagram with the two prints.',
  code: `const spokes = 5;
function setup() {
  createCanvas(560, 420);
  background('#e9ddc1');
  translate(280, 210);
  noStroke();
  for (let i = 0; i < spokes; i++) {
    rotate(TWO_PI / spokes);
    fill('#1e5357');
    ellipse(109, 0, 164, 56);
    fill('#efab4c');
    circle(152, 0, 25);
  }
  fill('#b73d2e');
  circle(0, 0, 72);
}`
},
{
  title: 'A pattern inside a pattern',
  look: 'Every tile borrows its own origin with push and gives it back with pop. Follow the smaller turn inside each tile, then locate the next tile’s origin.',
  question: 'After pop, what happens to the scale set inside push?',
  options: ['It is restored to its earlier value', 'It doubles again'], answer: 0,
  why: 'The saved transform and styles return together. Each tile starts with the same outer coordinate system.',
  task: 'Reduce the inner motif to half size by setting factor to 0.5.',
  edit: ['const factor = 1', 'const factor = 0.5'],
  studio: 'Make Iterative Pattern from two nested transformations. For midterm practice, trace two loop iterations and predict a missing pop. Repair it without changing the motif.',
  critique: 'Show where the repeat begins and ends. Can a partner identify all three transforms from the drawing?',
  code: `const factor = 1;
function setup() {
  createCanvas(560, 420);
  background('#20384d');
  noStroke();
  for (let y = 70; y < height; y += 140) {
    for (let x = 70; x < width; x += 140) {
      push();
      translate(x, y);
      scale(factor);
      for (let n = 0; n < 4; n++) {
        rotate(HALF_PI);
        fill(n % 2 ? '#efab50' : '#eb7351');
        rect(4, 4, 60, 60, 0, 52, 0, 52);
      }
      pop();
    }
  }
}`
},
{
  title: 'Give a creature a verb',
  look: 'Find the three calls to eye. Each one reuses the same drawing instructions with new arguments. Move the cursor and watch which parts respond together.',
  question: 'Which change would affect all three pupils at once?',
  options: ['Edit the eye function', 'Edit the first call'], answer: 0,
  why: 'Each call runs the same function body. Its parameters receive fresh values for each invocation.',
  task: 'Change the pupil diameter from 18 to 36 in the function.',
  edit: ['circle(x + gaze, y, 18)', 'circle(x + gaze, y, 36)'],
  studio: 'Pin up Iterative Pattern. Invent a creature with a repeated body part. Write a function for that part and give it one behavior. Name the parameters before writing the body.',
  critique: 'Ask someone to point to an argument and predict the effect of changing it. Save their prediction with the sketch.',
  code: `function eye(x, y) {
  fill('#f7e5b5');
  circle(x, y, 72);
  const gaze = map(mouseX, 0, width, -14, 14);
  fill('#142d3e');
  circle(x + gaze, y, 18);
}
function setup() {
  createCanvas(560, 420);
  noStroke();
}
function draw() {
  background('#153942');
  fill('#d86742');
  rect(99, 92, 362, 265, 172, 172, 28, 28);
  eye(181, 215);
  eye(280, 157);
  eye(379, 215);
  fill('#502932');
  ellipse(280, 287, 63, 18);
}`
},
{
  title: 'Two bodies, one class',
  look: 'Compare the two animals. new constructs an instance. Each one stores a position and a size. The show method reads those properties through this.',
  question: 'If we change only the second constructor call, which animal changes?',
  options: ['Both', 'The one on the right'], answer: 1,
  why: 'Both objects share the method. Each has its own size stored on this.',
  task: 'Give the animal at x equals 395 a size of 180.',
  edit: ['new Floater(395, 90)', 'new Floater(395, 180)'],
  studio: 'Write a Custom Creature class with two visible traits and one behavior. Instantiate it twice. Exchange constructor calls with a peer and run them without touching the class.',
  critique: 'Which traits belong to each individual? Put a comment above the constructor explaining its inputs.',
  code: `function setup() {
  createCanvas(560, 420);
  background('#eddfc0');
  const a = new Floater(155, 210);
  const b = new Floater(395, 90);
  a.show();
  b.show();
}
class Floater {
  constructor(x, size) {
    this.x = x;
    this.size = size;
  }
  show() {
    const d = this.size;
    noStroke();
    fill('#21736e');
    arc(this.x, 220, d, d, PI, TWO_PI);
    for (let i = -2; i <= 2; i++)
      ellipse(this.x + i*d/6, 220, d/7, d*0.83);
    fill('#f8cd67');
    circle(this.x, 183, 30);
    fill('#223948');
    circle(this.x, 183, 13);
  }
}`
},
{
  title: 'A family of variations',
  look: 'Each number in the list becomes a wing length. Find the shortest pair and trace it back to an entry in the array. Each Moth draws itself in local coordinates.',
  question: 'Which array index determines the third moth?',
  options: ['2', '3'], answer: 0,
  why: 'Index zero is the first moth. The loop uses the same index for placement and for retrieving a trait.',
  task: 'Make the third moth the largest. Replace 14 with 61 in the array.',
  edit: ['[32, 45, 14, 38, 26]', '[32, 45, 61, 38, 26]'],
  studio: 'Review Custom Creature. Turn one trait into a list of measured values. Generate five variations. Repeat with a second trait while holding the first list still.',
  critique: 'What makes these individuals read as relatives? Label the constants and the range of variation.',
  code: `const wings = [32, 45, 14, 38, 26];
function setup() {
  createCanvas(560, 420);
  background('#192e43');
  noStroke();
  for (let i = 0; i < wings.length; i++) {
    const moth = new Moth(wings[i]);
    moth.show(66 + i * 107, i % 2 ? 278 : 147);
  }
}
class Moth {
  constructor(span) { this.span = span; }
  show(x, y) {
    push();
    translate(x, y);
    fill('#f3bc68');
    for (const side of [-1, 1]) {
      ellipse(side*this.span/2, 0, this.span, 85);
      circle(side*this.span/2, 39, this.span*0.7);
    }
    fill('#cd513c');
    ellipse(0, 2, 15, 114);
    pop();
  }
}`
},
{
  title: 'Remember a flock',
  look: 'The array keeps the same animals alive between frames. Each moves at a speed stored when it was born. Watch one cross the right edge and reappear on the left.',
  question: 'Where should we build the flock once?',
  options: ['Inside every draw', 'Inside setup'], answer: 1,
  why: 'setup runs once. Rebuilding at the start of draw would erase the positions accumulated on previous frames.',
  task: 'Grow the flock from 8 to 24 instances.',
  edit: ['const count = 8', 'const count = 24'],
  studio: 'Store instances of your creature in an array. Separate updating from drawing. Give one member an unusual speed and ask a viewer to track it for ten seconds.',
  critique: 'At what density did you lose the individual? Save a short clip on either side of that threshold.',
  demo: 4,
  code: `const count = 8;
const flock = [];
function setup() {
  createCanvas(560, 420);
  randomSeed(19);
  for (let i = 0; i < count; i++)
    flock.push(new Ray());
}
function draw() {
  background('#164454');
  for (const ray of flock) {
    ray.move();
    ray.show();
  }
}
class Ray {
  constructor() {
    this.x = random(width);
    this.y = random(30, 390);
    this.speed = random(0.5, 2.5);
  }
  move() { this.x = (this.x + this.speed) % width; }
  show() {
    const x = this.x, y = this.y;
    noStroke();
    fill('#f0bd76');
    triangle(x-25, y-15, x+25, y, x-20, y+15);
    fill('#152939');
    circle(x+6, y, 6);
  }
}`
}
];
