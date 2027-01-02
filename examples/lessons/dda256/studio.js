export const studio = [
{
  title: 'A hand without a camera',
  look: 'Move the pointer slowly, then make a sudden jump. It stands in for a tracked fingertip. The ring is the input and the ink follows a fraction of the remaining distance each frame.',
  question: 'Which smoothing value follows the input immediately?',
  options: ['0.1', '1'], answer: 1,
  why: 'lerp takes a fraction of the distance to the target. One covers the entire gap in a single frame.',
  task: 'Set the fraction to 1. Draw a sharp corner.',
  edit: ['const follow = 0.08', 'const follow = 1'],
  studio: 'Present Virtual World. Compare this pointer with the hands in Strings in the Air. Sketch a final project that combines input with one earlier technique. Plan an alternative for visitors without a camera.',
  critique: 'Which delay felt expressive and which felt broken? Document one gesture and the response you intend.',
  related: 'airstrings', demo: 7,
  code: `const follow = 0.08;
let x = 280, y = 210;
function setup() {
  createCanvas(560, 420);
  background('#f3dfbe');
}
function draw() {
  background(243, 223, 190, 15);
  const tx = mouseX || 280, ty = mouseY || 210;
  x = lerp(x, tx, follow);
  y = lerp(y, ty, follow);
  noStroke();
  fill('#bb492d');
  circle(x, y, 48);
  stroke('#153a4e');
  strokeWeight(3);
  noFill();
  circle(tx, ty, 60);
}`
},
{
  title: 'Hinges and shadows',
  look: 'Watch where the arm joins the silhouette. The shoulder stays fixed while the hand describes an arc. A second turn happens at the elbow in the first joint’s coordinate system.',
  question: 'Which joint carries the other through space?',
  options: ['The shoulder', 'The elbow'], answer: 0,
  why: 'The elbow translation happens after the shoulder rotation. It inherits that rotation and then adds its own.',
  task: 'Double the reach from 70 to 140 and watch for a collision.',
  edit: ['const reach = 70', 'const reach = 140'],
  studio: 'Compare the layered set in The silhouette film with this flat hinge. Make a three-panel storyboard for your final. Label two techniques, one technical risk and the smallest test that could reveal it.',
  critique: 'Pitch the project in one sentence. Ask a peer to describe what the audience actually does. Keep the revised storyboard.',
  related: 'reiniger', demo: 10,
  code: `const reach = 70;
function setup() {
  createCanvas(560, 420);
}
function draw() {
  background('#d96442');
  noStroke();
  fill('#f9d584');
  circle(320, 201, 375);
  fill('#182335');
  ellipse(174, 314, 130, 302);
  circle(174, 116, 90);
  triangle(204, 99, 240, 125, 200, 131);
  translate(195, 221);
  rotate(sin(frameCount * 0.03) * 0.54);
  stroke('#182335');
  strokeWeight(27);
  line(0, 0, reach, 0);
  translate(reach, 0);
  rotate(-1 + cos(frameCount * 0.03) * 0.7);
  line(0, 0, 103, 0);
  circle(104, 0, 13);
}`
},
{
  title: 'Build one complete interaction',
  look: 'Drag from left to right to open the curtains. The same variable controls both sides. Find the smallest opening that lets you recognize the scene.',
  question: 'What keeps the opening centered?',
  options: ['One value drives both edges', 'The color of the sky'], answer: 0,
  why: 'The two inner edges move equally far from the midpoint in opposite directions.',
  task: 'Let the curtains uncover the full width. Increase the maximum half-opening to 280.',
  edit: ['const limit = 110', 'const limit = 280'],
  studio: 'Build the shortest complete route through your final. Use placeholders for everything beyond the essential gesture and response. Put it in front of a partner for one uninterrupted minute.',
  critique: 'Write down the first unexpected action. Save a runnable prototype and one question for the next test.',
  demo: 11,
  code: `const limit = 110;
let gap = 58;
function setup() {
  createCanvas(560, 420);
  noStroke();
}
function draw() {
  background('#e3af7b');
  fill('#ec6240');
  circle(280, 172, 183);
  fill('#387377');
  rect(0, 222, width, 198);
  fill('#fdd691');
  for (let y = 228; y < height; y += 14) {
    const w = 90 + sin(y + frameCount/28)*49;
    rect(280 - w/2, y, w, 5);
  }
  fill('#1b283a');
  rect(0, 0, 280 - gap, height);
  rect(280 + gap, 0, 280 - gap, height);
}
function mouseDragged() {
  gap = constrain(mouseX / width, 0, 1) * limit;
}`
},
{
  title: 'A test without instructions',
  look: 'Click the small disc to switch the scene. Try just outside it. The visible disc and its invisible hit area start at different sizes. Where would a first-time visitor click?',
  question: 'A click 20 pixels from the center fails. Why?',
  options: ['The circle is too dark', 'The hit radius is only 12'], answer: 1,
  why: 'The drawn diameter is 96. A hit radius of 48 will include the whole visible disc.',
  task: 'Match the hit radius to the visible radius of 48.',
  edit: ['const hit = 12', 'const hit = 48'],
  studio: 'Exchange final prototypes. Observe three attempts without coaching. Record action, expected response and actual response. Repair one mismatch and test it with another visitor.',
  critique: 'What changed in the second test? Save your observation sheet alongside a before-and-after capture.',
  code: `const hit = 12;
let night = false;
function setup() {
  createCanvas(560, 420);
  noStroke();
}
function draw() {
  background(night ? '#152a47' : '#f3bf76');
  fill(night ? '#f0e8cc' : '#d75435');
  circle(390, 123, 96);
  fill(night ? '#0d1d33' : '#225861');
  triangle(-60, 420, 109, 133, 400, 420);
  triangle(156, 420, 361, 228, 640, 420);
}
function mousePressed() {
  if (dist(mouseX, mouseY, 390, 123) <= hit)
    night = !night;
}`
},
{
  title: 'Find the missing stripe',
  look: 'Compare the five swatches at the bottom with the tall stripes. Count the passes through the loop. What is the last index that actually reaches rect?',
  question: 'With five colors and i below length minus one, which index is skipped at the end?',
  options: ['4', '5'], answer: 0,
  why: 'The test stops at four before the last valid index runs. Using i below length visits zero through four safely.',
  task: 'Remove the subtraction from the loop bound so all five colors print.',
  edit: ['i < inks.length - 1', 'i < inks.length'],
  studio: 'Choose one defect in your final. Write steps that reproduce it. Make a copy and remove everything unrelated. Inspect the first, last and empty cases. Apply the smallest repair to the full project.',
  critique: 'Can a partner reproduce the failure on the old copy and verify the fix on the new one? Keep the test with your source.',
  code: `const inks = ['#203749', '#347875', '#f3b251',
              '#dc6436', '#823949'];
function setup() {
  createCanvas(560, 420);
  background('#f4e4c9');
  noStroke();
  for (let i = 0; i < inks.length - 1; i++) {
    fill(inks[i]);
    rect(30 + i*100, 32, 90, 285);
  }
  for (let i = 0; i < inks.length; i++) {
    fill(inks[i]);
    circle(75 + i*100, 363, 24);
  }
}`
},
{
  title: 'Rehearse a clean start',
  look: 'Click to leave a trail of dots, then double-click to restart. A previous run still leaves evidence. Find the variable that remembers where you clicked.',
  question: 'Why does clearing the background alone fail?',
  options: ['The canvas is too small', 'draw reads the old list again'], answer: 1,
  why: 'The list survives between frames. Clearing it at restart makes the next frame draw only the starting image.',
  task: 'Replace the empty reset function with function resetMarks() { marks = []; } and test another double-click.',
  edit: ['function resetMarks() {}', 'function resetMarks() { marks = []; }'],
  studio: 'Freeze a presentation copy. Test from a fresh tab with sound off, missing input and a second visitor. Check asset paths and permissions. Prepare a short fallback recording and credit sheet.',
  critique: 'Have someone else launch, use and reset the piece. Keep their launch instructions and your last known working copy.',
  code: `let marks = [];
function resetMarks() {}
function setup() {
  createCanvas(560, 420);
  noStroke();
}
function draw() {
  background('#1c384b');
  fill('#f7cf88');
  circle(280, 210, 118);
  fill('#eb724b');
  for (const p of marks) circle(p.x, p.y, 44);
}
function mousePressed() {
  marks.push({x: mouseX, y: mouseY});
}
function doubleClicked() { resetMarks(); }`
},
{
  title: 'Show the change',
  look: 'These two studies use the same marks. One parameter makes a different composition. Describe the difference before reading the code. What evidence supports your interpretation?',
  question: 'Which change would isolate the effect of spacing?',
  options: ['Change spacing alone', 'Change spacing and color'], answer: 0,
  why: 'Keeping color, count and size fixed lets the audience attribute a difference to position.',
  task: 'Give the right study a spacing of 24 and compare the negative space.',
  edit: ['const spacing = 14', 'const spacing = 24'],
  studio: 'Present the final live. Let a visitor act first. Show the intent, a discarded version and a consequential code choice. Ask the room for observations before interpretations or advice.',
  critique: 'Write one precise observation from a peer, one revision you would make and one decision you would defend. Archive the final with credits.',
  code: `const spacing = 14;
function setup() {
  createCanvas(560, 420);
  background('#f4e5c9');
  stroke('#1d4555');
  line(280, 32, 280, 388);
  study(140, 10);
  study(420, spacing);
}
function study(x, gap) {
  noStroke();
  for (let i = -4; i <= 4; i++) {
    fill(i === 0 ? '#df5636' : '#1d4555');
    ellipse(x + i*gap, 210 + i*16, 17, 162);
  }
}`
},
{
  title: 'Cut the semester reel',
  look: 'This is a timing sketch for eleven assignments and a final. Watch the playhead. Each bar reserves screen time. The last bar is the final project. Decide which works need a full interaction to be understood.',
  question: 'At two seconds for each assignment plus eight for the final, how long is the cut?',
  options: ['24 seconds', '30 seconds'], answer: 1,
  why: 'Eleven times two plus eight makes thirty. This example tests a pacing idea. Set your own timing for the actual reel.',
  task: 'Increase the final slot to 8 seconds. Read the revised total.',
  edit: ['const finalSeconds = 2', 'const finalSeconds = 8'],
  studio: 'Assemble a video reel of all eleven assignments and the final. Replace the timing bars with actual captures in your editor. Include titles, sources and credits. Test your portfolio links and play the exported file from start to finish.',
  critique: 'Ask a viewer to identify a change in how you use code. Compare their answer with your opening portrait. Keep the reel, source files and portfolio together.',
  demo: 14,
  code: `const finalSeconds = 2;
function setup() {
  createCanvas(560, 420);
  textSize(20);
  noStroke();
}
function draw() {
  background('#1b3346');
  const total = 22 + finalSeconds;
  const unit = 504 / total;
  fill('#f5d599');
  text('11 studies + final   /   ' + total + ' s', 28, 95);
  for (let i = 0; i < 12; i++) {
    const len = i === 11 ? finalSeconds : 2;
    fill(i === 11 ? '#e76545' : '#6dafaa');
    rect(28 + i*2*unit, 148, len*unit - 3, 123);
    fill('#f5d599');
    text(i === 11 ? 'F' : i+1, 28 + i*2*unit, 303);
  }
  const t = (millis()/1000) % total;
  rect(28 + t*unit, 126, 3, 160);
}`
}
];
