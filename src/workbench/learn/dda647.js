import examples from '../../physical/examples.json' with { type:'json' };
import { basePath } from '../../physical/shared/basePath.js';
import { fetchJSON } from '../../physical/shared/loadJSON.js';
import { wait } from './actions.js';

const id = 'dda647-fa26';
const title = 'DDA647 · Physical Computing · FA26';
const short = 'DDA647 · FA26';

// One live experiment per meeting. Demonstrations operate the simulator's inputs.
// The checks read serial replies and the connected components after the AVR runs.
const meetings = [
  {
    date:'Aug 24', topic:'Blink three LEDs at different rates.',
    task:'Slow down all three LEDs. Make the red one switch every 500 ms or more.',
    hint:'Turn Tempo toward 1023. The yellow and green intervals are two and three times the red interval.',
    demo:{pot:910}, check:s=>s.beat>=500,
    try:'Watch the three traces. How many times does red switch while green switches twice? Change a multiplier in sketch.ino and run it again.'
  },
  {
    date:'Aug 31', topic:'Explore resistance, PWM and a pushbutton.',
    task:'Turn Balance until the red LED gets at least 80% of the on-time.',
    hint:'Move Balance to the right. Each LED has its own 220 Ω resistor. The two PWM commands add up to 255.',
    demo:{pot:925}, check:(s,p)=>s.warm>=204 && p.ledR?.brightness>p.ledG?.brightness,
    try:'Hold Swap, then release it. What changed in each branch? Compare the on-current for a 220 Ω resistor and a 470 Ω resistor in the simulator.'
  },
  {
    date:'Sep 14', topic:'Use a photoresistor to fade an LED.',
    task:'Shade the photoresistor until the LED duty reaches 80%. Watch the filtered reading catch up.',
    hint:'Drag Light all the way left. The divider voltage falls in the dark, so the sketch increases the PWM duty.',
    demo:{ldr:2}, check:(s,p)=>s.glow>=204 && p.led?.brightness>.4,
    try:'Sweep Light from dark to bright. Try using the raw reading instead of smoothLight in the map function. What happens to the delay?'
  },
  {
    date:'Sep 21', topic:'Sort ultrasonic echoes into three distances.',
    task:'Bring the target into the near zone. Only the red LED should be on.',
    hint:'Choose a distance between 2 and 30 cm. The echo time determines which LED the Uno lights.',
    demo:{sonar:15}, check:(s,p)=>s.zone===1 && p.ledR?.lit && !p.ledY?.lit && !p.ledG?.lit,
    try:'Move through 30 and 80 cm. Enable No echo. How could a wearable signal the difference between far away and no reading?'
  },
  {
    date:'Sep 28', topic:'Model the Circuit Playground lights with a Uno and a ten-pixel NeoPixel ring.',
    task:'Speed the traveling light up to 80 ms per pixel or faster.',
    hint:'Turn Pace toward 1023. Pixel zero comes after pixel nine.',
    demo:{pot:920}, check:(s,p)=>s.tick<=80 && p.ring?.pixels.some(c=>c.r>.85),
    try:'Follow the tail through pixel zero. Change the tail length from five to three and run again. Does the motion read differently?'
  },
  {
    date:'Oct 5', topic:'Prototype a gesture for a wearable light.',
    task:'Tilt the cuff to replace its blue pulse with two traveling gold lights.',
    hint:'Toggle Tilt. The switch sends a high reading to A0. The two lit pixels are five places apart.',
    demo:{tilt:1}, check:(s,p)=>s.tilted===1 && p.ring?.pixels.filter(c=>c.r>.9).length===2,
    try:'Return the cuff to rest. Try a different spacing between the two lights. Which gesture could someone recognize across a room?'
  },
  {
    date:'Oct 12', topic:'Send a potentiometer reading to a linked p5 sketch, the Processing-style receiver.',
    task:'Move Pen, then click the p5 drawing. The Uno should send back a mirrored trace.',
    hint:'The drawing sends the letter m over simulated Serial. The Uno flips the pen value and changes the LED duty.',
    demo:'mirror', check:s=>s.mirror===1 && s.pen+s.knob===1023,
    try:'Turn Pen again, then click the drawing a second time. Compare the pen and A0 readings in both directions.'
  },
  {
    date:'Oct 19', topic:'Drive a DC motor with the simulator’s dual H-bridge using L298 control logic.',
    task:'Turn the knob through the center stop band until the motor reverses.',
    hint:'Move below 480. A negative command flips the driver inputs. The PWM magnitude sets speed.',
    demo:{pot:175}, check:(s,p)=>s.command<0 && p.motor?.rpm<0,
    try:'Center the knob between 480 and 544. Watch the motor coast after the command reaches zero. What would a narrower stop band do?'
  },
  {
    date:'Oct 26', topic:'Sequence two stepper coils through an ideal dual H-bridge.',
    task:'Reverse the stepper and command at least 30 rpm in reverse.',
    hint:'Turn below 250. Look for a negative target and a decreasing step count.',
    demo:{pot:125}, check:(s,p)=>s.rpm<=-30 && Number.isFinite(p.motor?.steps),
    try:'Stop near 512 and read the step index. How many steps would turn this shaft a quarter of a revolution?'
  },
  {
    date:'Nov 2', topic:'Mesh a 12-tooth driver with an 18-tooth gear.',
    task:'Reverse the driver so the predicted follower speed becomes positive. Watch the two shafts.',
    hint:'Move the knob below the stop band. The p5 numbers are ideal speeds. The two gears on the circuit are simulated rigid bodies.',
    demo:{pot:160}, check:(s,p)=>s.follower>0 && s.driver<0 && p.geared?.rpm<0,
    try:'Compare one full turn of the driver with the follower. Why does the larger gear move more slowly?'
  },
  {
    date:'Nov 9', topic:'Drive a four-bar linkage with a breakaway threshold modeled in code.',
    task:'Bring demand below 45 to stop the linkage. Then return to 60–90 without restarting it.',
    hint:'Set Drive to zero, then raise it to about 280. The motor needs a demand above 100 to start.',
    demo:'breakaway', check:(s,p)=>s.demand>=60 && s.demand<=90 && s.command===0 && Math.abs(p.geared?.rpm)<1,
    try:'Go above 100 and come back to the same demand. Compare the motion. The two thresholds are a simple model of friction.'
  },
  {
    date:'Nov 16', topic:'Check the travel of a Scotch yoke before fabrication.',
    task:'Move the servo near 90° to find the yoke’s greatest horizontal reach.',
    hint:'Set Travel near 512. The horn points right at 90°. The vertical slot lets the pin slide up and down.',
    demo:{pot:512}, check:(s,p)=>Math.abs(s.angle-90)<=4 && Math.abs(p.servo?.angle-90)<5,
    try:'Compare 30° with 150°. The yoke returns to the same horizontal position. Where would a slot that is too short bind?'
  },
  {
    date:'Nov 23', topic:'Test a proposal for a gate that responds to a visitor.',
    task:'Drag the green ball toward the sensor to open the gate. Watch the slider retract.',
    hint:'Drag the ball left until A0 rises above 700. The physics sensor controls the potentiometer.',
    demo:'approach', check:(s,p)=>s.opened===1 && p.servo?.angle<20,
    try:'Move the ball back slowly. The gate closes below 450. What happens between the opening and closing thresholds?'
  },
  {
    date:'Nov 30', topic:'Test a moving prototype when an ultrasonic echo disappears.',
    task:'Enable No echo and wait for the servo to return to its 20° rest position.',
    hint:'Use the checkbox beside Range. A timeout returns −1. The arm travels at most eight degrees per update.',
    demo:{sonar:-1}, check:(s,p)=>s.cm===-1 && s.angle===20 && Math.abs(p.servo?.angle-20)<2,
    try:'Restore the echo and hold Park. Watch the target and the arm command. How would someone tell an override from a failed sensor?'
  },
  {
    date:'Dec 7', topic:'Combine light sensing, a servo and addressable LEDs in one kinetic flower.',
    task:'Shade the flower until it opens at least 85%. Watch the servo and pixels together.',
    hint:'Move Light all the way left. The servo moves gradually as each petal changes color.',
    demo:{ldr:1}, check:(s,p)=>s.opening>=85 && p.servo?.angle>130 && p.ring?.pixels.filter(c=>c.r>.5).length>=8,
    try:'Hold Fold in the dark, then release it. Which response makes the flower feel alive? Change the rate in sketch.ino and compare.'
  }
];

