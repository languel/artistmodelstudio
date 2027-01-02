import { drawing } from './drawing.js';
import { systems } from './systems.js';
import { media } from './media.js';
import { studio } from './studio.js';

export const COURSE = 'dda256-fa26';
export const courseTitle = 'DDA256 · Creative Coding I · FA26';
const dates = [
  'Aug 24','Aug 26','Aug 31','Sep 2','Sep 9','Sep 14','Sep 16','Sep 21','Sep 23','Sep 28',
  'Sep 30','Oct 5','Oct 7','Oct 12','Oct 14','Oct 19','Oct 21','Oct 26','Oct 28','Nov 2',
  'Nov 4','Nov 9','Nov 11','Nov 16','Nov 18','Nov 23','Nov 30','Dec 2','Dec 7','Dec 9'
];
const projects = [
  ['Self Portrait','self-portrait'], ['Drawing Machine','drawing-machine'], ['If, Then…','if-then'],
  ['Color Story','color-story'], ['Q&A','qa'], ['Iterative Pattern','iterative-pattern'],
  ['Custom Creature','custom-creature'], ['Parametric Creature(s)','parametric-creatures'],
  ['Living Motion','living-motion'], ['Data Portrait','data-portrait'], ['Virtual World','virtual-world'],
  ['Final project','final']
];
const topics = ['Code as a medium','Repetition and randomness','Interaction and events','Color, pixels and media',
  'Typography, strings and arrays','Transformations','Functions and classes','Arrays of objects','Vectors and particles',
  'Data and the web','Sound and WebGL','Special topics','Final project studio','Production and debugging','Critique and portfolio'];
const pad = n => String(n).padStart(2,'0');
export const portfolio = slug => 'https://languel.github.io/portfolio-dda256/#project-detail/' + slug;
export const classes = [...drawing, ...systems, ...media, ...studio].map((study, i) => {
  const week = Math.floor(i / 2) + 1;
  const [name, slug] = projects[Math.min(11, week - 1)];
  return { ...study, id: COURSE + '-' + pad(i + 1), number: pad(i + 1), week,
    date: dates[i], topic: topics[week - 1], project: week <= 11 ? 'A' + week + ' · ' + name : name,
    example: portfolio(slug), demoLink: study.demo && portfolio('project-' + pad(study.demo)) };
});

