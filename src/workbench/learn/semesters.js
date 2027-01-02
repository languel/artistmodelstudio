import { classes, COURSE, courseTitle, weeks } from '../../../examples/lessons/dda500/course.js';
import { DDA256, semester256 } from './dda256.js';
import { semester647 } from './dda647.js';
import { stage, tutorial } from './study.js';

const semester500 = { id:COURSE, title:courseTitle, short:'DDA500 · FA26', weeks };

// The same live control is exposed in the guide and in the editable p5 code.
const DDA500 = classes.map(study => {
  const [name] = study.control;
  const setting = {name,value:study.target};
  return tutorial(study,semester500,{
    say:study.task, hint:study.hint, required:true,
    run:({app,state}) => stage(app,state),
    actions:[{kind:'set',on:'main',...setting}], check:{kind:'control',board:'main',...setting}
  });
});

export const semesters = [
  {...semester256, lessons:DDA256},
  {...semester500, lessons:DDA500},
  semester647
];
export const semesterLessons = semesters.flatMap(s=>s.lessons);
