import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { semester647 } from '../../workbench/learn/dda647.js';
import { circuit } from '../../../scripts/dda647/circuits.mjs';
import { display } from '../../../scripts/dda647/displays.mjs';
import { sketches } from '../../../scripts/dda647/sketches.mjs';
import { splitProject } from '../project.js';
import { receiveNames } from '../sketch.js';
import { resolveCircuit } from '../sim/circuit.js';
import { F_CPU, UnoRuntime } from '../sim/runtime.js';
import { listActuators } from '../sim/physics/actuators.js';
import { createPhysicsCore, loadRapier } from '../sim/physics/core.js';
import { gearGeometry, selectionBounds } from '../sim/physics/model.js';

function read(week) {
  const path = semester647.lessons[week-1].study.circuit;
  return JSON.parse(readFileSync(new URL('../../../public/physical/'+path,import.meta.url)));
}

function boot(week) {
  const data=read(week), topology=resolveCircuit(data.diagram);
  let text='', controls={...data.controls};
  const runtime=new UnoRuntime(data.artifact.hex,topology,controls,byte=>{ text+=String.fromCharCode(byte); });
  return {
    runtime, data,
    advance(edit={},ms=145) {
      controls={...controls,...edit};
      runtime.setControls(controls);
      const before=text.length;
      for (let i=0;i<ms;i+=10) runtime.advance(F_CPU/100);
      const parts=runtime.snapshot().parts;
      expect(text.slice(before)).toContain('\n');
      const values=text.split('\n').at(-2).trim().split(',').map(Number);
      expect(values.every(Number.isFinite)).toBe(true);
      return {parts,values};
    }
  };
}

test('the 15 DDA647 meetings use the current compiled projects and linked p5 sources',()=>{
  expect(semester647.lessons).toHaveLength(15);
  const dates=[];
  for (let t=Date.UTC(2026,7,24);t<=Date.UTC(2026,11,7);t+=7*86400000) {
    if (t!==Date.UTC(2026,8,7)) dates.push(new Date(t).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'}));
  }
  expect(semester647.lessons.map(l=>l.study.date)).toEqual(dates);
  for (const {id,study,title} of semester647.lessons) {
    const {week}=study, data=read(week);
    const expected=circuit(week);
    expect(id).toBe('dda647-fa26-'+String(week).padStart(2,'0'));
    expect(data.workbench.name).toBe(title);
    expect(data.diagram).toEqual(expected.diagram);
    expect(data.workbench.physics).toEqual(expected.physics);
    expect(data.controls).toEqual(expected.controls);
    expect(data.arduino.trim()).toBe(sketches[week]);
    expect(data.p5.native).toBe(display(week,title));
    expect(splitProject(data).circuit.artifact?.hex).toBeTruthy();
    expect(resolveCircuit(data.diagram).warnings).toEqual([]);
  }
});

test.each(semester647.lessons)('$title streams the declared CSV fields from the simulated Uno',({study})=>{
  const {data,advance}=boot(study.week);
  const {values}=advance({},study.week===5 ? 200 : 120);
  expect(receiveNames(data.p5.native)).toHaveLength(values.length);
});

test('the proximity bands meet without gaps and no echo extinguishes all three LEDs',()=>{
  const {advance}=boot(4);
  for (const [cm,zone] of [[30,1],[31,2],[80,2],[81,3],[-1,0]]) {
    const {parts,values}=advance({sonar:cm},180);
    expect(values).toEqual([cm,zone]);
    expect([parts.ledR.lit,parts.ledY.lit,parts.ledG.lit]).toEqual([zone===1,zone===2,zone===3]);
  }
});

test('the receiver can switch the physical LED and pen back and forth by serial',()=>{
  const {advance,runtime}=boot(7);
  const direct=advance({pot:930});
  expect(direct.values).toEqual([930,930,0]);
  runtime.write(new TextEncoder().encode('m\n'));
  const reversed=advance();
  expect(reversed.values).toEqual([930,93,1]);
  expect(reversed.parts.led.brightness).toBeLessThan(direct.parts.led.brightness);
  runtime.write(new TextEncoder().encode('m\n'));
  expect(advance().values).toEqual(direct.values);
});

test.each([8,9])('week %i actually reverses at the shaft and stops at the center',week=>{
  const {advance}=boot(week);
  const f=advance({pot:900}).parts.motor;
  const r=advance({pot:125},250).parts.motor;
  const zero=advance({pot:512},250);
  expect(f.angle).toBeGreaterThan(0);
  expect(r.angle).toBeLessThan(f.angle);
  expect(zero.values[1]).toBe(0);
  const stopped=advance({},180).parts.motor;
  expect(stopped.angle).toBeCloseTo(zero.parts.motor.angle,1);
});

test('Fit includes both gears out to their tooth tips and the actual mesh counter-rotates',async()=>{
  const {data,advance}=boot(10);
  const scene=data.workbench.physics;
  const [driver,follower]=scene.bodies;
  const bounds=selectionBounds(scene,scene.bodies.map(b=>b.id));
  expect(bounds.minX).toBeCloseTo(driver.x-gearGeometry(driver.teeth,driver.module).tipR);
  expect(bounds.maxX).toBeCloseTo(follower.x+gearGeometry(follower.teeth,follower.module).tipR);
  const pivots=new Map(listActuators(data.diagram.parts).map(p=>[p.id,p]));
  const core=createPhysicsCore(await loadRapier(),scene,pivots);
  try {
    const start=core.poses().get(follower.id).a;
    core.updateActuators(advance({pot:825}).parts);
    for(let i=0;i<24;i++) core.step();
    expect(core.poses().get(driver.id).a).toBeGreaterThan(.25);
    expect(core.poses().get(follower.id).a).toBeLessThan(start-.1);
  } finally { core.free(); }
});

test('the same input can sustain motion but cannot start the linkage from rest',()=>{
  const {advance}=boot(11);
  advance({pot:800});
  expect(advance({pot:280}).values).toEqual([70,70]);
  advance({pot:0});
  const stopped=advance({pot:280});
  expect(stopped.values).toEqual([70,0]);
  expect(stopped.parts.geared.rpm).toBeCloseTo(0);
});

test('the gate remembers an approach until the lower threshold is crossed',()=>{
  const {advance}=boot(13);
  const position=pot=>advance({pot},90).values[1];
  expect([400,550,800,550,400].map(position)).toEqual([0,0,1,1,0]);
});
