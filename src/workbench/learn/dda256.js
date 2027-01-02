import { tutorial, stage, flushEditor } from './study.js';
import { javascriptLanguage } from '@codemirror/lang-javascript';
import { classes, courseTitle, weeks, COURSE } from '../../../examples/lessons/dda256/course.js';

// Compare syntax tokens, ignoring formatting and comments. Never run student code in the host.
function tokens(source) {
  const result = [];
  let valid = true;
  javascriptLanguage.parser.parse(source).iterate({ enter(node) {
    if (node.type.isError) valid = false;
    if (!node.node.firstChild && !/Comment$/.test(node.name) && node.name !== ';')
      result.push(source.slice(node.from, node.to));
  } });
  return valid ? result : [];
}
export function matchesEdit(study, code) {
  const [before, after] = study.edit;
  const expected = tokens(study.code.replace(before, after));
  const actual = tokens(code);
  return expected.length > 0 && actual.length === expected.length && actual.every((v, i) => v === expected[i]);
}

async function addPainting(app, signal) {
  const title = 'dda256-seurat';
  if ((await app.assetStore.all()).some(a => a.title === title)) return;
  const response = await fetch(new URL('../../../examples/lessons/sampling/media/seurat.jpg', import.meta.url), {signal});
  if (!response.ok) throw Error('Could not open the Seurat painting.');
  await app.assetStore.add(await response.blob(), { title, kind:'import', folder:'Lessons/DDA256',
    tags:['source','public-domain'], meta:{license:'Public domain', source:'Georges Seurat, A Sunday on La Grande Jatte, 1884–86'} });
  delete app.frames.files['dda256-seurat.jpg'];
}

export const semester256 = { id:COURSE, title:courseTitle, short:'DDA256 · FA26', weeks, paired:true };

function codeExercise(study) {
  const { task, edit:[before,after], code } = study;
  const line = code.slice(0,code.indexOf(before)).split('\n').length;
  return { say:'Line ' + line + '. ' + task, required:true,
        hint:'Replace “' + before + '” with “' + after + '”. Keep the rest of the sketch unchanged.',
        run:({app,state}) => {
          stage(app,state,state.editor);
          const editor = app.frames.frames.get(state.editor)?.editor;
          const start = editor?.value.indexOf(before);
          if (start >= 0) editor.view.dispatch({selection:{anchor:start,head:start+before.length},scrollIntoView:true});
        },
        until:(app,state) => {
          flushEditor(app,state);
          return matchesEdit(study, app.store.doc.artboard.code || '');
        },
        waitLabel:'Check line ' + line + ' against the hint. Change only the requested expression.',
        outcome:(_,pass) => pass ? 'Compare the result with the starting sketch.' : undefined,
        do(L) {
          L.app.store.updateBoard('main',{code:code.replace(before,after)});
          L.run.message = before + ' → ' + after;
          L.showCard();
        } };
}

export const DDA256 = classes.map(study => tutorial(study,semester256,codeExercise(study),
  study.code.includes('dda256-seurat.jpg') ? addPainting : null));
