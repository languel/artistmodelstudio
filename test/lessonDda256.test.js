import { describe, it, expect } from 'vitest';
import { classes, weeks } from '../examples/lessons/dda256/course.js';
import { DDA256, matchesEdit } from '../src/workbench/learn/dda256.js';
import { LESSONS } from '../src/workbench/lessons.js';

describe('DDA256 FA26', () => {
  it('pairs the 15 syllabus units with all teaching dates, including critique week', () => {
    const dates = [];
    for (let t = Date.UTC(2026,7,24); t <= Date.UTC(2026,11,9); t += 86400000) {
      const date = new Date(t);
      const label = date.toLocaleDateString('en-US',{month:'short', day:'numeric', timeZone:'UTC'});
      if ([1,3].includes(date.getUTCDay()) && !['Sep 7','Nov 25'].includes(label)) dates.push(label);
    }
    expect(classes.map(s=>s.date)).toEqual(dates);
    expect(weeks).toHaveLength(15);
    expect(new Set(DDA256.map(s=>s.id)).size).toBe(30);
    expect(new Set(classes.map(s=>s.example)).size).toBe(12);
    for (const [i,week] of weeks.entries()) {
      expect(classes.filter(s=>s.week===i+1)).toHaveLength(2);
      expect(week.reference[1]).toMatch(/^https:/);
    }
  });
  it.each(DDA256)('$title has a unique, checked edit and a prediction', ({study,steps}) => {
    const {code, edit:[from,to], related, options, answer} = study;
    if (related) expect(LESSONS.some(l=>l.id===related)).toBe(true);
    expect(steps).toHaveLength(5);
    expect(steps[1].until(null,{choice:options[answer]})).toBe(true);
    expect(steps[1].until(null,{choice:options[1-answer]})).toBe(false);
    expect(code.split(from)).toHaveLength(2);
    const solution = code.replace(from,to);
    expect(matchesEdit(study,code)).toBe(false);
    expect(matchesEdit(study,code+'\n// '+to)).toBe(false);
    expect(matchesEdit(study,solution)).toBe(true);
    expect(matchesEdit(study,'/* test */\n'+solution.replaceAll(', ',','))).toBe(true);
    expect(matchesEdit(study,solution+'\n{')).toBe(false);
  });
});
