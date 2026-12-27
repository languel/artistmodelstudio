// Small editable receivers for the toolbar. The circuit owns the port and firmware.
function p5Sketch(comms) {
  return `let message = 'Waiting for serial…';

function setup() {
  createCanvas(480, 360);${comms ? '' : '\n  ams.serial.onLine(acceptLine);'}
}

function acceptLine(line) {
  message = line.trim();
}

function draw() {
  background('#222426');
  noStroke();
  fill(${comms ? "message === 'led 1'" : 'ams.serial.signals.led'} ? '#f6bc60' : '#56585a');
  circle(width / 2, 155, 144);
  fill(240);
  textSize(20);
  textAlign(CENTER);
  text(message, width / 2, 298);
}

function mousePressed() {
  ${comms ? 'arduinoComms.sendLine' : 'ams.serial.writeLine'}('toggle');
}`;
}

export const p5Receiver = p5Sketch(false);

export async function commsReceiver(api, baud) {
  const { adapter } = await import('./comms.js');
  return adapter(p5Sketch(true), api)
    .replace('const SERIAL_BAUD_RATE = 9600', 'const SERIAL_BAUD_RATE = ' + baud);
}

export const htmlReceiver = `<style>
  body { display:grid; place-items:center; height:100vh; background:#222426 }
  button { width:70%; padding:24px; border:none; border-radius:12px;
    font:24px monospace; color:white; background:#56585a; cursor:pointer }
</style>
<button>Waiting for serial…</button>
<script>
  const button = document.querySelector('button');
  ams.serial.onLine(line => {
    button.textContent = line;
    button.style.background = ams.serial.signals.led ? '#a75821' : '#56585a';
  });
  button.onclick = () => ams.serial.writeLine('toggle');
</script>`;

export const threeReceiver = `import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.z = 5;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x222426);
document.body.appendChild(renderer.domElement);
const cube = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial());
scene.add(cube);
renderer.setAnimationLoop(() => {
  cube.rotation.y += 0.015;
  cube.rotation.x = 0.48;
  cube.scale.setScalar(ams.serial.signals.led ? 1.8 : 1);
  renderer.render(scene, camera);
});
onclick = () => ams.serial.writeLine('toggle');`;

export const drawingReceiver = id => `const led = source('pcomp_${id}').signal('led')
line([[90, height / 2], [led ? width - 90 : 130, height / 2]], {
  brush: 'pen', width: 32, color: led ? '#f6bc60' : '#888888'
})`;
