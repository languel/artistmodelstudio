import { createDocument, normalizeElement } from '../process/document.js';
/**
 * Walkthroughs (after underscores): lessons and tours played by the guide. The cursor goes to
 * the real controls, actions run through the same MCP tools an agent uses (so they are logged,
 * recorded and undoable), and some steps wait for you to do something yourself.
 *
 * Step: { say, target?, click?, run?(ctx), until?(app) → bool (wait for the learner), hold? ms }
 */
import { Library } from './learn/library.js';
import { EXERCISES } from '../process/exercises.js';
import * as SENECIO from './studies/senecio.js';

const call = (name, args) => window.ams.callTool(name, args);

/** A line walking with a changing pace: slow start, a hurried middle, lingering loops at the end. */
function activeWalk() {
  const pts = [];
  let x = 140, y = 520, heading = -20, t = 0;
  for (let i = 0; i < 150; i++) {
    const u = i / 149;
    const pace = u < 0.25 ? 70 : u < 0.6 ? 12 : 40;                  // ms between points: slow, fast, slow
    heading += Math.sin(i / 7) * 9 + (u > 0.75 ? 11 : 0);            // sway, then loop
    const step = u > 0.75 ? 5 : 6;
    x += Math.cos((heading * Math.PI) / 180) * step;
    y += Math.sin((heading * Math.PI) / 180) * step;
    t += pace;
    pts.push([Math.round(x), Math.round(y), t, u < 0.25 ? 0.7 : 0.4]);
  }
  return pts;
}


/** Type code into an editor as the guide watches (instant at pace 0 or in a hidden tab). */
async function typeInto(editor, text, g, { append = false } = {}) {
  const base = append ? editor.value : '';
  if (!g.active || document.hidden) { editor.value = base + text; return; }
  const perFrame = Math.max(4, Math.round(16 / Math.max(0.25, g.pace)));
  for (let i = 0; i <= text.length; i += perFrame) {
    editor.value = base + text.slice(0, i);
    editor.view.dispatch({ selection: { anchor: editor.view.state.doc.length }, scrollIntoView: true });
    await new Promise(r => requestAnimationFrame(r));
  }
  editor.value = base + text;
  editor.view.dispatch({ selection: { anchor: editor.view.state.doc.length }, scrollIntoView: true });
}

/** Go to a board (a frame, or any board) by its title, with a camera move. */
function goTo(app, title) {
  const bs = [{ ...app.store.doc.artboard, id: 'main', kind: undefined }, ...app.store.doc.boards];
  const b = bs.find(x => x.title === title && x.kind === 'frame') || bs.find(x => x.title === title);
  if (b) app.goToBoard(b.id, { animate: app.guide.active });
}

/** A lesson (lessons.js) as the open scene: built the first time, opened after that. */
export async function openLesson(app, id, language = 'studio') {
  const { LESSONS, buildLesson } = await import('./lessons.js');
  const L = LESSONS.find(l => l.id === id) || LESSONS[0];
  const isExpl = id === 'sampling-expl' || language === 'expl';
  const title = `Lesson: ${L.title}${isExpl ? ' (p5.js expl)' : language === 'p5' ? ' (p5.js)' : ''}`;
  if (app.walkthroughs.run?.wt.lessonId === id) return;
  const have = app.scenes.all.find(s => s.title === title);
  if (have) {
    await app.scenes.switchTo(have.id);
    // Built by an earlier version of the lesson (without its newest board): keep it under another name and build the lesson as it is now.
    const { LESSON_NEWEST } = await import('./lessons.js');
    if (LESSON_NEWEST[id] && !app.store.doc.boards.some(b => { const [title, mark] = [].concat(LESSON_NEWEST[id]); return b.title === title && (!mark || String(b.code || '').includes(mark)); })) {
      app.scenes.rename(have.id, `${title} (older)`);
      await buildLesson(app, id, { language, expl: isExpl });
    }
  } else await buildLesson(app, id, { language, expl: isExpl });
}