const hostOf = (app,state) => app.physical.mounted.get(state.arduino);
function matches(host, study) {
  return !!(host?.mode==='simulation' && host.running && host.latest?.parts &&
    host.signalFrame && study.check(host.signals, host.latest.parts));
}

async function waitForBoard(host, r, test) {
  const start = performance.now();
  while (!test()) {
    r.controller.signal.throwIfAborted();
    if (!host?.running || performance.now()-start > 10000) {
      throw Error(host?.message.classList.contains('error') ? host.message.textContent : 'Check the wiring and run the simulation again.');
    }
    await wait(35);
  }
}

async function startBoard(app, state, r) {
  if (!state.arduino) return;
  r.controller.signal.throwIfAborted();
  app.frames.update();
  await app.physical.run(state.arduino);
  const host = hostOf(app,state);
  await waitForBoard(host, r, () => host?.latest && Number.isFinite(host.signals.ch0));
}

function focusCircuit(app,state,target='pair') {
  hostOf(app,state)?.flush();
  const board = key => app.physical.board(state[key]);
  const first = board(target==='pair' ? 'arduino' : target);
  const last = target==='pair' ? board('p5') : first;
  if (!first || !last) return;
  const cv = app.canvas;
  // Only the active p5 frame gets pointer events. The serial sketch sends
  // a command on click, while every other exercise manipulates the circuit.
  app.goToBoard(target==='pair' && state.clickSketch ? state.p5 : first.id,{fit:false});
  app.setTool(first.kind==='code' ? 'select' : 'manipulate');
  cancelAnimationFrame(cv.camAnim);
  const width = last.x + last.width - first.x;
  const z = Math.max(.22,Math.min((cv.w - 84)/width, (cv.h - 332)/first.height, 1.35));
  cv.cam = {z, x:(cv.w-width*z)/2-first.x*z, y:65-first.y*z};
  cv.invalidate();
  app.frames.update();
}