// The calendar gives weekly themes. These pairings and the in-class prompts are teaching proposals.
export const weeks = [
  {
    goal:'Translate a likeness into an ordered list of marks, then explain how coordinates and overlap change it.',
    discussion:'Look at Chuck Close’s self-portraits from two distances. Which part of the face would you keep if the drawing could contain only five instructions?',
    reference:['Chuck Close · Self-Portraits', 'https://walkerart.org/calendar/2005/chuck-close-self-portraits-1967-2005/'],
    due:'Self Portrait due W3'
  },
  {
    goal:'Trace a finite loop, vary one parameter and reproduce a random result with a seed.',
    discussion:'Compare two realizations of an instruction in Software Structures. Who chose the rule and who made the decisions that the rule left open?',
    reference:['Casey Reas · Software Structures','https://whitney.org/exhibitions/software-structures'],
    due:'Drawing Machine listed W3 in the table and W4 in the calendar. Plan a W3 test and W4 review.'
  },
  {
    goal:'Map a gesture to an output range and test a conditional at its boundary.',
    discussion:'Draw slowly and quickly with Harmony. Where does the artist’s gesture end and the brush designer’s decision begin?',
    reference:['Mr.doob · Harmony','https://mrdoob.github.io/harmony/'],
    due:'Self Portrait due. If, Then… due W4. Its exercise here is a proposal.'
  },
  {
    goal:'Read an image by position and edit a channel in a sequence of frames.',
    discussion:'Compare the Seurat and Munch sources in Learn. Which marks could you swap without losing the subject? Credit the source separately from your procedure.',
    reference:['Image repaint grid',portfolio('project-09')],
    due:'If, Then… and proposed Drawing Machine review. Color Story due W5.'
  },
  {
    goal:'Index a string and link two arrays to write an interactive conversation.',
    discussion:'Use the concrete poem tool to draw a word you cannot read. What does the typeface still communicate? Whose words will you let the reader rearrange?',
    reference:['Concrete poem tool', portfolio('project-12')],
    due:'Color Story due. Q&A due W6.'
  },
  {
    goal:'Predict a local coordinate system and isolate nested rotations and scaling.',
    discussion:'Compare a Josef Albers composition with a textile by Anni Albers. Point out one unit that repeats and one decision a grid cannot make for you.',
    reference:['Josef and Anni Albers Foundation','https://www.albersfoundation.org/'],
    due:'Q&A due. Iterative Pattern due W7. Midterm review.'
  },
  {
    goal:'Separate drawing instructions from instance properties and call a method on two objects.',
    discussion:'Look at the minimal avatar. Which feature changes what the figure seems to feel? How would you name that feature as a parameter?',
    reference:['Interactive minimal avatar',portfolio('project-06')],
    due:'Iterative Pattern due. Custom Creature due W8.'
  },
  {
    goal:'Generate a collection from traits and retain individual state from frame to frame.',
    discussion:'Watch particle interactions. Follow one member through a crowd. What do you need to remember about it to recognize it again?',
    reference:['Particle interactions',portfolio('project-04')],
    due:'Custom Creature due. Parametric Creature(s) due W9.'
  },
  {
    goal:'Use vector addition for motion and remove expired objects from a population.',
    discussion:'Draw arrows over three consecutive positions in Simple particles. Which arrow would you change to suggest wind? Which would suggest age?',
    reference:['Simple particles',portfolio('project-03')],
    due:'Parametric Creature(s) due. Living Motion due W10.'
  },
  {
    goal:'Explain the source and scale of a dataset, then expose a choice through a keyboard-accessible control.',
    discussion:'Read the fictional commute chart as a portrait. What could a reader wrongly infer about the traveler? Decide which observations need consent or should be left out.',
    reference:['Data Portrait example',portfolio('data-portrait')],
    due:'Living Motion due. Data Portrait due W11.'
  },
  {
    goal:'Hear a filtered signal, read a frequency bin and use depth to guide a visitor.',
    discussion:'Explore the Virtual World example with sound off. Where would you place one sound to direct attention? Offer the same cue visually.',
    reference:['Virtual World example',portfolio('virtual-world')],
    due:'Data Portrait due. Virtual World due W12.'
  },
  {
    goal:'Propose a final combining at least two techniques and test the riskiest interaction.',
    discussion:'Compare a cutout with a tracked joint. What information about a body does each leave out? Give a visitor a way to participate without being recorded.',
    reference:['Cutout collage',portfolio('project-10')],
    due:'Virtual World due. Launch the freeform final project, due W15.'
  },
  {
    goal:'Complete one route through a prototype and revise it after observing a visitor.',
    discussion:'Try Reveal image without reading its description. Which gesture did you discover first? Separate what you saw from what you assumed.',
    reference:['Reveal image',portfolio('project-11')],
    due:'Final project studio. Bring a runnable interaction to peer testing.'
  },
  {
    goal:'Reproduce a failure, isolate its cause and verify a clean restart on another machine.',
    discussion:'Compare your first run with a second visitor’s run. Which settings, assets or remembered actions were invisible to the first tester?',
    reference:['Portfolio template','https://languel.github.io/portfolio-dda256/'],
    due:'Production rehearsal. Final project due W15.'
  },
  {
    goal:'Show a consequential revision, respond to critique and present a reel of the full semester.',
    discussion:'Watch the first portrait next to the final. Which decision would you now express as a rule? What still needs a human hand?',
    reference:['Portfolio example',portfolio('final')],
    due:'Final presentation, critique and portfolio review. Include all assignments and the final in the reel.'
  }
];