export const WALKTHROUGHS = [
  {
    id: 'senecio-study', referenceId: 'klee-1922-senecio',
    title: 'Study: Senecio',
    summary: 'Study a painting, name its methods, write them as brushes and a score, reproduce it, then draw a new subject in its manner.',
    steps: [
      { say: 'A full cycle on one painting: look at Klee\'s Senecio (1922), name its methods, write them as code, reproduce it, then use the same methods on a subject it never shows.',
        run: async ({ save }) => { await save(); } },
      { say: 'The painting is in Assets, with the other Klee references. Found by searching for it.',
        layout: { open: ['assets'], find: 'senecio' }, target: 'panel:assets', click: false, hold: 1200 },
      { say: 'The reference: Senecio, oil on gauze. It goes under the sheet so every step can be checked against it.',
        layout: { find: '' },
        run: async ({ app }) => { await call('ams_assets', { asReference: true, open: 'klee:klee-1922-senecio', narrate: 'Opening Senecio as the reference.' }); if (app.reference) { app.reference.opacity = 0.55; app.reference.visible = true; app.canvas.invalidate(); } } },
      { say: 'First, looking with the studio\'s eyes: value masses and regions. Mostly middle and light values, all warm; few hard edges.',
        layout: { open: ['decide'], reference: { visible: true, opacity: 0.55 } },
        run: () => call('ams_analyze', { narrate: 'Analyzing the reference: values, regions, edges, directions.' }), hold: 800 },
      { say: 'Its palette, sampled from the painting and named after the nearest pigments.',
        run: () => call('ams_palette', { action: 'from_image', asset: 'klee:klee-1922-senecio', count: 8, name: 'Klee · Senecio (sampled)', narrate: 'Sampling the palette.' }) },
      ...SENECIO.OBSERVATIONS.map((say, i) => ({ say: `Method ${i + 1}. ${say}`, target: i === 0 ? 'panel:decide' : undefined, click: false })),
      { say: 'Methods become code. First a brush for rubbed paint over gauze: an even body, worn patches of light ground or warm underpaint, and the weave of the cloth.',
        run: async ({ app, g }) => { app.showRegions = false; app.docks.open('brushes'); await typeInto(app.brushesPanel.editor, SENECIO.SCUMBLE, g); app.brushesPanel.save(); }, target: 'panel:brushes', click: false },
      { say: 'Then a brush for the incised line: a dark cut with a light lip beside it, slightly unsteady.',
        run: async ({ app, g }) => { await typeInto(app.brushesPanel.editor, SENECIO.INCISED, g); app.brushesPanel.save(); } },
      ...SENECIO.REPRO.map((st, i) => ({
        say: st.say,
        target: 'panel:script', click: false,
        run: async ({ app, g }) => {
          app.docks.open('script');
          const ed = app.scriptPanel.editor;
          await typeInto(ed, st.code, g, { append: i > 0 });
          app.store.doc.title = 'Senecio: a study';
          app.scriptPanel.run();
          if (i === 0 && app.reference) { app.reference.visible = true; app.canvas.invalidate(); }
        }
      })),
      { say: 'Checked against the painting (the reference under the sheet): the construction, the values and the accents hold. What is missing is Klee\'s hand: his planes breathe and overlap, ours stay in their cells.',
        run: ({ app }) => { if (app.reference) { app.reference.visible = true; app.reference.opacity = 0.5; app.canvas.invalidate(); app.renderChrome(); } }, hold: 1500 },
      { say: 'The reproduction goes to Assets, with its brushes and its score.',
        run: async ({ app }) => { if (app.reference) { app.reference.visible = false; app.canvas.invalidate(); app.renderChrome(); } await call('ams_save', { title: 'Senecio: a study', narrate: 'Saving the study.' }); } },
      { say: SENECIO.NOVEL.say,
        target: 'panel:script', click: false,
        run: async ({ app, g }) => {
          await typeInto(app.scriptPanel.editor, SENECIO.NOVEL.code, g);
          app.store.doc.title = SENECIO.NOVEL.prompt;
          app.scriptPanel.run();
        } },
      { say: 'What transferred: the circle and grid, the rubbed warm planes, the incised lines, three small accents. The lamp room even kept a face. Saved to Assets beside the study.',
        run: async () => { await call('ams_save', { title: SENECIO.NOVEL.prompt, narrate: 'Saving the new drawing.' }); } },
      { say: 'Your turn: give the same task to a model in Generate or the Assistant, with Senecio as the reference, and compare its process with this one.', target: 'panel:generate', click: false }
    ]
  },
  {
    id: 'line-walk', referenceId: 'klee-1922-twittering-machine',
    title: 'Taking a line for a walk',
    summary: 'After Klee and William Ngan: the active line, whose line it is, and making your own line before you draw it.',
    steps: [
      { say: 'Klee: “An active line on a walk, moving freely, without goal.” This lesson takes that walk, then asks William Ngan\'s question: when a line is drawn by software, whose line is it?',
        run: async ({ app, save }) => {
          await save();
          await call('ams_run_score', { source: "artboard(1000, 700, '#f3efe6')\nstage('Walk', 'marks')", title: 'Taking a line for a walk', narrate: 'A new sheet. Restore brings back your original scene.' });
        } },
      { say: 'The walk. Watch the pace: slow at first, then hurried, then lingering in loops. Every point records when it was made, so the line keeps its time.',
        run: async ({ app, state }) => {
          const r = await call('ams_add', { role: 'line', points: activeWalk(), brush: 'ink', params: { width: 3, pressure: 0.6, taper: 0.3 }, why: 'an active line: walking for its own sake', narrate: 'The line walks.' });
          state.walk = r.id;
        } },
      { say: 'This is the Ink brush: pressure and a taper. It is a fair imitation of a pen, and it is also a decision someone made for you about what a line is.',
        run: ({ app, state }) => app.selectIds([state.walk]), target: 'panel:properties', click: false },
      ...[
        ['speed', 'Speed lines: short marks across the walk, as long as the hand was fast. The hurried middle opens up; the slow start stays tight.'],
        ['restate', 'Restated: drawn several times, the passes drifting apart where the hand was quick, the way a draughtsman restates rather than erases.'],
        ['inner', 'Inner lines: parallels that open and close with the speed. The line starts turning into a plane.'],
        ['dotted', 'A dotted walk: where the hand lingered the dots swell like pooling ink; fast passages leave specks.']
      ].map(([brush, say]) => ({ say, run: ({ state }) => call('ams_update', { id: state.walk, patch: { realize: { brush, params: {} } }, narrate: say }), hold: 1800 })),
      { say: 'The walk never changed, only the function that turns it into marks. Ngan: artists should create their own lines before they draw them. In code a line is a function of its walk.' },
      { say: 'Here is one: “teeth”, defined in the score with defineLine. It says one thing: it bites where the hand hurried. The same walk is drawn slowly above and in a hurry below.',
        run: async ({ app }) => {
          const ex = EXERCISES.find(e => e.id === 'whose-line');
          app.docks.open('script');
          app.scriptPanel?.setSource(ex.source);
          await call('ams_exercise', { id: 'whose-line', load: true, narrate: 'Running the score: first the line is defined, then it walks.' });
        } },
      { say: 'Your turn. Trace a master\'s line to feel it: Twittering Machine is under the sheet. Pick the Line tool and follow one of Klee\'s wires, slowly, then quickly.',
        run: async ({ app, state }) => {
          await call('ams_assets', { asReference: true, open: 'klee:klee-1922-twittering-machine', narrate: 'Klee\'s Twittering Machine as the reference.' });
          app.setTool('line');
          state.count = app.store.doc.elements.length;
        },
        target: 'tool:line', check: { kind: 'added', role: 'line', value: 1 },
        hint: 'Choose Line (1). Hold the pointer down and make a looping stroke.',
        actions: [{ kind: 'gesture', tool: 'line', points: activeWalk().map(([x,y]) => [x,y - 105]), ms: 1600 }], waitLabel: 'Draw a line, then it continues' },
      { say: 'That line is yours. In Properties, give it “teeth”, or one of Ngan\'s forms, and see what each says about your hand.',
        run: ({ app }) => { const last = app.store.doc.elements.at(-1); if (last) app.selectIds([last.id]); }, target: 'panel:properties', click: false },
      { say: 'Last: rewrite defineLine in the Score so the line says something else: it hesitates, it breathes. Keep it short. In code complexity is free; simplicity is elusive.', target: 'panel:script', click: false }
    ]
  },
  {
    id: 'tour',
    title: 'Tour of the workbench',
    summary: 'The canvas, the tools, stages, properties, the score, the process view, and the helpers.',
    steps: [
      { say: 'The artboard sits on an infinite canvas: doodle around it freely. Only the artboard is the picture.', target: 'view', click: false },
      { say: 'Tools follow Kandinsky and Klee: point, line, plane. Guides and gestures are construction; notes are writing. Every mark belongs to a stage.', target: 'tool:point', click: false },
      { say: 'Line, the point that moved. Its time and pressure are recorded as you draw.', target: 'tool:line', click: false },
      { say: 'Stages are the process in order: analysis, concept, construction, structure, value, marks, notes. New marks go to the active stage.', target: 'panel:stages', click: false },
      { say: 'Properties: the selection or the tool\'s defaults. The brush and its parameters, and the reason for the mark (why).', target: 'panel:properties', click: false },
      { say: 'The Score: the same process as code, in a small point / line / plane vocabulary. Exercises live here. Cmd+Enter runs.', target: 'panel:script', click: false },
      { say: 'Picture shows the result; Process shows construction and notes, and can replay the stages.', target: 'view:process', click: false },
      { say: 'Decide: a drawing as a sequence of typed decisions that a small local model can learn from you.', target: 'panel:decide', click: false },
      { say: 'Cmd+K opens the command palette; the Docs panel explains everything. Ask the Assistant “how did you do that?” to replay what it did.' }
    ]
  },
  {
    id: 'lesson-sampling', lessonId: 'sampling',
    title: 'Lesson: sampling Seurat and Munch',
    summary: 'Builds the lesson (Pointillism and Expressionism, by sampling) as a scene of slides and walks through it: how we see, Seurat\'s dot, Munch\'s stroke, a walking figure, a brush that samples.',
    steps: [
      { say: 'A picture is a function from a place to a color. Ask it, then decide what to draw there. This builds the lesson as a scene of 16:9 slides (a few seconds); your drawing stays in its own scene.',
        run: async ({ app, save }) => { await save(); await openLesson(app, 'sampling'); goTo(app, 'Pointillism and Expressionism, by sampling'); }, hold: 1500 },
      { say: 'The cover. Each slide is a frame: step through them with the arrow keys, or present them. Every drawing is a board with its own code (Code → Board); the notes beside it hold the idea, the pseudocode and the other language.',
        run: ({ app }) => goTo(app, '§ How we see') },
      { say: 'First, how we see: five diagrams drawn by code. On a page their code starts as a bar of tabs, since it is not the point of the section.',
        run: ({ app }) => goTo(app, '0.2 · The retina is pointillist'), hold: 1500 },
      { say: 'The retina samples too: separate receptors, each answering for one small spot. Seurat\'s dots are not far from that.',
        run: ({ app }) => goTo(app, '§ Seurat: the dot') },
      { say: 'Seurat: the dot. The painting is a source, and code asks it one question: what color is it here?',
        run: ({ app }) => goTo(app, '2 · Dots on a grid') },
      { say: 'A dot of the painting\'s color at the center of each cell of a grid. Open Code → Board: the sliders are ranges written in the code.',
        run: ({ app }) => { const b = app.store.doc.boards.find(x => x.title === '2 · Dots on a grid' && x.kind !== 'frame'); if (b) { app.canvas.selectBoard?.(b.id); app.openCode?.('board', b.id); } } },
      { say: 'Munch: the stroke. The same question, a different decision: a stroke that follows the form, and a color pushed toward feeling.',
        run: ({ app }) => goTo(app, '5 · Strokes along the forms') },
      { say: 'Muybridge: the picture moves. A board that follows a moving source runs again on every new frame. Press the play glyph above the board.',
        run: ({ app }) => goTo(app, '7 · A pointillist walk'), hold: 2000 },
      { say: 'Last: a custom brush that samples. It stamps Seurat\'s colors along a walking body found by a pose model. The same lesson exports to p5.js (/lesson sampling p5) and as HTML pages.',
        run: ({ app }) => goTo(app, '10 · A brush that samples: Seurat on the body') },
      { say: 'The bibliography has the pictures\' Commons pages and the papers behind the history of color. Your turn: change one number in an example, or write the sampler that decides differently.',
        run: ({ app }) => goTo(app, 'Bibliography') }
    ]
  },
  {
    id: 'lesson-threejs', lessonId: 'threejs',
    title: 'Lesson: Three.js for body and sound',
    summary: 'Builds the lecture and walks through it: a spinning cube, the anatomy of a scene, controls in code, a body as joints, a pin screen, the body in metres, a laser harp, a body drum, costumes, one line, paint marks and an installation, each a live three.js board, with the editor, snippets, controls, Perform and export along the way.',
    steps: [
      { say: 'A three.js scene is a few objects and a loop. Give it a body (joints in metres) and instruments, costumes, drawings and paint are rules that read those joints. This builds the lecture as a scene; every example is a live three.js board.',
        run: async ({ app, save }) => { await save(); await openLesson(app, 'threejs'); goTo(app, 'Three.js for body and sound'); }, hold: 1500 },
      { say: 'The route: ten programs in four steps. Here the body is a dancer made of numbers; in the course it is a camera and MediaPipe.',
        run: ({ app }) => goTo(app, '0.0 · The route') },
      { say: 'The whole program: a scene, a camera, a renderer, one mesh and a loop. Drag the board to orbit. Its code is the editor at the right, which is the board’s own code: change it and the cube changes. (The same editor is in Code → Board.) It helps: hover a three.js word for its docs, type a dot for what an object can do, Alt+Shift+F formats. The { } Snippets dropdown starts a board from a cube, orbit controls, particles or a sketch with controls.',
        run: ({ app }) => goTo(app, '0.1 · A spinning cube'), hold: 5500 },
      { say: 'The same cube taken apart: three materials that answer light differently, and a light you can see because it is an object too.',
        run: ({ app }) => goTo(app, '0.2 · Anatomy of a scene'), hold: 3000 },
      { say: 'Controls in code. A comment beside a value makes a control: 0..4 a slider, toggle a checkbox, a|b a menu (a shape name shows its picture), color a colour, palette a row of colours. They show in the editor, on its lines; drag one and the sketch changes while it runs, and the number in the code changes with it.',
        run: ({ app }) => goTo(app, '0.3 · Controls in code'), hold: 5500 },
      { say: 'A body as data: joints become spheres and bones become cylinders. These numbers are what a tracker returns.',
        run: ({ app }) => goTo(app, '1.1 · A body in the scene'), hold: 3000 },
      { say: 'A pin screen: pins rise where the person is, and by how far. One instanced mesh, thousands of pins. pinHeight and pinColor are controls: try them.',
        run: ({ app }) => goTo(app, '1.2 · Pinboard'), hold: 4000 },
      { say: 'The body in metres, beside a two-metre ruler. A known distance is what lets the room become an instrument.',
        run: ({ app }) => goTo(app, '1.3 · The body in metres'), hold: 2500 },
      { say: 'The laser harp, after Jarre: beams in the air, cut where the hand reaches in. Click the board once to let it sound. Its reach is a slider, its voice a menu of waveforms and its beams a colour.',
        run: ({ app }) => goTo(app, '2.1 · Laser harp'), hold: 4500 },
      { say: 'A body drum, after Laurie Anderson: pads on the body, struck by a hand or foot that arrives fast.',
        run: ({ app }) => goTo(app, '2.2 · Body drum'), hold: 3500 },
      { say: 'Costumes as geometry sized to the body, after Schlemmer: a sphere, a cone, a disc and tubes.',
        run: ({ app }) => goTo(app, '3.1 · Triadic costumes'), hold: 3000 },
      { say: 'One line, after Picasso: the strokes of a face joined into a single path that a pen walks without lifting.',
        run: ({ app }) => goTo(app, '3.2 · One line'), hold: 4000 },
      { say: 'Paint marks, after Ghostcatching: hands, head and feet leave strokes that stay in space. Orbit the board to walk around the dance.',
        run: ({ app }) => goTo(app, '3.3 · Paint marks'), hold: 4000 },
      { say: 'Out of the studio. This board is the work, and there are two ways to show it. Ctrl+Opt+P performs it: it fills the screen with nothing else, and the controls wait in the top right corner (H shows them, Shift+H hides them). And the board menu → Export → Page with controls is one HTML file with three.js inside, that runs offline on any machine with the same panel.',
        run: ({ app }) => goTo(app, '4.1 · An installation'), hold: 6000 },
      { say: 'The course itself, with real body tracking, depth and the full instruments, is the threejslessons site and repository (languel.github.io/threejslessons); it is linked here with the artists and papers.',
        run: ({ app }) => goTo(app, 'Bibliography') }
    ]
  },
  {
    id: 'lesson-diffusion', lessonId: 'diffusion',
    title: 'Lesson: diffusion models',
    summary: 'Builds the diffusion lecture and walks through it: six diagrams (noise forward, learned reverse, schedule, training, sampling, latent space, the score) and five p5.js simulations.',
    steps: [
      { say: 'Destroying a picture is easy and needs no learning: add noise. Undoing one small step of it is what a network learns. Do that from pure noise, many times, and a picture appears. This builds the lecture as a scene.',
        run: async ({ app, save }) => { await save(); await openLesson(app, 'diffusion'); goTo(app, 'Diffusion models: from noise to picture'); }, hold: 1500 },
      { say: 'Two directions. Forward adds a little Gaussian noise at each step, with no learning; reverse is the learned part.',
        run: ({ app }) => goTo(app, '0.1 · Two directions') },
      { say: 'The noise schedule: x_t = √ᾱ·x₀ + √(1−ᾱ)·ε, one jump from the picture to any step. The linear schedule has lost most of the picture by step 500; the cosine one loses it more evenly.',
        run: ({ app }) => goTo(app, '0.2 · The noise schedule') },
      { say: 'Training is a game of guessing the noise. The network sees only the noisy picture and the step, so to answer it must learn what pictures look like.',
        run: ({ app }) => goTo(app, '0.3 · Training: guess the noise') },
      { say: 'Sampling loops: predict the noise, guess the clean picture, step to a slightly less noisy one. DDIM adds no fresh noise and can skip steps.',
        run: ({ app }) => goTo(app, '0.4 · Sampling: from noise to picture') },
      { say: 'Stable Diffusion runs this in a small latent space, with a prompt and classifier-free guidance. And the score: the same thing as a field pointing toward the data.',
        run: ({ app }) => goTo(app, '0.5 · Latent space, a prompt, guidance'), hold: 1500 },
      { say: 'Now the simulations, in p5.js. First, noising a picture: move t and watch the coarse shapes outlast the fine detail. The sliders are in Code → Board.',
        run: ({ app }) => { goTo(app, '1.1 · Noising a picture'); const b = app.store.doc.boards.find(x => x.title === '1.1 · Noising a picture' && x.kind === 'p5'); if (b) app.openCode?.('board', b.id); } },
      { say: 'The forward process on 1200 points: a spiral becomes a round Gaussian cloud, whatever the data was.',
        run: ({ app }) => goTo(app, '1.2 · The forward process on points'), hold: 2500 },
      { say: 'The reverse process with an exact score (six blobs, so the ideal network is a formula). Blue arrows are the score field. Try η = 1 for DDPM, and fewer steps.',
        run: ({ app }) => goTo(app, '1.3 · The reverse process, with an exact score'), hold: 3500 },
      { say: 'Sampling a picture with a denoiser that knows three pictures. Watch the weights: at some noise level they snap to one, and the picture commits. Which one depends only on the seed.',
        run: ({ app }) => goTo(app, '1.4 · Sampling a picture'), hold: 3500 },
      { say: 'Guidance: w = 1 is the plain conditional model, larger w crowds the samples into one blob. More typical, less varied: the same trade real models make.',
        run: ({ app }) => goTo(app, '1.5 · Guidance'), hold: 3000 },
      { say: 'Two frames of bibliography: score matching, DDPM, DDIM, the SDE view, latent diffusion, guidance, transformers. Flow matching is the next lecture.',
        run: ({ app }) => goTo(app, 'Bibliography') }
    ]
  },
  {
    id: 'painterly-klee', referenceId: 'klee-1922-senecio',
    title: 'Painterly, fading strokes (Klee)',
    summary: 'A source repainted continuously with textured brushes: layers of strokes that follow the forms, draw themselves on and fade. Sliders, effects, p5.js.',
    steps: [
      { say: 'Classic AMS repainted pictures with a continuous stream of fading brush strokes. Here it is plain board code with our own brushes. A new scene, with Klee\'s Senecio as a source (it stays in Assets).',
        run: async ({ app, save }) => {
          await save();
          if (!app.sources.def('senecio')) await app.sources.add({ kind: 'asset', assetId: 'klee:klee-1922-senecio', name: 'senecio' });
          app.loadDocument(createDocument({ title: 'Painterly: Senecio' }));
          await app.sources.whenReady(['senecio']);
          app.store.updateBoard('main', { title: 'Senecio · painterly', width: 640, height: 640 });
        } },
      { say: 'Board menu → Draw from a source → Painterly, fading strokes. Four layers, big to small: each sees the source blurred as much as its brush is broad, and paints where the picture so far differs from it.',
        run: ({ app }) => { app.sourceDemo('main', 'paint', 'senecio'); app.goToBoard('main', { animate: true }); }, hold: 6000 },
      { say: 'The code is yours. Its sliders: density (how many strokes), detail, size, fade, draw-on. Fewer strokes and a longer fade are the cheap, live settings.',
        run: ({ app }) => app.openCode?.('board', 'main'), hold: 2000 },
      { say: 'The strokes are textured: painted once with the grain of the paper, then blitted, so a mark that fades or draws on costs a blit, not a repaint. Show the board\'s performance line (Properties → Board → gauge).',
        run: ({ app }) => app.setBoardFlag('main', 'perf', true), hold: 3000 },
      { say: 'Effects are a stack on the board\'s picture, opt-in. A gradient map turns the painting into a two-color print, live.',
        run: ({ app }) => app.setBoardFx('main', 'fx', [{ type: 'gradient', stops: ['#10143a', '#f0a050', '#fff2d0'] }]), hold: 5000 },
      { say: 'And off again. A board can also be masked by another source or by marks (select marks → Make mask). Then Convert to p5.js on the board\'s menu: the same brushes, in a sketch you can take away.',
        run: ({ app }) => { app.setBoardFx('main', 'fx', []); app.setBoardFlag('main', 'perf', false); } }
    ]
  },
  {
    id: 'decide', referenceId: 'klee-1922-senecio',
    title: 'Teaching a decision policy',
    summary: 'Analyze a reference, let a policy propose, override it, and keep your choices as training labels.',
    steps: [
      { say: 'Decide treats drawing as small typed decisions: what next, where, which technique, how dark, which direction, how dense.', target: 'panel:decide', click: false },
      { say: 'First the studio looks: the reference becomes value masses and regions, each with a place, a value, a hue, edges and a direction.',
        run: async () => { await call('ams_assets', { asReference: true, open: 'klee:klee-1922-senecio', narrate: 'Senecio as the reference.' }); await call('ams_analyze', {}); } },
      { say: 'The policy proposes one step with probabilities. Rules are the baseline; lev is a 350M model you can train on your own choices.',
        run: () => call('ams_decide_step', { backend: 'rules' }) },
      { say: 'Your turn: click any option to change it, then Apply step. What you change is what the model learns.', target: 'button:apply-step', click: false,
        do: session => session.app.decidePanel?.apply('policy'), until: app => !app.decidePanel?.proposal, waitLabel: 'Apply or skip the step' },
      { say: 'Labels collect below. Save them to Assets as a dataset, or export JSONL and train lev (training/decisions).' }
    ]
  }
];

export { fromTake as walkthroughFromTake } from './learn/program.js';

export class Walkthroughs extends Library {
  constructor(app) { super(app, WALKTHROUGHS); }
}
