export const foundations = [
{
  topic:'History and cultural context', title:'Who wins the drawing test?',
  demoCue:'Put the two pre-training slides side by side. Ask each group to invent a task that would test one of the forecasts.',
  exit:'Name a situation in which the faster trace is worth the lost detail. Mark the detail you give up.',
  goal:'Distinguish a model, its interface and the test someone designed for it.',
  note:'intro', demo:1, reading:'Alan Turing, Computing Machinery and Intelligence (1950). Compare the proposed test with one creative task in the Intro notes.',
  discussion:'Who gets to decide what counts as intelligence? What would a sign painter and a cartographer each notice about the same drawing?',
  look:'Two fictional tools trace a dotted shoreline. Red marks the winner. A is quick and cuts corners. B takes longer and follows the bends. Which would you use for a live projection?',
  question:'Can changing only the scoring rule reverse the ranking?',
  options:['Yes, the goal changes','No, the traces are fixed'], answer:0,
  why:'The traces stay fixed. A takes less time, while B has smaller average vertical error. A winner only makes sense for a particular criterion.',
  control:['criterion','Time','Trace error','Both'], target:'Trace error',
  task:'Choose the criterion that rewards following the shoreline. Compare the highlighted result with the faster tool.',
  hint:'Time measures delay. Trace error measures vertical distance from the reference.',
  prompt:'Trace this shoreline with one continuous stroke. Preserve the inlet on the right. Return only the drawing.',
  studio:'Draw a contour yourself. Give the same contour and brief to two available systems, or compare two interfaces to one model. Save two trials per setup. Measure one visible feature and the time you waited. Label the interfaces and models separately.',
  critique:'Show the losing trace first. Under what conditions would you choose it? Keep your input, four trials, criterion and one choice you made.',
  due:'Start a process log. Bring a creative problem you can test twice.',
  sketch:`function coast(x) {
  return 31 * sin(x / 49) + 9 * cos(x / 9)
    - 38 * exp(-sq((x - 365) / 18));
}
function draw() {
  page('Shoreline trials', 'illustrative data');
  for (let i = 0; i < 2; i++) {
    const y = 132 + i * 159;
    const win = criterion === 'Both' ||
      (criterion === 'Time' ? i === 0 : i === 1);
    let error = 0;
    for (let x = 0; x < 480; x += 3) {
      const ref = coast(x);
      const step = i ? 9 : 60;
      const a = floor(x / step) * step;
      const estimate = lerp(coast(a), coast(a + step), (x - a) / step);
      error += abs(estimate - ref);
      noStroke();
      fill('#536877');
      circle(40 + x, y + ref, 3);
      fill(win ? red : teal);
      circle(40 + x, y + estimate, 5);
    }
    label((i ? 'B   920 ms' : 'A   180 ms') + '    /    ' +
      (error / 160).toFixed(1) + ' px mean error', 40, y+69, 17, win ? red : ink);
  }
}`
},
{
  topic:'Problem solving and platforms', title:'An argument under pressure',
  demoCue:'Underline one assumption in Vinge. Let a partner supply a counterexample, then time how long it takes to verify it.',
  exit:'Rewrite one claim so it could be proved wrong. Which observation would do that?',
  goal:'Turn a forecast into a claim with a test and a possible counterexample.',
  note:'problem-solving', demo:2, reading:'Read the assigned Ted Chiang and Ken Liu essays. Use Vernor Vinge’s singularity essay as context for the written studio brief.',
  discussion:'When a system gives persuasive advice, what would make you pause before acting on it? Which assumption does the advice depend on?',
  look:'The claim is that a faster generator always shortens a project. These invented runs include waiting for review. First compare only the time spent generating.',
  question:'If generation takes 2 minutes and review takes 14, does that beat a 10-minute manual process?',
  options:['Yes, it took 2 minutes','No, it took 16 minutes'], answer:1,
  why:'Review is part of production. This example challenges the word “always” without settling the general question.',
  control:['scope','Generation','Review','Full process'], target:'Full process',
  task:'Include every stage in the comparison. Find the slower route and name the missing cost.',
  hint:'The full process includes the teal work and orange review segments.',
  prompt:'Ask me three questions that would expose a hidden assumption in my argument. Leave the rewriting to me.',
  studio:'For A1, take a position in about 300 words on surviving a post-human era. Start with Vinge. Test a premise against a concrete example. Compare a local and a hosted route on the same nonprivate excerpt if available. Record any AI involvement, including a suggestion you rejected.',
  critique:'Trade drafts. Underline the author’s claim and circle the evidence. Submit the response with a process account including the problem, tools, prompt, failure and repair.',
  due:'Launch A1 · Problem solving. Due W3, Sep 9.',
  sketch:`function draw() {
  page('Time to finish', 'fictional trial  /  minutes');
  const rows = [['Manual',10,0], ['Assisted',2,14]];
  for (let i = 0; i < rows.length; i++) {
    const [name, work, review] = rows[i];
    const a = scope === 'Review' ? 0 : work;
    const b = scope === 'Generation' ? 0 : review;
    const y = 115 + 129*i;
    label(name + '   /   ' + (a+b) + ' min', 38, y-16, 20);
    noStroke();
    fill('#dfd9c8'); rect(38,y,480,58);
    fill(teal); rect(38,y,a*30,58);
    fill(red); rect(38+a*30,y,b*30,58);
    for (let x=1; x<16; x++) {
      stroke(paper); line(38+x*30,y,38+x*30,y+58);
    }
  }
  label('Work',38,366,18,teal);
  label('Review',144,366,18,red);
}`
},
{
  topic:'Language models and ethics', title:'What follows the light?',
  demoCue:'Return to the pre-training slides. Cover one occurrence of “stage light turns”. Recount by hand before changing the source.',
  exit:'Give the numerator and denominator for “turns” in both contexts. What changes if you remove a repeated line?',
  goal:'Build a small next-word model and separate the frequency of a phrase from its truth.',
  note:'problem-solving', demo:1, reading:'Vaswani et al., Attention Is All You Need (2017). Find the role of context in the introduction. Contrast it with this count model.',
  discussion:'Whose vocabulary disappears if we keep only the most frequent answer? Who agreed to contribute the text?',
  look:'This word counter learns from six invented lines. It sees the words after “light”. Change how far it looks back, then inspect the counts. A large language model uses a much richer representation.',
  question:'After “stage light”, which ending appears most often in these lines?',
  options:['Fades','Turns'], answer:1,
  why:'After “light”, “fades” leads with three of six. After “stage light”, both matches end in “turns”.',
  control:['context','light','stage light','harbor light'], target:'stage light',
  task:'Give the counter enough context to select the stage examples. Read the sample size along with the leading word.',
  hint:'Choose the two-word history that includes stage. The results are counts from this tiny corpus.',
  prompt:'Using only my supplied lines, suggest two continuations. Quote the line behind each suggestion or mark it as invention.',
  studio:'Share A1. Write six lines you can share. Change one recurring phrase and compare the counts. Give a small and a larger language model the same brief if available. Separate borrowed words, inventions and claims that need checking. Keep a manual baseline.',
  critique:'Read one line in three versions. What did the context change? Record who supplied the text, what you withheld and one statement you verified independently.',
  due:'A1 due · Problem solving. Bring its process account.',
  sketch:`const lines = [
  'stage light turns', 'harbor light fades',
  'street light fades', 'stage light turns',
  'harbor light flickers', 'room light fades'
];
function draw() {
  page('Next word', 'count model');
  // Match the words immediately before the ending, even in the middle of a line.
  const matches = lines.filter(s => {
    const history = s.slice(0,s.lastIndexOf(' '));
    return (' '+history).endsWith(' '+context);
  });
  lines.forEach((s,i) => {
    label(s, 36, 108+i*40, 19, matches.includes(s) ? ink : '#928d81');
  });
  ['turns','fades','flickers'].forEach((word,i) => {
    const n = matches.filter(s=>s.endsWith(word)).length;
    const y = 111 + i*79;
    label(word + '   ' + n + '/' + matches.length, 325,y,18);
    noStroke(); fill(i === 0 ? red : teal);
    if (matches.length) rect(325,y+11,182*n/matches.length,19);
  });
  label('Context    /    ' + context, 36, 380, 21, red);
}`
},
{
  topic:'Agents, code, MCP and safety', title:'A tool with a boundary',
  demoCue:'Pause on the agent conversation. Mark the request, proposed change and evidence of execution in three different colors.',
  exit:'Name an action the tool can perform, an action it can only suggest and one test of that boundary.',
  goal:'Describe an agent’s available actions, inspect a proposed change and test one interaction.',
  note:'agents', demo:3, reading:'Agents lecture. Follow one change from request to diff, local test and deployed result.',
  discussion:'Which action should a drawing assistant be able to propose but never carry out on its own?',
  look:'A simulated agent wants to stamp circles. The outline previews its plan. A tool protocol such as MCP describes available calls. The host decides which actions to allow. Here, all actions stay inside the sketch.',
  question:'Does being able to stamp on a local canvas imply permission to publish it?',
  options:['No, those are separate actions','Yes, it made the drawing'], answer:0,
  why:'Creating a mark and sharing a file have different effects. Give the tool only the action you intend to test.',
  control:['permission','Preview','Stamp locally','Decline'], target:'Stamp locally',
  task:'Allow the local stamp while keeping sharing unavailable. Click the drawing to move the center. Check that the pattern stays on the page.',
  hint:'Select Stamp locally. The model request and the tool response are simulated. No file leaves this page.',
  prompt:'Build one local stamp tool with an undo action. Show the proposed file changes before applying them. Stop after the local test.',
  studio:'For A2, write an input, expected output and forbidden side effect. Use a coding assistant in an isolated project to build a small tool. Inspect the change. Test a normal input, an edge and undo. Prepare the repository and deployed link after your own review.',
  critique:'Hand the tool to a peer without explaining it. Document one agent contribution, one intervention you made and a test that uncovered a problem.',
  due:'Launch A2 · Creating and using tools. Due W5, Sep 23.',
  sketch:`let cx=276, cy=216;
function mousePressed() {
  cx=constrain(mouseX,145,415);
  cy=constrain(mouseY,202,240); redraw();
}
function draw() {
  page('Stamp tool', 'local simulation');
  if (permission !== 'Decline') {
    for(let i=17; i>=0; i--) {
      const a = i*TWO_PI/18;
      const x = cx + 98*cos(a), y = cy + 98*sin(a);
      stroke(i%3 ? teal : red);
      if (permission === 'Preview') noFill();
      else fill(i%3 ? '#35858699' : '#d64f3999');
      circle(x,y,64);
    }
  } else label('No marks made',180,219,26);
  label(permission,32,396,17,red);
  label('Share unavailable',366,396,16);
}`
},
{
  topic:'Images, GANs, diffusion and training', title:'Read a noisy image',
  demoCue:'Use the Genereti preview to locate an image transformation. Sketch a training loop separately from the live image path.',
  exit:'Mark one feature the wide filter loses. What would tell you that a learned system invented a replacement?',
  goal:'Distinguish training from sampling and identify the information lost in a reconstruction.',
  note:'diffusion', demo:5, related:'diffusion', reading:'Olah, Mordvintsev and Schubert, Feature Visualization (2017). Compare a feature visualization with an image made to satisfy a brief.',
  discussion:'Which parts of this image are observations and which are guesses? Would you choose the same settings for a portrait and a texture?',
  look:'A fixed noise pattern covers a disc and thin lines. This is a neighborhood filter. It demonstrates a reconstruction problem. A diffusion model learns to denoise, while a GAN trains a generator against a discriminator.',
  question:'Which feature is most at risk when we average a wide neighborhood?',
  options:['A thin line','The center of a large solid disc'], answer:0,
  why:'A narrow line has many neighbors outside it. Their values overwhelm the line. Averaging cannot recover details it has erased.',
  control:['filterSize','Raw','Small','Wide'], target:'Wide',
  task:'Apply the broadest filter to the same noisy input. Find a line that vanishes and a large shape that survives.',
  hint:'Compare Raw, Small and Wide. The noise seed stays fixed.',
  prompt:'Keep the disc and three parallel lines in their original positions. Change only the texture. List any missing features.',
  studio:'Demonstrate A2. Sketch the separate stages of training and generation. In a permitted image workflow, keep one source and seed constant. Vary one condition. Use the existing Diffusion lesson to compare the toy filter with learned denoising. Save a contact sheet with settings and source credit.',
  critique:'Identify one detail you would redraw. Label the observed input, generated material and your intervention. Explain what evidence would be needed to claim the model had been retrained.',
  due:'A2 due · Creating and using tools. Show the tool and a repeatable test.',
  sketch:`const samples = [];
function prepare() {
  randomSeed(39);
  for (let y=0; y<72; y++) for (let x=0; x<122; x++) {
    const solid = dist(x,y,47,36)<29;
    const stripe = [81,91,101].includes(x) && y>9 && y<63;
    samples.push((solid || stripe ? 0.84 : 0.14)+random(-0.55,0.55));
  }
}
function draw() {
  page('Denoising study', 'fixed seed  /  filter only');
  const r = {Raw:0,Small:1,Wide:4}[filterSize];
  noStroke();
  for(let y=0;y<72;y++) for(let x=0;x<122;x++) {
    let sum=0, n=0;
    for(let j=max(0,y-r);j<=min(71,y+r);j++)
      for(let i=max(0,x-r);i<=min(121,x+r);i++) {
        sum += samples[j*122+i]; n++;
      }
    const t=constrain(sum/n,0,1);
    fill(233-210*t,219-146*t,186-105*t);
    rect(36+x*4,85+y*4,4,4);
  }
}`
}
];
