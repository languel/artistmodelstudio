import { describe, it, expect } from 'vitest';
import { classes, COURSE, notes, archive } from '../examples/lessons/dda500/course.js';
import { semesters, semesterLessons } from '../src/workbench/learn/semesters.js';
import { actionProblem, assess } from '../src/workbench/learn/program.js';
import { findControls, liveValues, rewriteControl } from '../src/process/controls.js';
import { LESSONS } from '../src/workbench/lessons.js';

const semester = semesters.find(s=>s.id===COURSE);

describe('DDA500 FA26',()=>{
  it('keeps both courses distinct and the 15 Wednesday meetings in order',()=>{
    expect(new Set(semesterLessons.map(s=>s.id)).size).toEqual(semesterLessons.length);
    expect(semesters.find(s=>s.id==='dda256-fa26').lessons).toHaveLength(30);
    expect(semester.lessons).toHaveLength(15);
    const dates = [];
    for (let t=Date.UTC(2026,7,26);t<=Date.UTC(2026,11,9);t+=7*86400000) {
      if (t===Date.UTC(2026,10,25)) continue;
      dates.push(new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}));
    }
    expect(classes.map(s=>s.date)).toEqual(dates);
    expect(classes.map(s=>s.week)).toEqual(dates.map((_,i)=>i+1));
    expect(classes.filter(s=>/^A\d due/.test(s.due)).map(s=>[s.week,s.due.slice(0,2)]))
      .toEqual([[3,'A1'],[5,'A2'],[8,'A3'],[10,'A4'],[12,'A5'],[15,'A6']]);
    expect(classes[8].due).toContain('Final proposal due');
  });
  it('references all seven existing demos and only public course materials',()=>{
    expect(new Set(classes.map(s=>s.demo))).toEqual(new Set([1,2,3,4,5,6,7]));
    for (const s of classes) {
      expect(s.reference).toEqual([notes[s.note],archive+'notes/'+s.note+'.html']);
      expect(notes[s.note]).toBeTruthy();
      expect(s.demoLink).toEqual(archive+'portfolio/lecture'+s.demo+'.html');
      expect(s.demoTitle).toBeTruthy();
      expect(s.demoCue).toBeTruthy();
      expect(s.exit).toBeTruthy();
      if (s.related) expect(LESSONS.some(l=>l.id===s.related)).toBe(true);
      expect(JSON.stringify(s)).not.toMatch(/miro\.com|file:\/\/|\/Users\//i);
    }
  });
  it.each(semester.lessons)('$title has a prediction, a checked experiment and a studio handoff',({study,steps,id,semester})=>{
    const { code,options,answer,control:[name,...values],target } = study;
    expect(id).toBe(COURSE+'-'+study.number);
    expect(semester).toBe(COURSE);
    expect(steps).toHaveLength(5);
    expect(steps[1].until(null,{choice:options[answer]})).toBe(true);
    expect(steps[1].until(null,{choice:options[1-answer]})).toBe(false);
    expect(steps[1].outcome({choice:options[answer]})).toContain(study.why);
    expect(steps[3].say).toBe(study.studio);
    expect(steps[4].say).toContain(study.critique);
    expect(steps[4].say).toContain(study.due);
    const exercise = steps[2];
    expect(exercise.required).toBe(true);
    expect(exercise.actions).toEqual([{kind:'set',on:'main',name,value:target}]);
    expect(actionProblem(exercise.actions[0])).toBeUndefined();
    expect(findControls(code)).toMatchObject([{kind:'select',live:true,name,options:values,value:values[0]}]);
    expect(values.slice(1)).toContain(target);
    for (const value of values) {
      const edited = rewriteControl(code,name,value);
      expect(liveValues(edited)).toEqual({[name]:value});
      const doc={boards:[],artboard:{code:edited},elements:[]};
      const app={store:{doc},frames:{getCtl:(id,k)=>id==='main' && liveValues(edited)[k]}};
      expect(assess(app,exercise.check,{doc}).pass).toBe(value===target);
    }
  });
});

