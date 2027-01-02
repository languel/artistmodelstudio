// Run with node scripts/dda647/build.mjs. Requires the Studio Arduino CLI toolchain.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { compileLocal } from '../arduino-compiler.mjs';
import { buildKey, matchingFirmware, splitProject } from '../../src/physical/project.js';
import { circuit } from './circuits.mjs';
import { sketches } from './sketches.mjs';
import { display } from './displays.mjs';

const root = new URL('../../', import.meta.url);
const catalog = new URL('src/physical/examples.json', root);
const folder = 'DDA647 · FA26';
const files = JSON.parse(readFileSync(catalog)).filter(e => e.folder !== folder);
const names = [
  'Three LED clocks', 'Button and LED crossfade', 'Photoresistor fade', 'Three distance zones',
  'NeoPixel chase', 'Tilt cuff', 'Serial drawing', 'DC motor reversal',
  'Stepper motor control', 'Two meshing gears', 'Four-bar linkage', 'Servo and Scotch yoke',
  'Proximity gate', 'Ultrasonic timeout', 'Night bloom'
];
mkdirSync(new URL('public/physical/examples/dda647/', root), { recursive: true });
for (const [key, source] of Object.entries(sketches)) {
  const week = +key;
  const number = key.padStart(2, '0');
  const name = number + ' · ' + names[week - 1];
  const project = 'examples/dda647/' + number + '.json';
  const path = new URL('public/physical/' + project, root);
  const { diagram, controls, physics } = circuit(week);
  const arduino = source.trim() + '\n';
  const input = { board:'uno', source:arduino, files:{} };
  let artifact = existsSync(path) && JSON.parse(readFileSync(path)).artifact;
  if (!matchingFirmware(artifact,input) || process.argv.includes('--force')) {
    const { hex } = await compileLocal(input);
    artifact = { source:arduino, buildKey:buildKey(input), hex, compiler:'local' };
    console.log('Compiled', name);
  }
  const data = {
    version:2, diagram, controls, canvas:{ orthogonal:true, labels:true, snap:true },
    arduino, api:'native', p5:{ native:display(week, name) },
    workbench:{ name, arduinoName:'sketch.ino', p5Name:'sketch.js', physics }, artifact
  };
  if (!splitProject(data).circuit.artifact) throw Error('Missing firmware for ' + name);
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
  files.push({ name, project, folder });
}
if (Object.keys(sketches).length !== names.length) throw Error('Incomplete set of sketches');
writeFileSync(catalog, JSON.stringify(files, null, 2) + '\n');
