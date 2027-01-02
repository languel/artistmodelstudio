import { foundations } from './foundations.js';
import { studio } from './studio.js';
import { final } from './final.js';

export const COURSE = 'dda500-fa26';
export const courseTitle = 'DDA500 · Creative Practice with AI · FA26';
export const archive = 'https://languel.github.io/dda500-fall-26-portfolio/';
export const notes = {
  intro:'Intro & Scope', 'problem-solving':'Problem Solving', agents:'Agents', art:'But Is It Art?',
  diffusion:'Diffusion', video:'Video', worlds:'Worlds', studio:'Studio Guide',
  happenings:'Happenings & References', 'final-project':'Final Project & Portfolio'
};
const demos = ['intro','problem-solving','agents','art','diffusion','video','worlds'];
const dates = ['Aug 26','Sep 2','Sep 9','Sep 16','Sep 23','Sep 30','Oct 7','Oct 14',
  'Oct 21','Oct 28','Nov 4','Nov 11','Nov 18','Dec 2','Dec 9'];
const projects = ['Orientation','A1 · Problem solving','A1 · Problem solving',
  'A2 · Creating and using tools','A2 · Creating and using tools',
  'A3 · From prototype to outcome','A3 · From prototype to outcome','A3 · From prototype to outcome',
  'Proposal + A4 · But is it (good or legal) art?', 'A4 · But is it (good or legal) art?',
  'A5 · Research the frontier','A5 · Research the frontier',
  'A6 · Final project','A6 · Final project','A6 · Final project'];

function starter(s) {
  const [name,...choices] = s.control;
  return `// ${s.title} · p5.js 2.x
// Change the quoted value to try another setting.
const ${name} = '${choices[0]}' /* ${choices.join(' | ')} */;

function setup() {
  createCanvas(560, 420${s.webgl?', WEBGL':''});
  pixelDensity(1);
  frameRate(24);${s.sketch.includes('function prepare()')?'\n  prepare();':''}${s.webgl||s.control[0]==='releaseTime'?'':'\n  noLoop();'}
}

${s.sketch}
${s.webgl?'':`
const paper = '#f6efd9', ink = '#182e44';
const teal = '#176767', red = '#b53e23';
function label(value,x,y,size=16,tone=ink) {
  noStroke(); fill(tone); textSize(size);
  text(value,x,y);
}
function page(title,detail) {
  background(paper);
  textAlign(LEFT);
  label(title,32,47,23);
  textAlign(RIGHT);
  label(detail,528,46,15,teal);
  textAlign(LEFT);
  stroke('#c8c4ad'); strokeWeight(1);
  line(32,64,528,64);
}`}`;
}

export const classes = [...foundations,...studio,...final].map((s,i)=>{
  const number=String(i+1).padStart(2,'0');
  return {...s, number, week:i+1, date:dates[i], project:projects[i], id:COURSE+'-'+number,
    reference:[notes[s.note],archive+'notes/'+s.note+'.html'],
    demoTitle:notes[demos[s.demo-1]], demoLink:archive+'portfolio/lecture'+s.demo+'.html',
    code:starter(s)};
});
export const weeks = classes;