async function mount({app,state,r}) {
  const [{addProject}, {inputRow}, data] = await Promise.all([
    import('../../physical/project.js'), import('../../physical/parts.js'),
    fetchJSON(basePath(r.wt.study.circuit), 'Circuit example')
  ]);
  r.controller.signal.throwIfAborted();
  const {arduino,p5,frame} = addProject(app.store,data);
  const editor = id => app.store.doc.boards.find(b=>b.kind==='code' && b.of===id).id;
  Object.assign(state, {arduino:arduino.id, p5:p5.id, editor:editor(arduino.id), js:editor(p5.id),
    clickSketch:r.wt.study.demo==='mirror'});
  // Leave room for the floating lesson controls below the live circuit.
  // The regular Examples menu still uses Studio's compact single frame.
  app.store.change('Arrange simulation', doc=>{
    doc.artboard.hidden = true;
    for (const b of doc.boards) {
      if (b.id===frame.id) b.height += 540;
      if (b.id===state.editor || b.id===state.js) b.y += 540;
    }
  });
  r.inputRow = inputRow;
  app.pcompToolbar?.show();
  focusCircuit(app,state);
  await startBoard(app,state,r);
}

async function demonstrate({app,run:r}) {
  const study = r.wt.study;
  const host = hostOf(app,r.state);
  if (!host?.running || host.mode!=='simulation') throw Error('Start the simulation first.');
  const until = test => waitForBoard(host,r,test);
  if (study.demo==='mirror') {
    if (!host.signals.mirror) host.write(new TextEncoder().encode('m\n'));
  } else if (study.demo==='approach') {
    const worker = host.session.worker;
    // Use the same grab operation as the Manipulate tool. The proximity
    // sensor, not the tutorial, drives the analog pin on this assembly.
    const ball = host.latest.physics.poses.get('target');
    worker.postMessage({type:'grab', id:'target', point:[ball.x,ball.y]});
    worker.postMessage({type:'grab', id:'target', point:[570,353]});
    try {
      const settle = host.latest.seconds + .6;
      await until(()=>host.latest.seconds>=settle && matches(host,study));
    }
    finally { worker.postMessage({type:'grab', id:'target', point:null}); }
  } else if (study.demo==='breakaway') {
    host.setControl('pot',0);
    await until(()=>host.signals.demand===0);
    host.setControl('pot',280);
  } else {
    for (const [key,value] of Object.entries(study.demo)) host.setControl(key,value);
  }
  await until(()=>matches(host,study));
}

const lessons = examples.filter(e=>e.folder===short).map(({name,project},index)=>{
  const study = { ...meetings[index], week:index+1, circuit:project };
  return {
    id:id+'-'+String(index+1).padStart(2,'0'), title:name, series:title, semester:id, study,
    summary:study.date + ' · ' + study.topic,
    paper:{width:480,height:460,title:name}, focusCircuit, afterReset:startBoard,
    flushEditor(app,state) {
      const host = hostOf(app,state);
      host?.flush();
      if (host?.controlTimer) { clearTimeout(host.controlTimer); host.controlTimer = null; host.commit(); }
    },
    steps:[
      {say:study.task, hint:study.hint, required:true, run:mount, do:demonstrate,
        until:(app,state)=>matches(hostOf(app,state),study),
        outcome:(_,pass)=>pass ? 'The circuit responded.' : study.hint},
      {say:study.try, advance:'continue', run:({app,state})=>focusCircuit(app,state)}
    ]
  };
});

export const semester647 = {id,title,short,lessons};
