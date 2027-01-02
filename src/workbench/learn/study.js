// Fit the whole pair when there is room. On a small screen the brief, code
// and sketch have separate locations so each can be read at full size.
export function stage(app, state, id = 'main') {
  const cv = app.canvas;
  flushEditor(app,state);
  app.goToBoard(id, {fit:false});
  cancelAnimationFrame(cv.camAnim);
  const solo = cv.w < 860 || state.separateBrief || (id !== 'main' && state.notes);
  const board = solo && app.store.doc.boards.find(b => b.id === id);
  const width = solo ? 560 : 1144;
  const left = board?.x || 0;
  const top = board?.y || 0;
  const reserve = state.notes ? 365 : 295;
  const z = Math.max(0.2, Math.min((cv.w - 52) / width, (cv.h - reserve) / 420, 1.45));
  cv.cam = { z, x:(cv.w - width*z)/2 - left*z, y:Math.max(55,(cv.h - reserve + 130 - 420*z)/2) - top*z };
  cv.invalidate();
}

// A fast Assess click can arrive before the editor's debounced write.
export function flushEditor(app, state) {
  const frame = app.frames.frames.get(state.editor);
  if (frame?.dirty) {
    clearTimeout(frame.timer);
    app.frames.pushCode(frame);
  }
}

export function tutorial(study, semester, exercise, prepare) {
  const { id, number, title, look, question, options, answer, why, studio, critique, code } = study;
  const correct = options[answer];
  return {
    id, title:number + ' · ' + title, series:semester.title, semester:semester.id,
    group:semester.paired ? 'Week ' + study.week + ' · ' + study.topic : undefined,
    study, focusStudy:stage, flushEditor,
    summary:study.date + ' · Week ' + study.week + ' · ' + study.topic + '\n' + study.project,
    paper:{width:560, height:420, title, ground:'#f4e4c9'},
    steps:[
      { say:look, advance:'continue', async run({app,state,r}) {
        if (prepare) await prepare(app,r.controller.signal);
        r.controller.signal.throwIfAborted();
        const st = app.store;
        st.updateBoard('main',{kind:'p5',title,code,hideLabel:true,text:studio + '\n\n' + critique});
        app.setBoardLive('main',true);
        if (study.prompt) {
          state.separateBrief = app.canvas.w < 860;
          const position = state.separateBrief ? {x:0,y:-1200} : {x:584,y:0};
          const note = st.addBoard({title:title + ' · brief',width:560,height:420,...position,ground:'#161616'});
          const brief = ['## '+title, study.goal, '**Prompt to try** · '+study.prompt, '**Discuss** · '+study.discussion];
          st.updateBoard(note.id,{kind:'markdown',code:brief.join('\n\n'),hideLabel:true});
          state.notes = note.id;
        }
        const editor = st.addBoard({title:title + ' · code',width:560,height:420,x:state.notes ? 0 : 584,y:state.notes ? 1200 : 0,ground:'#161616'});
        st.updateBoard(editor.id,{kind:'code',of:'main',codeFontSize:16,codeLineNumbers:true,hideLabel:true});
        state.editor = editor.id;
        stage(app,state);
      } },
      { say:question, choices:options, required:true, hint:look,
        choose(L,choice) { L.run.state.choice = choice; },
        until:(_,state) => state.choice === correct,
        outcome:state => state.choice === correct ? correct + '. ' + why : state.choice ? 'Retry and trace the rule. ' + why : 'Choose an answer.',
        do(L) {
          L.run.state.choice = correct;
          L.run.message = correct + '. ' + why;
          L.showCard();
        } },
      exercise,
      { say:studio, advance:'continue', run:({app,state}) => stage(app,state) },
      { say:study.due ? critique + '\n\n' + study.due : critique, advance:'continue' }
    ]
  };
}
