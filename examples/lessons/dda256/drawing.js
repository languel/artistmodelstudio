// Each exercise changes one line of the sketch. Keep that line visible near the top.
export const drawing = [
{
  title: 'A face in five marks',
  look: 'Give a partner five instructions for drawing you. Compare their drawing with this one. In p5, setup runs once. The first two numbers in circle locate its center from the top left.',
  question: 'Which way will the left eye move if its second number gets larger?',
  options: ['Down', 'Up'], answer: 0,
  why: 'Screen y increases toward the bottom edge. The x coordinate stays put.',
  task: 'Lower just the left eye by 40 pixels.',
  edit: ['circle(200, 185, 28)', 'circle(200, 225, 28)'],
  studio: 'Draw a self portrait from five shapes. Trade only your code. Ask a partner to change the expression by editing one coordinate.',
  critique: 'Which distance carried the likeness? Save a paired image and circle the number that changed it.',
  demo: 6,
  code: `function setup() {
  createCanvas(560, 420);
  background('#163c43');
  noStroke();
  fill('#f5bd77');
  ellipse(280, 210, 310, 380);
  fill('#19283c');
  circle(200, 185, 28);
  circle(340, 185, 28);
  triangle(280, 155, 249, 252, 290, 252);
  stroke('#c54833');
  strokeWeight(12);
  line(225, 297, 326, 307);
}`
},
{
  title: 'Who is in front?',
  look: 'Follow the three fill calls. Each sets the paint for what comes next. Find the two pieces of the face that disappear under the red scarf.',
  question: 'If the scarf is drawn first, which shape covers its center?',
  options: ['The background', 'The head'], answer: 1,
  why: 'Opaque shapes cover earlier marks wherever they overlap. The background has already been painted.',
  task: 'Move the scarf behind the face by changing the first line to false.',
  edit: ['const inFront = true', 'const inFront = false'],
  studio: 'Finish Self Portrait with a foreground object. Draw two versions with identical geometry and opposite drawing order. Explain why you kept one.',
  critique: 'What can a viewer infer from the part you hid? Keep a source file and a still for the reel.',
  code: `const inFront = true;
function setup() {
  createCanvas(560, 420);
  background('#f3dfbe');
  noStroke();
  if (!inFront) scarf();
  fill('#253951');
  ellipse(272, 217, 300, 378);
  fill('#ffcf78');
  arc(267, 222, 256, 300, -PI/2, PI/2);
  circle(206, 174, 32);
  fill('#253951');
  circle(338, 174, 32);
  rect(263, 273, 70, 12);
  if (inFront) scarf();
}
function scarf() {
  fill('#ce4933');
  quad(0, 215, 560, 310, 560, 410, 0, 278);
}`
},
{
  title: 'A rule for a row',
  look: 'Trace one pass of the loop on paper. Start at x equals 40, make a mark, add the gap, then test x again. Which part of that instruction makes the row stop?',
  question: 'With a gap of 80 and x below 560, how many marks appear?',
  options: ['Seven', 'Eight'], answer: 0,
  why: 'The last center is 520. The next would be 600, so the test fails before drawing.',
  task: 'Reduce the gap to 40. Count the marks near the right edge.',
  edit: ['const gap = 80', 'const gap = 40'],
  studio: 'Flowchart a drawing machine. Label each variable with its type and initial value. Swap your chart and execute three passes by hand before coding.',
  critique: 'Where did the hand execution differ from the screen? Annotate the stopping test and keep the chart.',
  code: `const gap = 80;
function setup() {
  createCanvas(560, 420);
  background('#f2ecd5');
  stroke('#193c47');
  strokeWeight(4);
  for (let x = 40; x < width; x += gap) {
    const y = 60 + x / 2;
    line(x, y, x, 370);
    fill('#dd5934');
    circle(x, y, 32);
    fill('#2e7472');
    circle(x, 370, 12);
  }
}`
},
{
  title: 'How much accident?',
  look: 'Look along a row of tiles. Each tile gets one random offset. A seed lets us replay the same sequence and compare two ranges fairly.',
  question: 'What survives when the range of offsets grows?',
  options: ['Every center stays fixed', 'The number of tiles'], answer: 1,
  why: 'Only the horizontal offset uses randomness. The two loops still visit the same rows and columns.',
  task: 'Increase the drift from 4 to 32. Find a pair that overlaps.',
  edit: ['const drift = 4', 'const drift = 32'],
  studio: 'Make three prints from the same seed. Let chance enter position, size or color separately. Draw a box around the part of your flowchart that changes.',
  critique: 'Which print still reveals the grid? Choose one constraint to carry into Drawing Machine.',
  demo: 5,
  code: `const drift = 4;
function setup() {
  createCanvas(560, 420);
  background('#e9d7b7');
  randomSeed(14);
  noStroke();
  for (let y = 36; y < height; y += 58) {
    for (let x = 34; x < width; x += 55) {
      const dx = random(-drift, drift);
      fill(dx < 0 ? '#174556' : '#d85b38');
      rect(x + dx - 21, y - 22, 42, 44, 22, 0, 22, 0);
    }
  }
}`
},
{
  title: 'A brush with a memory',
  look: 'Move across the drawing, then up and down. Each frame adds a row of marks. map translates height into size. Click to clear the paper.',
  question: 'When mouseY is zero, what diameter does map return?',
  options: ['48 pixels', '4 pixels'], answer: 1,
  why: 'The first input endpoint goes to the first output endpoint. Reversing the outputs reverses the gesture.',
  task: 'Make the brush widest at the top. Swap 4 and 48 in map.',
  edit: ['map(mouseY, 0, height, 4, 48)', 'map(mouseY, 0, height, 48, 4)'],
  studio: 'Demonstrate Self Portrait. Then build a drawing machine in which a loop repeats one gesture. Assign speed or direction a second job. Give it to someone without instructions.',
  critique: 'Which motion did your partner discover first? Save a drawing and the rule that made it.',
  demo: 2,
  code: `function setup() {
  createCanvas(560, 420);
  background('#f7e6cb');
  noStroke();
  fill(20, 69, 86, 55);
  for (let x = 0; x < width; x += 4)
    brush(x, 200 + sin(x / 68) * 92, x / 15);
}
function draw() {
  const d = map(mouseY, 0, height, 4, 48);
  if (mouseX > 0) brush(mouseX, mouseY, d);
}
function brush(x, y, d) {
  for (let i = -2; i <= 2; i++)
    circle(x, y + i * 29, d);
}
function mousePressed() {
  background('#f7e6cb');
}`
},
{
  title: 'Crossing a threshold',
  look: 'Move slowly across the dividing line. The while loop repeats a shape until it runs out of space. The condition chooses the shape. Press a key to switch inks.',
  question: 'At exactly the threshold, which branch runs with a strict less-than sign?',
  options: ['Else', 'If'], answer: 0,
  why: 'Equality fails a strict comparison. Test the two neighbors and the boundary itself.',
  task: 'Move the threshold to x equals 140. Test both regions.',
  edit: ['let boundary = 280', 'let boundary = 140'],
  studio: 'For an If, Then… study, write two contrasting responses to one gesture. Add a keyboard event that changes the rule. Exchange boundary tests with a partner.',
  critique: 'Could a visitor discover the switch without a label? Record the transition and one failed test.',
  demo: 1,
  code: `let boundary = 280;
let darkInk = true;
function draw() {
  background('#edc36d');
  stroke(darkInk ? '#1d3648' : '#bc3f2a');
  strokeWeight(5);
  noFill();
  line(boundary, 0, boundary, height);
  let d = 24;
  while (d < 400) {
    if (mouseX < boundary) circle(280, 210, d);
    else rect(280 - d/2, 210 - d/2, d, d);
    d += 23;
  }
}
function setup() { createCanvas(560, 420); }
function keyPressed() { darkInk = !darkInk; }`
},
{
  title: 'Pointillism by sampling',
  look: 'Stand back from Seurat’s La Grande Jatte. The sketch reads one color from each patch of the painting and places a dot at that address. Look for a figure that survives the gaps.',
  question: 'Halve the step on both axes. Approximately how many samples do we need now?',
  options: ['Twice as many', 'Four times as many'], answer: 1,
  why: 'Twice as many columns times twice as many rows gives four times the samples. The dot size follows the step.',
  task: 'Halve the sampling step from 16 to 8. Compare the figures at the water’s edge.',
  edit: ['const stepSize = 16', 'const stepSize = 8'],
  studio: 'Show the threshold study. Open the Pointillism and Expressionism lesson and compare Seurat with Munch. Use one image you can credit. Replace each dot with a mark that suggests a different mood.',
  critique: 'Name one detail the sampling erased and one rhythm it introduced. Keep source credit and both versions.',
  demo: 8, related: 'sampling-expl',
  code: `const stepSize = 16;
async function setup() {
  createCanvas(560, 420);
  const art = await loadImage('dda256-seurat.jpg');
  background('#f4e6ca');
  noStroke();
  art.resize(width, 0);
  const top = (height - art.height) / 2;
  for (let y = 0; y < art.height; y += stepSize) {
    for (let x = 0; x < width; x += stepSize) {
      fill(art.get(x, y));
      circle(x, top + y, stepSize * 1.15);
    }
  }
}`
},
{
  title: 'A color story in frames',
  look: 'Each frame is a flat list of red, green, blue and alpha values. Follow the red sun through a blue filter. The unfiltered strip travels like a playhead.',
  question: 'How many array entries separate the red values of adjacent pixels at density one?',
  options: ['Four', 'One'], answer: 0,
  why: 'Each pixel occupies four entries. Multiplying the row and column address by four lands on red.',
  task: 'Change the blue channel offset from 2 to 0 to boost red instead.',
  edit: ['const channel = 2', 'const channel = 0'],
  studio: 'Storyboard Color Story in three beats. Load a still, then try a short credited video in the Working with video demo. Sample one frame, alter a channel and layer a translucent shape. Cue a sound at the cut.',
  critique: 'Play your sequence silently and again with sound. At what moment did the story change? Save both tests.',
  demo: 13, related: 'webaudio',
  code: `const channel = 2;
function setup() {
  createCanvas(560, 420);
  pixelDensity(1);
  frameRate(24);
  noStroke();
}
function draw() {
  const x = frameCount * 3 % width;
  background('#e69169');
  fill('#ffe28c');
  circle(x, 188, 190);
  fill(23, 67, 75, 206);
  rect(0, 230, width, 190);
  loadPixels();
  for (let i = 0; i < pixels.length; i += 4) {
    const col = (i / 4) % width;
    if (abs(col - x) > 38)
      pixels[i + channel] += 100;
  }
  updatePixels();
}`
}
];
