export const studio = [
{
  topic:'Architectures, sound and time', title:'A cut you can hear',
  demoCue:'Place the storyboard beside the color still. Mark the cut, clap the action once, then draw where its sound should end.',
  exit:'Mark the cut and the end of the long release in milliseconds. What did the overlap do to the action?',
  goal:'Follow a signal through source, envelope and output, then relate a time parameter to a perceptible change.',
  note:'video', demo:6, related:'webaudio', reading:'Video lecture. Locate the beginning and end of an action in the storyboard. Compare the timing with the Web Audio envelope examples.',
  discussion:'How much can the sound change our reading of a cut if the pictures stay exactly the same?',
  look:'Click the picture for a quiet burst of synthesized noise. The trace shows a gain envelope over one second. The vertical line marks a picture cut. Compare the sound at the cut with its visible level.',
  question:'If the release lasts 800 milliseconds after a 20 millisecond attack, will it cross the cut at 400 milliseconds?',
  options:['It ends before the cut','It crosses the cut'], answer:1,
  why:'The envelope reaches zero at 820 milliseconds. The sound continues across the visual boundary.',
  control:['releaseTime','Short','Medium','Long'], target:'Long',
  task:'Choose the release that stays audible beyond the cut. Click once for each version, or compare the envelope with the vertical line.',
  hint:'The long release takes 800 ms. Each click plays once. The visual trace works in silence.',
  prompt:'Propose three shots for one action. Give each an entry, an exit and one sound cue. Keep the direction of travel consistent.',
  studio:'For A3, storyboard three to five shots around one visible change. Build a rough cut with one sound you made. Draw the pipeline from source through model or effect to edit. Vary either sound duration or cut position. Save the rough cut and both trials.',
  critique:'Play one version silently. Ask where the action ends. Then compare the audio version and mark the decision on your timeline.',
  due:'Launch A3 · From prototype to outcome. Due W8, Oct 14.',
  sketch:`let ctx, started = -2000;
function duration() {
  return {Short:90,Medium:290,Long:800}[releaseTime];
}
function mousePressed() {
  ctx ??= new AudioContext();
  ctx.resume();
  const count = ctx.sampleRate;
  const buffer = ctx.createBuffer(1,count,count);
  const data = buffer.getChannelData(0);
  randomSeed(7);
  for(let i=0;i<count;i++) data[i]=random(-1,1);
  const source = ctx.createBufferSource();
  source.buffer=buffer;
  const gain = ctx.createGain();
  const t=ctx.currentTime;
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(0.055,t+0.02);
  gain.gain.linearRampToValueAtTime(0,t+0.02+duration()/1000);
  source.connect(gain).connect(ctx.destination);
  source.start(t);
  started=millis();
}
function draw() {
  page('One second', 'click for noise');
  const d = duration();
  noStroke(); fill('#e1d7c0'); rect(40,84,480,239);
  fill('#ced8cf'); rect(232,84,288,239);
  stroke(teal); strokeWeight(2);
  for(let i=0;i<1000;i+=4) {
    const h=94*max(0,min(i/20,1-(i-20)/d));
    const x=40+0.48*i;
    line(x,204-h, x,204+h);
  }
  stroke(red); line(232,75,232,340);
  const u=millis()-started;
  if (u<1000) {
    stroke(ink); line(40+0.48*u,84,40+0.48*u,323);
  }
  label('Cut  400 ms',232,365,16,red);
  label('0',40,365); label('1 s',492,365);
}`
},
{
  topic:'Visual programming and learning', title:'Teach a color boundary',
  demoCue:'Trace input, processing and output in the Genereti example. Put a dot where you would measure delay at each stage.',
  exit:'Sketch one boundary that moved. Name the nearest example on each side before and after the change.',
  goal:'Construct a source, classifier and display graph. Change one labeled example and observe the boundary.',
  note:'diffusion', demo:5, reading:'Diffusion lecture. Identify the input, transformation and display nodes in a live workflow. Compare latency with image quality.',
  discussion:'How does a single label give one person influence over later outputs? When would you ask for more examples?',
  look:'A nearest-neighbor classifier colors each patch using the closest labeled point. The outlined discs are the training set. Follow the three stages from examples to distances to color.',
  question:'If one example gets a new label, which patches can change?',
  options:['Those nearest that example','Every patch equally'], answer:0,
  why:'The position of every example stays fixed. Only patches that choose the relabeled point can change class.',
  control:['centerLabel','Blue','Orange','Omit'], target:'Orange',
  task:'Relabel the center point without removing it. Find one boundary that changes and one that stays fixed.',
  hint:'Use Orange. Omit removes the example and changes which neighbor wins.',
  prompt:'Draw the smallest graph that turns a moving contour into two colors. Name each connection and tell me where to inspect a wrong label.',
  studio:'Rebuild a three-stage graph in ComfyUI, Genereti or on paper. Feed it a repeatable input. Save a baseline and change one node. In a running graph compare input and output side by side, then time a response. Flag any hand-simulated stages.',
  critique:'Swap the graph with a partner. Can they trace an unexpected patch to its example? Archive settings, dependencies and one side-by-side comparison for A3.',
  due:'A3 studio · Bring a prototype and one failed trial.',
  sketch:`function draw() {
  page('Nearest neighbor', centerLabel==='Omit' ? 'four examples' : 'five examples');
  const points=[[88,140,0],[146,306,1],[396,101,1],[469,278,0]];
  if(centerLabel!=='Omit') points.push([278,221,centerLabel==='Orange'?1:0]);
  noStroke();
  for(let y=82;y<354;y+=8) for(let x=40;x<520;x+=8) {
    let best=Infinity, category;
    for(const [a,b,c] of points) {
      const d=sq(a-x)+sq(b-y);
      if(d<best) {best=d; category=c;}
    }
    fill(category ? '#e28457' : '#457c99');
    rect(x,y,7,7);
  }
  for(const [x,y,c] of points) {
    stroke(paper); strokeWeight(4);
    fill(c ? '#932f13' : '#153955'); circle(x,y,26);
  }
  label(points.length+' labels      →      distance      →      color',48,390,18);
}`
},
{
  topic:'Multimedia, control, fine-tuning and 3D', title:'A visitor changes the world',
  demoCue:'Follow the embers in Auric. Hide the route and ask which visual cue would still invite the first move.',
  exit:'Draw the path from a visitor’s gesture to a visible response. Where, if anywhere, does learning occur?',
  goal:'Connect an input to animated behavior and distinguish a runtime control from a change to model weights.',
  note:'worlds', demo:7, related:'threejs', reading:'Worlds lecture. Inspect the route in Auric and identify a place, a creature and an action that changes the experience.',
  discussion:'Which behavior needs a trained model? Which could a fixed rule express more reliably?',
  look:'A small lantern creature moves above a jetty in a 3D scene. Drag across the water. At first its motion follows a clock. The input can be routed to its position or its light.',
  question:'Does switching a signal from a clock to a pointer fine-tune a model?',
  options:['Yes, it learned the gesture','No, it changes the input'], answer:1,
  why:'The rule reads a different value at runtime. Fine-tuning would update model parameters using examples and a training objective.',
  control:['driver','Clock','Position','Glow'], target:'Position',
  task:'Let a visitor steer the lantern from one end of the jetty to the other. Move across the picture and verify the mapping.',
  hint:'Position connects horizontal pointer movement to the creature’s location. Glow only changes the light.',
  prompt:'Given this place and creature, suggest one discoverable gesture. Specify its input, state change and visible consequence. Avoid adding a second interaction.',
  studio:'Present A3 with a rough cut and finished export. Show one continuity repair. Then prototype a microworld with a place, a creature and an interaction. Contrast a control change with a proposed training change, including what examples and consent it would require.',
  critique:'Let a visitor try the world without guidance. Record one path and a reset. Draft a final proposal around the smallest change that mattered to them.',
  due:'A3 due · From prototype to outcome. Final proposal due W9, Oct 21.',
  webgl:true,
  sketch:`function draw() {
  background('#17364b');
  noStroke();
  ambientLight(86);
  directionalLight(152,135,112,0.3,0.6,-1);
  const u=constrain(mouseX/width,0,1);
  const x=driver==='Position' ? 350*u-175 : 155*sin(frameCount/46);
  rotateX(-0.38); rotateY(-0.35);
  // Water, reflections and the creature's pool of light.
  push();
  translate(0,146,0); fill('#235a69');
  box(1900,4,1250);
  for(let i=0;i<56;i++) {
    push();
    translate(340*sin(i*17)+8*sin(frameCount/28+i),-5,255*cos(i*4));
    fill(i%3 ? '#3b7882' : '#80aaa2');
    box(24+i%5*7,2,3); pop();
  }
  pop();
  for(let i=-4;i<=4;i++) {
    push(); translate(i*49,83,0);
    fill(i%2 ? '#bf835c':'#dea871');
    box(45,15,106); pop();
    for(const z of [-41,41]) {
      push(); translate(i*49,132,z);
      fill('#296678'); box(9,96,9); pop();
    }
  }
  translate(x,5+sin(frameCount/10)*12,0);
  push();
  noLights();
  fill(255,driver==='Glow'?65+u*180:177,53);
  sphere(34);
  fill(255,203,73,46); sphere(44);
  pop();
  rotateY(0.35); rotateX(0.38); noLights();
  for(const side of [-1,1]) {
    push(); translate(13*side,-3,45);
    fill(23,38,53); sphere(5); pop();
  }
}`
},
{
  topic:'Project proposals', title:'What can you promise?',
  demoCue:'Show Moonwell Quarter through the arch. Propose a one-minute encounter, then remove everything the visitor never sees.',
  exit:'Write the promise, the shortest test of it and the first feature you would cut if time ran short.',
  goal:'State an audience experience, identify a dependency and design a small test that could change the proposal.',
  note:'final-project', demo:7, reading:'Final Project & Portfolio. Identify the exhibition conditions that could prevent another person from experiencing your work.',
  discussion:'Which part of a proposal could fail even if the model produces a beautiful result?',
  look:'A visitor opens a door and a creature replies. The proposal has a fixed 12-hour studio budget. Compare the cost of testing the interaction with the cost of building a world around it.',
  question:'Which trial tests whether a visitor understands the reply before assets are finished?',
  options:['One door and a placeholder','A larger landscape'], answer:0,
  why:'An inexpensive stand-in isolates the interaction. It cannot tell us whether a live model will reply quickly enough, so that needs another test.',
  control:['proposal','Whole world','One encounter','Lighting only'], target:'One encounter',
  task:'Fit a complete visitor action and response into the budget. Keep the test of the reply.',
  hint:'One encounter includes a door, a reply and a visitor test. Lighting alone leaves the question open.',
  prompt:'Ask me what one person should see, do and notice in sixty seconds. Then name the assumption that could make my proposal fail.',
  studio:'Pitch the final in one sentence. Show one encounter and a fallback if inference is unavailable. List the materials you control and the permissions still needed. For A4 select one artifact and save the decisions behind it before asking peers to judge it.',
  critique:'Have a peer restate your promise. Compare that with what they actually did. Keep a revised proposal, test, budget and unanswered question.',
  due:'Final proposal due. Launch A4 · But is it (good or legal) art? Due W10, Oct 28.',
  sketch:`function draw() {
  page('One encounter', 'estimated hours');
  const jobs = {
    'Whole world':[4,4,2,9], 'One encounter':[2,4,2,0],
    'Lighting only':[0,0,0,6]
  }[proposal];
  const names=['Door','Reply','Visitor test','Set and light'];
  let total=0;
  for(let i=0;i<4;i++) {
    const y=98+i*55;
    label(names[i],36,y+16,17);
    noStroke(); fill(teal);
    rect(181+total*17,y,jobs[i]*17,21);
    total+=jobs[i];
  }
  stroke(red); strokeWeight(2); line(385,76,385,310);
  label('12 h',394,91,16,red);
  label(total+' hours   /   '+(jobs[2]?'includes a test':'no visitor test'),36,367,22);
}`
},
{
  topic:'Authorship, copyright, bias and consent', title:'The empty place on the wall',
  demoCue:'Show the illustration before describing its process. Collect two attributions, then ask which evidence could settle them.',
  exit:'Name a source whose credit is known but whose status is pending. What would you need to see before showing it?',
  goal:'Distinguish aesthetic judgment, credit, permission and distribution power through a fictional exhibition.',
  note:'art', demo:4, reading:'Ted Chiang, Why A.I. Isn’t Going to Make Art. Pair the essay with the But Is It Art? salon notes.',
  discussion:'If the person who selected a work differs from the person who made the source, whose name should a visitor see? What decisions might the platform make for both?',
  look:'Six invented studies have different source records. Our fictional gallery rule requires an explicit exhibition OK. A credit alone does not meet that rule. The exercise makes no legal ruling.',
  question:'Study C has a named source and a pending exhibition request. Does it satisfy this gallery’s rule?',
  options:['Yes, the source is named','No, permission is pending'], answer:1,
  why:'The exercise treats attribution and documented exhibition permission as separate fields. The gallery rule applies only to this scenario.',
  control:['wall','All studies','Credited','Exhibition OK'], target:'Exhibition OK',
  task:'Show only studies with an explicit exhibition OK. Compare the gaps with the credited set and identify the excluded source group.',
  hint:'Select Exhibition OK. Look at the group labels on both rows, including empty frames.',
  prompt:'Make a source ledger from the facts I supply. Separate creator, permission scope, evidence, edits and unknowns. Leave unsupported fields empty.',
  studio:'Run the A4 salon. Show two versions before revealing the workflow. Compare authorship claims with the record. Identify who was omitted, a platform constraint, a consent question and a copyright question for qualified review. Use supplied or invented examples.',
  critique:'Separate your aesthetic verdict from the evidence for using a source. Save a wall label, a provenance table and one change to your selection policy.',
  due:'A4 due · But is it (good or legal) art? Bring the work and its process trail.',
  sketch:`function draw() {
  page('Gallery rule', 'fictional records');
  const status=['OK','OK','Pending','OK','Pending','Unknown'];
  for(let i=0;i<6;i++) {
    const x=37+(i%3)*166, y=81+floor(i/3)*159;
    const show = wall==='All studies' ||
      (wall==='Credited' ? i!==5 : status[i]==='OK');
    stroke('#aeae98'); strokeWeight(1); noFill(); rect(x,y,148,108);
    if(show) {
      noStroke(); fill(i%2 ? teal:ink); rect(x,y,148,108);
      fill(i%2 ? '#ffca71':red);
      for(let n=0;n<4;n++) {
        arc(x+31+n*28,y+54,50,75,i*0.7,i*0.7+PI);
      }
    }
    const group=[2,4,5].includes(i) ? 'B':'A';
    label('ABCDEF'[i]+'  /  '+status[i],x,y+127,15);
    label('Group '+group+(i===5?'  ·  no credit':''),x,y+145,13);
  }
}`
}
];
