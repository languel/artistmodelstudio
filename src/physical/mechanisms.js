import { layerControl } from '../physics/layerControl.js';
import { h } from '../workbench/ui.js';
import { colorField } from '../workbench/colorPicker.js';
import { showMenu } from '../workbench/menu.js';
import { drawingBoards } from './assets.js';
import { boardDoc } from '../process/boards.js';
import { listActuators } from './sim/physics/actuators.js';
import { MECHANISM_PRESETS } from './sim/physics/mechanisms.js';
import { bodyLocalToWorld, worldToBodyLocal, createEmptyPhysicsScene, normalizePhysicsScene, connectedAssembly, gearGeometry,
  layerZOrder, nextPhysicsId, selectionBounds, MATERIAL_PRESETS } from './sim/physics/model.js';
import { attachPoliplanBodies, attachPoliplanCurveConstraint } from './sim/physics/poliplanBridge.js';
import { inputDefault, setInput } from './parts.js';

function svg(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  return el;
}
const points = pts => pts.map(p => p.join(',')).join(' ');
const rest = body => ({ x: body.x, y: body.y, a: (body.angle || 0) * Math.PI / 180 });
const move = ([x, y], dx, dy) => [x + dx, y + dy];
const row = (label, control) => h('label', { class: 'pc-field' }, h('span', {}, label), control);
const select = (entries, current, set) => h('select', { onchange: e => set(e.target.value) },
  ...entries.map(([value, name]) => h('option', { value, selected: value === current }, name)));
const number = (value, set, min = -10000, max = 10000) => h('input', { type: 'number', step: 'any', min, max, value: String(value), onchange: e => {
  if (e.target.checkValidity()) set(Number(e.target.value));
} });

export function moveAssembly(scene, seed, dx, dy) {
  const { bodyIds, jointIds } = connectedAssembly(scene, [seed]);
  for (const b of scene.bodies) if (bodyIds.has(b.id)) { b.x += dx; b.y += dy; }
  for (const j of scene.joints) if (jointIds.has(j.id)) {
    for (const key of ['anchor', 'pa', 'pb']) if (j[key]) j[key] = move(j[key], dx, dy);
    if (j.pts) j.pts = j.pts.map(p => move(p, dx, dy));
  }
  for (const s of scene.sensors || []) if (bodyIds.has(s.bodyId)) { s.x += dx; s.y += dy; }
}

function shape(b) {
  if (b.shape === 'circle') return svg('circle', { r: b.r || 18 });
  if (b.shape === 'gear') return svg('polygon', { points: points(gearGeometry(b.teeth, b.module).outline) });
  if (b.shape === 'polygon') return svg('polygon', { points: points(b.pts) });
  if (b.shape === 'chain') return svg('polyline', { points: points(b.pts), fill: 'none', stroke: 'currentColor', 'stroke-width': b.thickness || 6 });
  const link = b.shape === 'link', width = link ? (b.length || 80) + (b.width || 14) : b.w || 40;
  const height = link ? b.width || 14 : b.h || 24;
  return svg('rect', { x: -width / 2, y: -height / 2, width, height, rx: link ? height / 2 : 2 });
}

