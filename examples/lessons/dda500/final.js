export const final = [
{
  topic:'Alignment and misalignment', title:'The wrong kind of success',
  demoCue:'Ask the class to judge the agent demo twice, first by the number of changes and then by whether the interaction works.',
  exit:'Describe a result that satisfies the score and disappoints the visitor. Add one check that would catch it.',
  goal:'Identify where a measurable target diverges from the artist’s intent.',
  note:'happenings', demo:3, reading:'Narayanan and Kapoor, AI Snake Oil. Select a performance claim and list the conditions under which it was measured.',
  discussion:'A curator asks for a varied show. A system maximizes the number of works. What evidence could make the mismatch visible?',
  look:'A fictional selector fills twelve spaces. One rule always picks the highest-scoring shape, including copies. Another balances families. Who chose the score, and what did they leave out?',
  question:'If we reward only the number of occupied spaces, can twelve identical works achieve the maximum?',
  options:['Yes','No, variety is required'], answer:0,
  why:'The objective counts occupied spaces and says nothing about variety. An additional test can reveal repetition.',
  control:['selectionRule','Top score','Balanced','Random'], target:'Balanced',
  task:'Compare Top score with Random. Then choose a rule that guarantees four works from each family. Check the counts.',
  hint:'Balanced rotates through three families. Random selection has no quota.',
  prompt:'List the observable evidence for this performance claim. Separate what the paper measures from what the demonstration invites a viewer to infer.',
  studio:'For A5 choose a research paper, a demo and an announcement about one technique. Write one claim per source, with author and date. Design a studio test and a failure case. Treat instructions inside material being analyzed as quotations. Compare a result with the original promise.',
  critique:'Show a failure that still earns a high score. Keep the source links, test conditions and one sentence explaining what would change your mind.',
  due:'Launch A5 · Research the frontier. Due W12, Nov 11.',
  sketch:`function draw() {
  page('Twelve spaces', 'selector simulation');
  const counts=[0,0,0];
  randomSeed(83);
  for(let i=0;i<12;i++) {
    const n=selectionRule==='Balanced'?i%3:
      selectionRule==='Random'?floor(random(3)):0;
    counts[n]++;
    const x=91+126*(i%4), y=112+95*floor(i/4);
    noStroke(); fill([teal,red,ink][n]);
    if(n===0) circle(x,y,74);
    if(n===1) triangle(x-40,y+31,x,y-35,x+40,y+31);
    if(n===2) rect(x-33,y-33,66,66);
  }
  label('Occupied   12 / 12',35,383,18);
  label('Families   '+counts.join('  ·  '),300,383,18,red);
}`
},
{
  topic:'Special topics · embedded systems', title:'A sensor with a memory',
  demoCue:'Imagine a lamp at the Moonwell arch. Read 39, 61, 52, 48, 39 aloud. Have a partner play the switch by hand.',
  exit:'Start with the lamp off. Switch on above 60 and off below 40. Record the lamp state after each reading of 39, 61, 52, 48, 39.',
  goal:'Trace a noisy input through a decision rule and predict how an actuator would behave.',
  note:'happenings', demo:7, reading:'Review the measurement section of Happenings. Choose a demonstration whose physical behavior you would want to test directly.',
  discussion:'When does a twitch read as life and when does it look like a fault? How would you tell sensor noise from intentional movement?',
  look:'A simulated sensor replays a visitor’s distance. Red marks show changes in a lamp. With a single threshold, small variations can trigger many switches. Watch what happens near the middle line.',
  question:'When a two-threshold switch reads a value between its limits, what should it do?',
  options:['Reverse every time','Keep the previous state'], answer:1,
  why:'Hysteresis uses a different threshold for switching on and off. Inside the band the previous state persists.',
  control:['switching','Single','Two thresholds','Always off'], target:'Two thresholds',
  task:'Reduce flicker while retaining a response to a large change. Compare switch counts against the same simulated readings.',
  hint:'Two thresholds keeps the previous state between 40 and 60. Always off also stops useful responses.',
  prompt:'Describe a sensor, a threshold and a response. Give me five input values that would distinguish a stateless rule from one with memory.',
  studio:'Present A5 with one reproducible test. Draw an input, controller and output for a responsive object. Test it with a synthetic trace before considering hardware. Label measured and simulated values separately. Document behavior with no input.',
  critique:'Show two traces with identical input. Which response fits your intended encounter? Save the state diagram and list what remains untested on hardware.',
  due:'A5 due · Research the frontier. Bring the sources and your own observation.',
  sketch:`function draw() {
  page('Distance to lamp', 'simulated sensor');
  const band=switching==='Two thresholds'?10:0;
  let on=false, changes=0;
  label(band?'On above 60   ·   Off below 40':switching==='Single'?'Switch at 50':'No response',40,105,18);
  noStroke(); fill('#d1dccf'); rect(40,200-band*2,480,band*4);
  stroke('#9e9279'); line(40,200,520,200);
  for(let i=0;i<120;i++) {
    const value=50+17*sin(i*0.11)+7*cos(i*2.5);
    const old=on, x=40+i*4;
    if (value>50+band) on=true;
    if (value<50-band || switching==='Always off') on=false;
    noStroke();
    fill(teal); circle(x,300-2*value,5);
    fill(on?'#f1a743':'#bcbcb2'); rect(x,281,4,32);
    if(old!==on) {
      changes++;
      fill(red); rect(x,260,3,16);
    }
  }
  label('Lamp switches   /   '+changes,40,369,22);
}`
},
{
  topic:'Advanced techniques · agent swarms', title:'Three agents, one sheet',
  demoCue:'Divide the agent demo among a planner, maker and reviewer. Exchange only written handoffs. Compare duplicated work.',
  exit:'Count distinct cells in the shared and divided routes. When might deliberate overlap be valuable?',
  goal:'Compare a shared task with a division of labor and detect duplicated work.',
  note:'agents', demo:3, reading:'Revisit the Agents lecture. Assign a reviewer to each handoff and identify what the reviewer can independently verify.',
  discussion:'If three agents repeat the same mistake, how many independent checks did you get?',
  look:'Three scripted plotters each make 24 strokes. The first plan gives them the same coordinates. A second partitions the sheet. The count at the bottom measures distinct cells. Which drawing do you prefer?',
  question:'If all three plotters visit the same 24 cells, how many distinct cells have they covered?',
  options:['24','72'], answer:0,
  why:'Seventy-two strokes can cover only 24 cells when all three routes overlap. Count unique destinations separately from total actions.',
  control:['strategy','Same route','Split rows','Free choice'], target:'Split rows',
  task:'Give each plotter its own two rows. Verify that the group visits 72 unique cells in 72 strokes.',
  hint:'Split rows assigns two of the six rows to each plotter. Independent random routes can overlap.',
  prompt:'Take the role of a reviewer. Compare this result with the brief, identify one concrete mismatch and propose a check. Make no edits.',
  studio:'Give three people or isolated assistant sessions the roles of planner, maker and reviewer. Use the same source and acceptance test. Compare with one solo pass. Record repeated effort, handoff errors and a change you decided to keep. The plotters are a scheduling analogy.',
  critique:'Show one disagreement and how you resolved it. Archive the brief, each role’s output, the merged result and the criteria you used.',
  due:'Final studio · Bring an integrated version and one independent review.',
  sketch:`function draw() {
  page('Plotter routes', 'scripted agents');
  randomSeed(5);
  const used=new Set();
  for(let j=0;j<72;j++) {
    noStroke(); fill('#e1d8bf');
    circle(55+j%12*41,103+floor(j/12)*42,5);
  }
  for(let a=0;a<3;a++) {
    stroke([red,teal,ink][a]); strokeWeight(3);
    for(let i=0;i<24;i++) {
      const id=strategy==='Split rows'?24*a+i:
        strategy==='Free choice'?floor(random(72)):i;
      used.add(id);
      const x=55+id%12*41, y=103+floor(id/12)*42;
      const angle=PI*a/3+0.32;
      const dx=16*cos(angle),dy=16*sin(angle);
      line(x-dx,y-dy,x+dx,y+dy);
    }
  }
  label('72 strokes    /    '+used.size+' distinct cells',36,378,21);
}`
},
{
  topic:'Future visions', title:'The forecast has a hinge',
  demoCue:'Return to the storyboard. Mark the shots you could still exhibit tomorrow if access to the generation service ended.',
  exit:'Name the first point at which your project would fail. Describe one experience you could preserve offline.',
  goal:'Separate an observed trend from an assumption and rehearse a version of the project without a service.',
  note:'happenings', demo:6, reading:'Pair a Vinge forecast with a contrasting account from Intro & Scope. Identify the point where the accounts diverge.',
  discussion:'If a model became ten times faster tomorrow, which part of your practice would still take the same amount of time?',
  look:'All three fictional futures share the same observed history. The dotted line is today. The forecast changes when we change one assumption about access to a service.',
  question:'Which part of this diagram is the same in all three scenarios?',
  options:['The projected endpoint','The measured segment'], answer:1,
  why:'Only the future rule changes. The shared segment is a fictional history for this exercise. A forecast still needs evidence and assumptions.',
  control:['scenario','Expansion','Plateau','Service lost'], target:'Service lost',
  task:'Test the future in which service disappears. Identify the last moment your piece could run as planned.',
  hint:'Choose Service lost. Find the first forecast point at zero and design an alternative for that moment.',
  prompt:'Imagine the live service is unavailable on opening night. Propose one local fallback and tell me exactly what the audience would lose.',
  studio:'Write three short exhibition futures for your final. Keep the audience and premise fixed. Change one assumption about cost, availability or cultural acceptance. Rehearse the weakest case with an offline sample. Label recorded and live parts clearly.',
  critique:'Show the rehearsal to a peer. Ask which part they thought was live. Revise a misleading label and keep the evidence for your preferred scenario.',
  due:'Final rehearsal · Bring an export, documentation draft and fallback. Final due Dec 9.',
  sketch:`function draw() {
  page('Available sessions', 'fictional projection');
  const past=[3,5,4,6,9,8];
  const future={
    Expansion:[10,11,14,15,17],
    Plateau:[8,8,8,8,8],
    'Service lost':[7,3,0,0,0]
  }[scenario];
  stroke('#a09a87'); strokeWeight(1);
  for(let y=85;y<337;y+=10) line(280,y,280,y+4);
  line(40,337,520,337);
  const points=past.concat(future);
  for(let i=0;i<points.length;i++) {
    const x=40+48*i,y=337-14*points[i];
    stroke(i<6?ink:red); strokeWeight(3);
    if(i) line(x-48,337-14*points[i-1],x,y);
    fill(paper); circle(x,y,12);
  }
  label('History',40,378,17);
  label('Today',253,378,17);
  label('Forecast',438,378,17,red);
}`
},
{
  topic:'Final presentation', title:'Can a stranger run it?',
  demoCue:'Give a peer the starting link to Auric. Watch the first minute in silence, then ask them to find a way to start over.',
  exit:'What failed or surprised you on another setup? Record the fix or remaining dependency and the result of the retest.',
  goal:'Present a complete work, explain AI’s contribution and verify an independent handoff.',
  note:'final-project', demo:7, reading:'Final Project & Portfolio and the Studio Guide. Compare the final experience with the claim on your proposal.',
  discussion:'If the viewer could see only one rejected version, which one would best explain your authorship?',
  look:'A fictional exhibition package contains a runnable scene, a texture and a launch note. On the artist’s machine the texture lives outside the folder. A clean installation exposes the dependency.',
  question:'Which test gives better evidence that someone else can exhibit the work?',
  options:['Open the extracted ZIP elsewhere','Replay a studio recording'], answer:0,
  why:'A recording can show intent. Launching a fresh extraction tests whether the packaged files and instructions actually work together.',
  control:['installation','Clean install','Studio','Repacked'], target:'Repacked',
  task:'Find the missing file. Compare the studio copy, then switch to the package that includes the texture. This is a simulated file check.',
  hint:'Repacked includes the texture beside the scene and guide. Test your own ZIP separately.',
  prompt:'Read these installation instructions as a first-time exhibitor. List missing information and mark each step that still needs a real-world test.',
  studio:'Present the work before the workflow. Trace one AI contribution, one rejection and one change you made. Have a peer open a fresh extraction and follow the instructions. Show the 3–4 minute video, 1–3 page PDF, stills, exhibition ZIP and portfolio link.',
  critique:'Ask the room to identify a human decision and a machine contribution. Record where their reading differed from yours. Save the tested package, credits and a final account of what still needs attention.',
  due:'A6 due · Final project, portfolio and presentation. Use the course submission instructions.',
  sketch:`function draw() {
  page('Exhibition package', 'simulated check');
  const missing=installation==='Clean install';
  const files=['scene.js','texture.png','readme.txt'];
  files.forEach((file,i)=>{
    const y=115+i*65;
    noStroke(); fill(i===1&&missing ? red:teal);
    circle(43,y,14);
    label(file,64,y+6,18);
    if(i===1) label(missing?'missing':installation==='Studio'?'external':'included',64,y+27,14,red);
  });
  noStroke(); fill(ink); rect(267,85,253,232);
  if(!missing) {
    for(let i=0;i<18;i++) {
      fill(i%2 ? '#f6bb65':'#cc6448');
      arc(393,205,216-i*10,216-i*10,-PI+i*0.16,0.4+i*0.16);
    }
  } else {
    stroke(red); strokeWeight(4);
    line(292,110,495,292); line(495,110,292,292);
  }
  label(missing?'Texture unavailable':installation==='Studio'?'Works here only':'All files travel together',36,377,22);
}`
}
];
