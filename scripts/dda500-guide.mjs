// Build the printable and offline teaching copies from the actual Learn studies.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { zipSync, strToU8 } from 'fflate';
import puppeteer from 'puppeteer-core';
import { classes, COURSE, archive, notes } from '../examples/lessons/dda500/course.js';

const base = process.argv[2] || 'http://127.0.0.1:5256/';
const dir = resolve('exports', COURSE);
const frames = process.env.AMS_LEARN_OUT;
if (!frames) throw Error('Set AMS_LEARN_OUT to the frames produced by scripts/check-dda500.mjs');
mkdirSync(resolve(dir,'starters'),{recursive:true});
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const url = (id,mode='') => new URL('?learn='+id+(mode?'&mode='+mode:''),base).href;
const link = (label,href,cls='') => `<a class="${cls}" href="${esc(href)}">${esc(label)}</a>`;
const image = name => 'data:image/jpeg;base64,'+readFileSync(resolve(frames,name+'.jpg')).toString('base64');
const note = key => link(notes[key], archive+'notes/'+key+'.html');
const deep = { diffusion:'Diffusion', webaudio:'Web Audio', threejs:'Three.js' };
const p5 = JSON.parse(readFileSync('node_modules/p5/package.json','utf8'));
const starter = s => 'dda500-'+s.number+'.js';
const files = {};
const add = (name, content) => {
  files[name] = typeof content==='string' ? strToU8(content) : content;
  writeFileSync(resolve(dir,name),files[name]);
};
const processNote = `What did you expect to happen?

What actually changed? What stayed the same?

Source, permission and credit
Tool, model or simulated rule, version and date
Input, prompt, settings and steps to reproduce
Two trials and one failure (link or filename)

What did you keep, reject or make yourself? Why?

What did you verify? What still needs to be tested?

Peer feedback and next change
`;
function lesson(s) {
  add('starters/'+starter(s),s.code+'\n');
  const [control,...values] = s.control;
  const label = control.replace(/[A-Z]/g,c=>' '+c.toLowerCase()).replace(/^./,c=>c.toUpperCase());
  return `<section id="w${s.number}" data-week="${s.number}">
    <header><span>DDA500 · Week ${s.number} &nbsp; / &nbsp; ${s.date} &nbsp; / &nbsp; ${esc(s.topic)}</span>${link('Index ↑','#index')}</header>
    <h2>${esc(s.title)}</h2>
    <p class="lead">${esc(s.goal)}</p>
    <nav>${link('Guide me ↗',url(s.id,'guide'),'primary')} ${link('Show me',url(s.id))} ${link('Try it myself',url(s.id,'try'))}
    ${link(notes[s.note]+' notes',s.reference[1])} ${link(s.demoTitle+' demo',s.demoLink)}
    ${s.related ? link(deep[s.related]+' in Learn',url('course-'+s.related,'guide')) : ''}</nav>
    <p><b>Look</b> ${esc(s.look)}</p>
    <p><b>Predict</b> ${esc(s.question)}</p>
    <div class="tools answers">${s.options.map((o,i)=>`<button data-right="${i===s.answer}">${esc(o)}</button>`).join('')}<output aria-live="polite"></output></div>
    <div class="pair">
      <figure><img alt="${esc(s.title)} · ${esc(values[0])}" src="${image(s.number+'-before')}"><figcaption><b>A</b> ${esc(label)} · ${esc(values[0])}</figcaption></figure>
      <figure><img alt="${esc(s.title)} · ${esc(s.target)}" src="${image(s.number)}"><figcaption><b>B</b> ${esc(label)} · ${esc(s.target)}</figcaption></figure>
    </div>
    <p><b>Experiment</b> ${esc(s.task)}</p>
    <div class="tools"><button class="run" aria-controls="live-${s.number}" aria-expanded="false">Run here</button>
    <a download="${starter(s)}" href="data:text/javascript;charset=utf-8,${encodeURIComponent(s.code)}">Starter .js</a></div>
    <div class="live" id="live-${s.number}" hidden>
      <div class="tools"><label>${esc(label)} <select name="${control}">${values.map(v=>`<option>${esc(v)}</option>`).join('')}</select></label>
      <output aria-live="polite" data-target="${esc(s.target)}"></output></div>
    </div>
    <details class="key"><summary>Teaching key</summary><p>${esc(s.options[s.answer])}. ${esc(s.why)} <b>Try</b> ${esc(s.target)}.</p>
      <p><b>Demo</b> ${esc(s.demoCue)}</p></details>
    <div class="panel split">
      <div><h3>Discuss</h3><p>${esc(s.reading)}</p><p>${esc(s.discussion)}</p></div>
      <div><h3>Prompt to try</h3><blockquote>${esc(s.prompt)}</blockquote></div>
    </div>
    <p><b>Studio</b> ${esc(s.studio)}</p>
    <p><b>Critique</b> ${esc(s.critique)}</p>
    <details class="screen"><summary>Process log</summary>
      <p>Write over the prompts below. Download a copy before you leave. Entries stay in this tab until you close or reload it.</p>
      <textarea rows="12" aria-label="Process log for week ${s.number}">${esc(processNote)}\n${esc(s.exit)}\n</textarea>
      <button class="save">Download notes .md</button>
    </details>
    <footer><span>${esc(s.due)}</span>${s.week<15?link('Next →','#w'+classes[s.week].number):link('Checklist →','#final')}</footer>
  </section>`;
}
const intro = `<section id="index">
  <header><span>Pratt &nbsp; / &nbsp; DDA500–01/02 &nbsp; / &nbsp; Fall 2026</span>${link('Open Learn ↗',url(COURSE))}</header>
  <h1>Creative Practice with AI</h1>
  <p class="lead">15 studio meetings &nbsp; / &nbsp; Wednesdays, 12:30–3:20 &nbsp; / &nbsp; MH 5E-5</p>
  <ol>${classes.map(s=>`<li><strong>${s.number}</strong><span>${s.date}</span>${link(s.title,'#w'+s.number)}<span>${esc(s.topic)}</span></li>`).join('')}</ol>
  <p><b>Deadlines</b> A1 Sep 9 · A2 Sep 23 · A3 Oct 14 · Proposal Oct 21 · A4 Oct 28 · A5 Nov 11 · Final Dec 9. ${link('Final checklist →','#final')}</p>
  <p><b>Class rhythm</b> Try 15 minutes of pinup, 20 for a reference, 25 for prediction and experiment, a 10-minute break, 75 in studio and 25 for critique. Use the last meeting for presentations and fresh installations.</p>
  <p><b>In Learn</b> Choose Guide me, make a prediction and change one setting. Assess checks the setting. Use Try it myself for an independent pass or Show me to see the steps. Keep lesson scene saves your work. Restore returns to the original scene.</p>
  <p><b>Offline</b> Open index.html and use Run here. No accounts or installation required. The studies use local sketches, small algorithms and simulations. The prompts are starting points for studio work. No prompt is sent from this guide.</p>
  <p><b>Planning notes</b> The FA26 syllabus sets the weekly topics and deadlines. Dates follow the ${link('Pratt calendar','https://www.pratt.edu/academics/academic-calendar/')}, skipping Nov 25. The exercises and pacing are proposed. The seven existing lecture demos are linked by subject.</p>
</section>`;
const final = `<section id="final">
  <header><span>DDA500 · Fall 2026 &nbsp; / &nbsp; Final review</span>${link('Index ↑','#index')}</header>
  <h2>From proposal to exhibition</h2>
  <p class="lead">Show one complete work. Let a visitor encounter it before you explain how you made it.</p>
  <h3 class="panel">What should the visitor experience?</h3>
  <p>Return to your ${link('proposal','#w09')}. Write one sentence describing the intended experience. Identify where AI makes a significant contribution. Show a decision you changed after testing and one suggestion you rejected. Compare the work with your original claim.</p>
  <h3 class="panel">Pack and test the final</h3>
  <p><b>Presentation video</b> Aim for 3–4 minutes. Show the experience and its interactions, with voice-over or subtitles as needed. Export 1920 × 1080 landscape at 30 fps, up to 20 Mb/s, with stereo AAC at 320 kb/s and 48 kHz.</p>
  <p><b>Written PDF</b> Use 1–3 pages for the title, author, contact, short abstract, extended artist statement and installation or exhibition instructions.</p>
  <p><b>Exhibition ZIP</b> Include the work or source, assets and launch instructions. Extract a fresh copy on another setup. Let a peer launch it unaided. Document dependencies, any failure and the fix. Distinguish live behavior from a recording.</p>
  <p><b>Stills</b> Include at least one. The brief recommends three to five at 5,000 pixels on the long side and 72 dpi.</p>
  <p><b>Portfolio</b> Include a live link or QR code where relevant, credit third-party material and submit your portfolio URL. Follow the course instructions for your personal upload link.</p>
  <h3 class="panel">What did you learn from the process?</h3>
  <p>Choose two attempts that changed the work. Record source and permission, tool and version, prompt or other input, settings, outcome, error and repair. Credit AI assistance explicitly. Mark what you observed, what you simulated and what still needs to be verified.</p>
  <p><b>Critique</b> What could a visitor discover without help? Where does the work depend on a platform? Which creative choice can you trace to the artist?</p>
  <h3 class="panel">Evaluation</h3>
  <p><b>Project criteria</b> Aesthetics, originality and concept 30% · Research, planning and documentation 30% · Functional technical realization 40%.</p>
  <p><b>Course grade</b> Assignments 40% · Final project 50% · Participation 10%. Tutorial checks are practice only.</p>
  <footer>${note('final-project')} ${note('studio')} ${link('DDA500 archive',archive)}</footer>
  <p><small>Local studies use ${link('p5.js '+p5.version,'https://github.com/processing/p5.js/tree/v'+p5.version)}. The archive includes the library license.</small></p>
</section>`;
const text = path => readFileSync(path,'utf8');
const styles = text('scripts/dda500/guide.css');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DDA500 · FA26 · Creative Practice with AI</title>
<style>${styles}</style></head><body>
${intro}${classes.map(lesson).join('')}${final}
<script type="text/plain" id="p5">${readFileSync('node_modules/p5/lib/p5.min.js').toString('base64')}</script>
<script>${text('scripts/dda500/guide.js')}</script></body></html>`;

// Separate sheets with only the initial state. Keep solutions in the instructor copy.
function worksheet(s) {
  const lines = n => '<div class="writing">'+ '<div></div>'.repeat(n) +'</div>';
  return `<section class="worksheet">
    <header><span>DDA500 · FA26 &nbsp; / &nbsp; Week ${s.number} &nbsp; / &nbsp; ${s.date}</span><span>Name _________________________________</span></header>
    <h2>${esc(s.title)}</h2>
    <p class="lead">${esc(s.goal)}</p>
    <nav>${link('Guide me',url(s.id,'guide'))} ${link('Try it myself',url(s.id,'try'))}
      ${link(s.reference[0]+' notes',s.reference[1])} ${link(s.demoTitle+' demo',s.demoLink)}</nav>
    <div class="baseline">
      <figure><img src="${image(s.number+'-before')}" alt="${esc(s.title)}"><figcaption>Starting setting · ${esc(s.control[1])}</figcaption></figure>
      <div><p><b>Look</b> ${esc(s.look)}</p>
      <p><b>Predict</b> ${esc(s.question)}</p>
      ${s.options.map(o=>'<p>○ &nbsp;'+esc(o)+'</p>').join('')}</div>
    </div>
    <p><b>Experiment</b> ${esc(s.task)}</p>
    <div class="split">
      <div><h3>Before</h3>Sketch or describe the first result.${lines(3)}</div>
      <div><h3>After</h3>Identify the setting and one visible change.${lines(3)}</div>
    </div>
    <p><b>Studio</b> ${esc(s.studio)}</p>
    <p><b>Process</b> Credit your sources. Identify your tools, any AI contribution and one choice you made.</p>
    ${lines(2)}
    <p><b>Exit question</b> ${esc(s.exit)}</p>
    ${lines(3)}
    <footer>${esc(s.due)}</footer>
  </section>`;
}
const student = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DDA500 · FA26 · Studio workbook</title>
<style>${styles}
.worksheet {font-size:10.25pt;line-height:1.28}
.baseline{display:grid;grid-template-columns:35% 1fr;gap:1.6em;margin:1em 0}
.baseline p:first-child{margin-top:0}
.writing{margin-bottom:1.15em}
.writing div{height:1.95em;border-bottom:1px solid var(--line)}
</style></head><body>${classes.map(worksheet).join('')}</body></html>`;
add('index.html',html);
add('process-log.md','# DDA500 · Date / Week / Project\n\n'+processNote);
add('p5-license.txt',text('node_modules/p5/license.txt'));
add('README.txt',`DDA500 · Creative Practice with AI · Fall 2026
Open index.html in a current desktop browser. Choose a week and Run here.
The 15 studies run offline. Week 8 needs WebGL. Click the picture in Week 6
to trigger a short, quiet noise. Download process notes before leaving.
DDA500-FA26.pdf includes the teaching key and one sheet per meeting.
DDA500-FA26-workbook.pdf gives students one sheet per class without answers.
The starters folder contains editable p5.js sketches. Try the values listed
in the comment beside the first constant. The process log is a blank template.

Guide me, Show me and Try it myself open Artist Model Studio at ${base}
and require a running copy there. Lecture demos and notes open online.
The FA26 syllabus sets the class order. Exercises and pacing are proposals.
No student information, account keys or private board links are included.

The embedded p5.js ${p5.version} library is unmodified. See p5-license.txt.
Library source https://github.com/processing/p5.js/tree/v${p5.version}
`);
const browser = await puppeteer.launch({executablePath:process.env.CHROME ||
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)});
const pdf='DDA500-FA26.pdf';
const workbook='DDA500-FA26-workbook.pdf';
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(resolve(dir,'index.html')).href);
  await page.evaluate(()=>document.querySelectorAll('details.key').forEach(d=>d.open=true));
  const print = async name => {
    const bytes=await page.pdf({preferCSSPageSize:true,printBackground:true,outline:true});
    add(name,bytes);
  };
  await print(pdf);
  await page.setContent(student,{waitUntil:'load'});
  await print(workbook);
} finally { await browser.close(); }
writeFileSync(resolve(dir,'DDA500-FA26.zip'),zipSync(files));
console.log(dir);

