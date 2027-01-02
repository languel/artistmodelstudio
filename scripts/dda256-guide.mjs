// Build a standalone teaching copy from the same data used in Learn.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { classes, COURSE, weeks } from '../examples/lessons/dda256/course.js';

const base = process.argv[2] || 'http://127.0.0.1:5256/';
const dir = resolve('exports', COURSE);
mkdirSync(dir,{recursive:true});
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const url = (id,mode='') => new URL('?learn='+id+(mode?'&mode='+mode:''),base).href;
const link = (label,href) => `<a href="${esc(href)}">${esc(label)}</a>`;
const image = path => 'data:image/jpeg;base64,'+readFileSync(path).toString('base64');
const pair = i => classes.slice(i*2,i*2+2);
const pad = n => ('0'+n).slice(-2);
function lesson(s) {
  const preview = process.env.AMS_LEARN_OUT && resolve(process.env.AMS_LEARN_OUT,s.number+'.jpg');
  const sample = s.number === '07' ?
    `<a download="dda256-seurat.jpg" href="${image('examples/lessons/sampling/media/seurat.jpg')}">Seurat image</a>` : '';
  const deep = { 'sampling-expl':'Pointillism & Expressionism', airstrings:'Strings in the Air', reiniger:'The silhouette film', threejs:'Three.js', webaudio:'Web Audio' };
  return `<article>
    <aside>${preview ? `<img alt="${esc(s.title)}" src="${image(preview)}">` : ''}
    <nav>${link('Guide me ↗',url(s.id,'guide'))} ${link('Show me',url(s.id))} ${link('Try',url(s.id,'try'))}</nav>
    <nav>${link('Portfolio example',s.example)} ${s.demoLink ? link('Class demo',s.demoLink) : ''} ${s.related ? link(deep[s.related],url('course-'+s.related,'guide')) : ''}</nav>
    <nav class="files"><a download="dda256-${s.number}.js" href="data:text/javascript;charset=utf-8,${encodeURIComponent(s.code)}">Starter .js</a> ${sample}</nav>
    </aside>
    <div><small>Class ${s.number} &nbsp; / &nbsp; ${s.date}</small>
    <h3>${esc(s.title)}</h3>
    <p>${esc(s.look)}</p>
    <p><b>Predict</b> ${esc(s.question)}</p>
    <details><summary>Teaching key</summary><p>${esc(s.options[s.answer])}. ${esc(s.why)}</p>
    <code>${esc(s.edit[0])} → ${esc(s.edit[1])}</code></details>
    <p><b>Edit</b> ${esc(s.task)}</p>
    <p><b>Studio</b> ${esc(s.studio)}</p>
    <p><b>Critique</b> ${esc(s.critique)}</p></div></article>`;
}
const pages = weeks.map((w,i) => {
  const studies = pair(i);
  return `<section id="w${i+1}">
    <header><small>DDA256 &nbsp; / &nbsp; FA26 &nbsp; / &nbsp; Week ${pad(i+1)}</small> ${link('Index ↑','#index')}</header>
    <h2>${esc(studies[0].topic)}</h2>
    <p class="goal">${esc(w.goal)}</p>
    <p><b>Discuss</b> ${esc(w.discussion)} &nbsp; ${link(...w.reference)}</p>
    ${studies.map(lesson).join('')}
    <footer>${esc(w.due)}</footer></section>`;
}).join('');
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DDA256 · FA26 · Teaching guide</title><style>
:root{--ink:#183643;--rust:#a13b20;--rule:#c2cbc6}
*{box-sizing:border-box}body{margin:0;background:#e7e9e4;color:var(--ink);font:16px/1.43 system-ui,sans-serif}
section{background:#fffdf7;max-width:960px;margin:2rem auto;padding:5%;scroll-margin:1em}
h1,h2,h3,.goal{font-family:Georgia,serif;font-weight:normal;line-height:1.08;margin:.28em 0}
h1{font-size:3.5em}h2{font-size:2.7em}h3{font-size:1.85em}.goal{font-size:1.35em;line-height:1.24}
p{margin:.55em 0}small,b,summary{color:var(--rust);font-weight:600}b{padding-right:.25em}small{text-transform:uppercase;letter-spacing:.08em}
a{color:#12625f;text-underline-offset:.17em}a:hover{color:var(--rust)}
header,nav{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.55em}
nav{justify-content:flex-start;font-size:.87em;margin-top:.65em}nav:first-of-type{font-weight:600}
article,footer{border-top:1px solid var(--rule);margin-top:1.4em;padding-top:1.15em}
article{display:grid;grid-template-columns:31% 1fr;gap:4%}img{width:100%;display:block}summary{cursor:pointer}
details{background:#f3f0e6;padding:.38em .58em;font-size:.94em}code{overflow-wrap:anywhere;font-size:.92em}
footer{font-weight:600}ol{padding:0;list-style:none}li{display:grid;grid-template-columns:2.6em 1.05fr 1.45fr;gap:.5em;border-top:1px solid var(--rule);padding:.32em 0}li span{font-variant-numeric:tabular-nums}
@media screen and (max-width:650px){body{font-size:15px}section{margin:0 auto 1em}article{display:block}aside{margin-bottom:1em}img{max-width:18em}h1{font-size:2.5em}h2{font-size:2em}li{grid-template-columns:2em 1fr}li a{grid-column:2}}
@page{size:letter;margin:.42in .52in}
@media print{body{font-size:10pt;line-height:1.27;background:white}section{margin:0;padding:0;break-before:page;background:white}section:first-child{break-before:auto}h1{font-size:3em}h2{font-size:2.3em}h3{font-size:1.6em}
article{grid-template-columns:25% 1fr;gap:3%;margin-top:1em;padding-top:.85em}p{margin:.39em 0}.files{display:none}nav{font-size:.85em}details{font-size:.9em}footer{margin-top:.8em;padding-top:.6em}}
</style><body><section id="index">
<header><small>Pratt &nbsp; / &nbsp; DDA256–01 &nbsp; / &nbsp; Fall 2026</small>${link('Open Learn ↗',url(COURSE))}</header>
<h1>Creative Coding I</h1><p class="goal">Sketches &nbsp; / &nbsp; 30 meetings &nbsp; / &nbsp; Monday and Wednesday, 9:00–11:20</p>
<ol>${weeks.map((_,i)=>`<li><b>${pad(i+1)}</b><span>${pair(i).map(s=>s.date).join(' · ')}</span>${link(pair(i)[0].topic,'#w'+(i+1))}</li>`).join('')}</ol>
<p><b>Class rhythm</b> Start with a 15-minute pinup, spend 20 minutes discussing the reference and 25 minutes tracing and editing the sketch. Take 10 minutes off, then allow 50 minutes for studio and 20 for critique. In the last week, reserve studio time for presentations and screening.</p>
<p><b>In Learn</b> Use Guide me for the prediction and code exercise. Switch between Sketch and Code for input. Assess checks one prescribed edit. Save open-ended work with Keep lesson scene. Restore discards the practice scene. The Report tab distinguishes independent and assisted checks.</p>
<p><b>Planning notes</b> Based on the FA26 section 01 syllabus, paired in order across the ${link('Pratt calendar','https://www.pratt.edu/academics/academic-calendar/')}. Dates are a proposed split. Sep 7 and Nov 25 are off. Oct 12 meets. The syllabus gives two deadlines for Drawing Machine and only a title for “If, Then…” Special topics and individual exercises are proposed.</p>
<p><b>Review</b> Use the syllabus criteria of aesthetics and originality (30%), planning, documentation and code design (30%) and functionality (40%). The tutorial checks only practice. For Class 07 use Georges Seurat, <i>A Sunday on La Grande Jatte</i> (1884–86), ${link('public domain image','https://commons.wikimedia.org/wiki/File:A_Sunday_on_La_Grande_Jatte,_Georges_Seurat,_1884.jpg')}.</p>
<p><b>Resources</b> ${link('Course sketches','https://editor.p5js.org/lborisso/collections/rJIWu8BGe')} · ${link('p5.js reference','https://p5js.org/reference/')} · ${link('The Nature of Code','https://natureofcode.com/')} · ${link('Portfolio','https://languel.github.io/portfolio-dda256/')}</p>
</section>${pages}</body></html>`;
const file = resolve(dir,'index.html');
writeFileSync(file,html);
const browser = await puppeteer.launch({executablePath:process.env.CHROME ||
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)});
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));
  await page.pdf({path:resolve(dir,'DDA256-FA26.pdf'),preferCSSPageSize:true,printBackground:true,outline:true});
} finally { await browser.close(); }
console.log(dir);