export class Mechanisms {
  constructor(host) {
    this.host = host;
    this.layer = svg('svg', { class: 'pc-mechanics', width: 1, height: 1, 'aria-label': 'Mechanisms' });
    host.world.append(this.layer);
    this.layer.addEventListener('pointerdown', e => this.down(e));
    this.layer.addEventListener('pointermove', e => this.drag(e));
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) this.layer.addEventListener(name, e => this.up(e));
    this.layer.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); this.inspect(e.target.closest('[data-body]')?.dataset.body); });
    this.layer.addEventListener('dblclick', e => { e.stopPropagation(); this.inspect(e.target.closest('[data-body]')?.dataset.body); });
  }
  get scene() { return this.host.workbench.physics; }
  ensure() {
    const scene = this.host.workbench.physics ||= createEmptyPhysicsScene();
    scene.bodies ||= []; scene.joints ||= []; scene.sensors ||= [];
    scene.world ||= createEmptyPhysicsScene().world;
    return scene;
  }
  pivots() { return new Map(listActuators(this.host.diagram.parts, this.host.elements).map(p => [p.id, p])); }
  prepare() {
    if (!this.scene?.bodies?.length) return;
    return { scene: normalizePhysicsScene(this.scene), pivots: this.pivots() };
  }
  bounds() {
    const s = this.scene;
    if (!s) return [];
    const zones = (s.sensors || []).map(sensor => {
      const r = sensor.kind === 'proximity' ? sensor.maxRange || 200 : sensor.kind === 'beam' ? sensor.range || 200 :
        sensor.kind === 'vision' ? Math.max(sensor.w || 120, sensor.h || 80) / 2 : sensor.r || 22;
      return { x: sensor.x - r, y: sensor.y - r, w: 2 * r, h: 2 * r };
    });
    if (!s.bodies?.length) return zones;
    const box = selectionBounds(s, s.bodies.map(x => x.id), s.joints.map(x => x.id));
    if (box) zones.push({ x: box.minX, y: box.minY, w: box.w, h: box.h });
    return zones;
  }
  syncPivots() {
    if (!this.scene?.joints) return false;
    let moved = false;
    const pivots = this.pivots();
    for (const j of this.scene.joints) {
      if (!j.actuatorId || !j.anchor) continue;
      const p = pivots.get(j.actuatorId);
      if (!p) { delete j.actuatorId; delete j.mount; moved = true; continue; }
      const at = j.mount === 'horn-tip' ? p.hornTip || p : p;
      const dx = at.x - j.anchor[0], dy = at.y - j.anchor[1];
      if (Math.hypot(dx, dy) < .5) continue;
      moveAssembly(this.scene, j.b || j.a, dx, dy);
      moved = true;
    }
    if (moved) this.render();
    return moved;
  }

  center() {
    const { stage, canvas: { camera } } = this.host;
    return [(stage.clientWidth / 2 - camera.x) / camera.zoom, (stage.clientHeight / 2 - camera.y) / camera.zoom];
  }
  menu(e, selected = this.host.canvas.selectedPart) {
    const pivots = this.pivots();
    const joints = this.scene?.joints || [];
    const bodies = this.scene?.bodies || [];
    const choices = pivot => MECHANISM_PRESETS.map(preset => ({
      label: preset.name, hint: preset.tagline, run: () => this.add(preset, pivot)
    }));
    const sources = drawingBoards(this.host.app.store.doc);
    const items = [
      ...[...pivots.values()].sort((a, b) => Number(b.id === selected) - Number(a.id === selected)).map(p => ({
        label: 'Attach to ' + p.label, items: choices(p)
      })),
      { label: 'Free mechanism', items: choices(null) },
      { label: 'Add body', items: ['circle', 'box', 'link', 'gear'].map(kind => ({
        label: kind, run: () => {
          const scene = this.ensure(), [x, y] = this.center();
          const body = { id: nextPhysicsId(kind, scene.bodies), shape: kind, type: 'dynamic', x, y, color: '#599aa2', angle: 0, ...({
            circle: { r: 24 }, box: { w: 80, h: 16 }, link: { length: 100, width: 14 }, gear: { teeth: 12, module: 6 }
          })[kind] };
          scene.bodies.push(body); this.edit(); this.inspect(body.id);
        }
      })) },
      ...(bodies.length ? [{ label: 'Bodies', items: bodies.map(b => ({ label: b.label || b.id, run: () => this.inspect(b.id) })) }] : []),
      ...(joints.length ? [{ label: 'Joints', items: joints.map(j => ({ label: j.kind + ' · ' + j.id, run: () => this.joint(j) })) }] : []),
      { label: 'Add sensor', items: ['proximity', 'beam', 'collision', 'vision'].map(kind => ({ label: kind, run: () => {
        const scene = this.ensure(), [x, y] = this.center();
        const sensor = { id: nextPhysicsId(kind, scene.sensors || []), kind, x, y, range: 150, maxRange: 200, r: 24 };
        (scene.sensors ||= []).push(sensor); this.edit(); this.sensor(sensor);
      }})) },
      ...(sources.length ? [{ label: 'From a drawing board', items: sources.map(b => ({ label: b.title, items: ['dynamic', 'static', 'curve'].map(kind => ({
        label: kind, run: () => {
          const doc = boardDoc(this.host.app.store.doc, b.id);
          if (kind === 'curve') attachPoliplanCurveConstraint(this.ensure(), doc);
          else attachPoliplanBodies(this.ensure(), doc, [], { type: kind });
          this.edit(true);
        }
      })) })) }] : []),
      ...(this.scene?.sensors?.length ? [{ label: 'Sensor connections', items: this.scene.sensors.map(s => ({ label: s.label || s.id, run: () => this.sensor(s) })) }] : []),
      { label: 'World settings', run: () => this.world() }
    ];
    showMenu(items, e.clientX, e.clientY);
  }
  add(preset, pivot) {
    const scene = this.ensure();
    const built = preset.build({
      origin: pivot ? [pivot.x, pivot.y] : this.center(), actuatorId: pivot?.id, actuatorType: pivot?.type,
      hornTip: pivot?.hornTip ? [pivot.hornTip.x, pivot.hornTip.y] : null, existingBodies: scene.bodies, existingJoints: scene.joints
    });
    scene.bodies.push(...built.bodies); scene.joints.push(...built.joints);
    if (built.sensors) (scene.sensors ||= []).push(...built.sensors);
    this.edit(true);
    this.host.status(preset.name + (pivot && built.joints.some(j => j.actuatorId === pivot.id) ? ' · ' + pivot.id : ''));
  }
  edit(fit = false) {
    if (this.host.session.worker) this.host.stop();
    this.render();
    this.host.commit();
    if (fit) this.host.canvas.fit();
  }
  world() {
    const scene = this.ensure(), w = scene.world;
    this.host.show('Physics', h('div', { class: 'pc-rows' },
      row('Gravity X', number(w.gravity[0], v => { w.gravity[0] = v; this.edit(); })),
      row('Gravity Y', number(w.gravity[1], v => { w.gravity[1] = v; this.edit(); })),
      row('Pixels / m', number(w.ppm, v => { w.ppm = v; this.edit(); }, 1, 1000)),
      row('Speed', number(w.speed, v => { w.speed = v; this.edit(); }, .05, 4)),
      row('Floor', h('input', { type: 'checkbox', checked: w.floor, onchange: e => { w.floor = e.target.checked; this.edit(); } })),
      row('Floor Y', number(w.floorY, v => { w.floorY = v; this.edit(); })),
      h('button', { class: 'wb-btn', onclick: () => { this.host.workbench.physics = createEmptyPhysicsScene(); this.edit(true); this.host.closePanel(); } }, 'Clear mechanisms')));
  }
  joint(j) {
    const out = h('div', { class: 'pc-rows' }, h('strong', {}, j.kind + ' · ' + j.id));
    const pair = (key, labels) => j[key]?.forEach((n, i) => out.append(row(labels[i], number(n, v => {
      if (key === 'limits' && (i ? v < j.limits[0] : v > j.limits[1])) return this.joint(j);
      j[key][i] = v; this.edit();
    }))));
    if (!j.actuatorId) pair('anchor', ['Anchor X', 'Anchor Y']);
    pair('pa', ['Start X', 'Start Y']); pair('pb', ['End X', 'End Y']);
    pair('axis', ['Axis X', 'Axis Y']);
    if (j.kind === 'slider' || j.kind === 'hinge') {
      out.append(row('Travel limits', h('input', { type: 'checkbox', checked: !!j.limits, onchange: e => {
        if (e.target.checked) j.limits = [-90, 90]; else delete j.limits;
        this.edit(); this.joint(j);
      }})));
      pair('limits', ['Minimum', 'Maximum']);
    }
    if (j.kind === 'hinge' && !j.actuatorId) {
      out.append(row('Motor', h('input', { type: 'checkbox', checked: !!j.motor && j.motor.on !== false, onchange: e => {
        if (e.target.checked) j.motor = { on: true, speed: 90, torque: 100 }; else delete j.motor;
        this.edit(); this.joint(j);
      } })));
      if (j.motor) for (const key of ['speed', 'torque']) out.append(row(key === 'speed' ? 'Degrees / s' : 'Torque', number(j.motor[key], v => {
        j.motor[key] = v; this.edit();
      }, key === 'speed' ? -3600 : 0)));
    }
    if (j.actuatorId) out.append(row('Drive', h('span', {}, j.actuatorId)),
      row('Angle offset', number(j.offsetDeg || 0, v => { j.offsetDeg = v; this.edit(); })));
    if (j.kind === 'spring') for (const key of ['rest', 'stiffness', 'damping']) {
      out.append(row(key, number(j[key] || 0, v => { j[key] = v; this.edit(); }, 0)));
    }
    out.append(h('button', { class: 'wb-btn', onclick: () => {
      this.scene.joints = this.scene.joints.filter(x => x !== j); this.edit(); this.host.closePanel();
    } }, 'Remove joint'));
    this.host.show('Joint', out);
  }
  connect(body, kind, otherId) {
    const s = this.scene, other = s.bodies.find(x => x.id === otherId);
    const j = { id: nextPhysicsId(kind, s.joints), kind, a: other?.id || null, b: body.id };
    const x = other?.x ?? body.x, y = other?.y ?? body.y;
    if (kind === 'spring') Object.assign(j, {
      pa: [x, other ? y : y - 90], pb: [body.x, body.y], rest: other ? Math.hypot(body.x - x, body.y - y) : 90, stiffness: 40, damping: 2
    });
    else j.anchor = [(x + body.x) / 2, (y + body.y) / 2];
    if (kind === 'slider') j.axis = [1, 0];
    s.joints.push(j);
    this.edit(); this.joint(j);
  }
  sensor(s) {
    const inputs = this.host.diagram.parts.filter(p => inputDefault(p) !== undefined && !Array.isArray(inputDefault(p)));
    const out = h('div', { class: 'pc-rows' }, h('strong', {}, s.label || s.id),
      row('Input', select([['', 'Unlinked'], ...inputs.map(p => [p.id, p.label || p.id])], s.bindControl, id => {
        s.bindControl = id; s.controlMode = inputs.find(p => p.id === id)?.type === 'wokwi-hc-sr04' ? 'cm' : s.kind === 'proximity' ? 'analog' : 'digital';
        this.edit(); this.sensor(s);
      })),
      row('Value', select([['digital', 'On / off'], ['analog', '0–1023'], ['cm', 'Centimeters']], s.controlMode || 'digital', value => { s.controlMode = value; this.edit(); })));
    out.append(row('Watch', select([['', 'All moving bodies'], ...this.scene.bodies.filter(b => b.type === 'dynamic').map(b => [b.id, b.label || b.id])],
      s.targetIds?.[0] || '', value => { s.targetIds = value ? [value] : []; this.edit(); })));
    for (const key of ['x', 'y', ...(s.kind === 'proximity' ? ['maxRange', 'maxCm'] : s.kind === 'beam' ? ['range', 'angleDeg'] : s.kind === 'vision' ? ['w', 'h'] : ['r'])]) {
      out.append(row(key, number(s[key] ?? (key === 'maxCm' ? 200 : 0), value => { s[key] = value; this.edit(); })));
    }
    out.append(h('output', { 'data-sensor-reading': s.id }), h('button', { class: 'wb-btn', onclick: () => {
      this.scene.sensors = this.scene.sensors.filter(x => x !== s); this.edit(); this.host.closePanel();
    } }, 'Remove sensor'));
    this.host.show('Sensor', out);
  }
  inspect(id) {
    const b = this.scene?.bodies.find(x => x.id === id);
    if (!b) return;
    const change = patch => { Object.assign(b, patch); this.edit(); };
    const out = h('div', { class: 'pc-rows' }, h('strong', {}, b.label || b.id),
      row('Body', select(['dynamic', 'static', 'kinematic', 'sensor'].map(t => [t, t]), b.type, type => change({ type }))),
      layerControl([b], next => { change({ collisionMask: next(b) }); this.inspect(id); }),
      row('Material', select([['', 'Custom'], ...Object.entries(MATERIAL_PRESETS).map(([k, v]) => [k, v.label])], '', key => {
        if (!key) return;
        const { label, ...attrs } = MATERIAL_PRESETS[key]; change(attrs); this.inspect(id);
      })),
      row('Color', colorField(b.color || '#4e8da6', color => change({ color }), { app: this.host.app })));
    for (const key of ['x', 'y', 'angle', 'r', 'length', 'width', 'w', 'h', 'teeth', 'module', 'density', 'friction', 'bounce', 'spin']) {
      if (b[key] != null) out.append(row(key, number(b[key], value => change({ [key]: value }), ['x', 'y', 'spin', 'angle'].includes(key) ? -10000 : 0)));
    }
    const targets = [['', 'World'], ...this.scene.bodies.filter(x => x !== b).map(x => [x.id, x.label || x.id])];
    const target = select(targets, '', () => {});
    const jointKind = select(['hinge', 'weld', 'slider', 'spring'].map(k => [k, k]), 'hinge', () => {});
    out.append(row('Connect to', target), row('Joint type', jointKind),
      h('button', { class: 'wb-btn', onclick: () => this.connect(b, jointKind.value, target.value) }, 'Add joint'));
    for (const j of this.scene.joints.filter(j => j.a === id || j.b === id)) {
      out.append(h('button', { class: 'pc-link', onclick: () => this.joint(j) }, j.kind + ' · ' + j.id));
    }
    const drives = this.pivots();
    if (drives.size) out.append(row('Drive', select([['', 'Free'], ...[...drives.values()].map(p => [p.id, p.label])],
      this.scene.joints.find(j => j.actuatorId && j.b === id)?.actuatorId || '', key => {
        this.scene.joints = this.scene.joints.filter(j => !(j.b === id && !j.a && j.kind === 'hinge'));
        if (key) {
          const p = drives.get(key);
          moveAssembly(this.scene, id, p.x - b.x, p.y - b.y);
          this.scene.joints.push({ id: nextPhysicsId('shaft', this.scene.joints), kind: 'hinge', a: null, b: id, anchor: [p.x, p.y], actuatorId: key, mount: 'shaft' });
        }
        this.edit();
      })));
    out.append(h('button', { class: 'wb-btn', onclick: () => {
      this.scene.bodies = this.scene.bodies.filter(x => x !== b);
      this.scene.joints = this.scene.joints.filter(j => j.a !== id && j.b !== id);
      this.edit(); this.host.closePanel();
    } }, 'Remove body'));
    this.host.show('Mechanism', out);
  }

  down(e) {
    if (e.button !== 0 || this.host.canvas.wireMode || this.host.canvas.space) return;
    const handle = e.target.closest('[data-sensor]')?.dataset.sensor;
    const sensor = this.scene?.sensors?.find(s => s.id === handle);
    const id = sensor?.id || e.target.closest('[data-body]')?.dataset.body;
    if (!id) return;
    e.stopPropagation(); e.preventDefault();
    this.layer.setPointerCapture(e.pointerId);
    const start = this.host.canvas.toWorld(e);
    this.dragging = { id, sensor, start, pointer: e.pointerId, moved: false, live: !sensor && this.host.running };
    if (this.dragging.live) this.host.session.worker.postMessage({ type: 'grab', id, point: [start.x, start.y] });
  }
  drag(e) {
    const drag = this.dragging;
    if (!drag || e.pointerId !== drag.pointer) return;
    const p = this.host.canvas.toWorld(e);
    const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
    if (Math.hypot(dx, dy) < .2) return;
    drag.moved = true;
    drag.start = p;
    if (drag.sensor) {
      if (this.host.session.worker) this.host.stop();
      drag.sensor.x += dx; drag.sensor.y += dy; this.render(); return;
    }
    if (drag.live) this.host.session.worker?.postMessage({ type: 'grab', id: drag.id, point: [p.x, p.y] });
    else {
      const { jointIds } = connectedAssembly(this.scene, [drag.id]);
      if (this.scene.joints.some(j => j.actuatorId && jointIds.has(j.id))) {
        this.host.status('Move the attached motor or servo to move this assembly.');
        return;
      }
      moveAssembly(this.scene, drag.id, dx, dy); this.render();
    }
  }
  up(e) {
    const drag = this.dragging;
    if (!drag || e.pointerId !== drag.pointer) return;
    this.dragging = null;
    if (drag.live) this.host.session.worker?.postMessage({ type: 'grab', id: drag.id, point: null });
    else if (drag.moved) this.edit();
    if (drag.sensor) this.sensor(drag.sensor);
    else if (!drag.moved && this.host.app.tool !== 'manipulate') this.inspect(drag.id);
  }
  render() {
    const scene = this.scene;
    this.layer.replaceChildren();
    this.nodes = new Map(); this.joints = []; this.sensors = new Map();
    if (!scene) return;
    if (scene.world?.floor) this.layer.append(svg('path', { d: 'M-3500 ' + scene.world.floorY + 'h8000', class: 'pc-guide' }));
    this.ensure();
    for (const b of [...scene.bodies].sort((a, b) => layerZOrder(a) - layerZOrder(b))) {
      const node = svg('g', { 'data-body': b.id, 'aria-label': b.label || b.id, class: 'pc-rigid ' + b.type });
      node.style.color = b.color || '#4e8da6';
      node.append(shape(b));
      if (b.shape === 'gear' || b.shape === 'circle') {
        const r = b.shape === 'gear' ? gearGeometry(b.teeth, b.module).rootR : b.r || 18;
        node.append(svg('circle', { r: Math.min(6, r / 3), class: 'pc-axle' }),
          svg('path', { d: 'M0 0 H' + (r - 2), class: 'pc-spoke' }));
      }
      const title = svg('title'); title.textContent = b.label || b.id; node.append(title);
      this.nodes.set(b.id, { node, body: b });
      this.layer.append(node);
    }
    for (const j of scene.joints || []) {
      if (j.kind === 'curve') {
        this.layer.prepend(svg('polyline', { points: points(j.pts), class: 'pc-guide' }));
        continue;
      }
      const local = (id, at) => {
        const b = this.nodes.get(id)?.body;
        return b ? worldToBodyLocal(rest(b), ...at) : at;
      };
      if (j.kind === 'spring') {
        const node = svg('polyline', { class: 'pc-spring' });
        this.joints.push({ node, j, a: local(j.a, j.pa), b: local(j.b, j.pb) });
        this.layer.append(node);
      } else if (j.anchor) {
        const node = svg('circle', { class: 'pc-axle' + (j.actuatorId ? ' powered' : ''), r: j.actuatorId ? 5.2 : 3.8 });
        this.joints.push({ node, j, b: local(j.b, j.anchor) });
        this.layer.append(node);
      }
    }
    for (const s of scene.sensors || []) {
      const group = svg('g', { transform: 'translate(' + s.x + ' ' + s.y + ') rotate(' + (s.angleDeg || 0) + ')', class: 'pc-sensor' });
      const mark = s.kind === 'beam' ? svg('line', { x2: s.range || 200 })
        : s.kind === 'vision' ? svg('rect', { x: -(s.w || 120) / 2, y: -(s.h || 80) / 2, width: s.w || 120, height: s.h || 80 })
          : svg('circle', { r: s.kind === 'proximity' ? s.maxRange || 200 : s.r || 22 });
      group.append(mark, svg('circle', { class: 'pc-sensor-handle', 'data-sensor': s.id, r: 7 }));
      this.layer.append(group); this.sensors.set(s.id, group);
    }
    this.reset();
  }
  reset() { this.paint({ poses: new Map() }); }
  paint({ poses, sensors }) {
    if (!this.nodes?.size && !this.sensors?.size) return;
    const pose = id => poses.get(id) || rest(this.nodes.get(id).body);
    const position = (id, at) => this.nodes.has(id) ? bodyLocalToWorld(pose(id), ...at) : at;
    for (const [id, { node }] of this.nodes) {
      const { x, y, a } = pose(id);
      node.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + a * 180 / Math.PI + ')');
    }
    for (const { node, j, a, b } of this.joints) {
      const [x, y] = position(j.b, b);
      if (a) {
        const [ax, ay] = position(j.a, a), dx = x - ax, dy = y - ay, len = Math.max(1, Math.hypot(dx, dy));
        const pts = Array.from({ length: 19 }, (_, i) => {
          const v = i === 0 || i === 18 ? 0 : i % 2 ? 4 : -4;
          return [ax + dx * i / 18 - dy * v / len, ay + dy * i / 18 + dx * v / len];
        });
        node.setAttribute('points', points(pts));
      } else { node.setAttribute('cx', x); node.setAttribute('cy', y); }
    }
    if (!sensors?.readings?.length) return;
    for (const r of sensors.readings) {
      this.sensors.get(r.id)?.classList.toggle('active', r.active);
      const value = this.host.side.querySelector('[data-sensor-reading]');
      if (value?.dataset.sensorReading === r.id) value.textContent = r.distanceCm != null ? r.distanceCm + ' cm' : (r.active ? 'Active' : 'Idle') + ' · ' + (r.count || 0);
    }
    for (const [id, value] of Object.entries(sensors.controlUpdates)) {
      setInput(this.host.elements.get(id), value);
      this.host.inputRows?.get(id)?.update(value);
    }
    this.host.send('circuit-sensors', sensors);
  }
}
