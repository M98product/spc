// Owly, a VRM-style chibi avatar in real-time 3D.
// Toon shading with thin ink outlines, a rigged head, anime eyes, expressions and idle motion.
// Everything is built from primitives in code, with no model files.
import * as THREE from 'three';
import { OutlineEffect } from './vendor/OutlineEffect.js';

const INK = [0.09, 0.07, 0.2];
const OUTLINE = { k: 1 };
function setOutlinePx(heightPx) {
  const px = Math.max(1.8, heightPx * 0.0058);
  OUTLINE.k = (px * 2) / heightPx;
}
const outlineOf = (weight = 1, visible = true) => ({ visible, color: INK, get thickness() { return weight * OUTLINE.k; } });

let grad;
function gradientMap() {
  if (grad) return grad;
  grad = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  return grad;
}
function toon(color, { outline = true, weight = 1, ...extra } = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...extra });
  m.userData.outlineParameters = outlineOf(weight, outline);
  return m;
}
function flat(color, extra = {}) {
  const m = new THREE.MeshBasicMaterial({ color, ...extra });
  m.userData.outlineParameters = { visible: false };
  return m;
}
const sphere = (r = 1, w = 48, h = 32) => new THREE.SphereGeometry(r, w, h);
function mesh(g, m, p, s, r) {
  const o = new THREE.Mesh(g, m);
  if (p) o.position.set(...p);
  if (s) o.scale.set(...s);
  if (r) o.rotation.set(...r);
  return o;
}

/* ---------------- characters ---------------- */
export const PRESETS = [
  { id: 'professor', name: 'Professor Owly', tag: 'Has read every block on Elysium.', body: '#7b6cf6', acc: ['glasses', 'cap'], bg: '#ffe3a3' },
  { id: 'dj', name: 'DJ Owly', tag: 'Spins hoots until sunrise.', body: '#ff9cc0', acc: ['headphones'], bg: '#c9c3ff' },
  { id: 'king', name: 'King Owly', tag: 'Rules the parliament. Kindly.', body: '#5b63c9', acc: ['crown'], bg: '#ffc6d8' },
  { id: 'cozy', name: 'Cozy Owly', tag: 'Always cold, always cute.', body: '#5aa8ff', acc: ['scarf'], bg: '#bfe6ff' },
  { id: 'astro', name: 'Astro Owly', tag: 'First owl to orbit Elysium.', body: '#5fd6a8', acc: ['astronaut'], bg: '#2a2170' },
  { id: 'wizard', name: 'Wizard Owly', tag: 'Casts gas-free spells.', body: '#8b7bff', acc: ['wizard'], bg: '#b9f3da' },
  { id: 'classic', name: 'Owly', tag: 'The original tiny genius.', body: '#7b6cf6', acc: ['glasses'], bg: '#c9c3ff' },
  { id: 'night', name: 'Night Owly', tag: 'Ships while you sleep.', body: '#c49a76', acc: [], bg: '#ffe3a3' }
];
export const GEAR = ['glasses', 'cap', 'headphones', 'crown', 'scarf', 'astronaut', 'wizard'];
export const FEATHERS = ['#7b6cf6', '#5aa8ff', '#5fd6a8', '#ff9cc0', '#ffb067', '#5b63c9', '#c49a76', '#ece8ff'];
export const SKIES = ['#c9c3ff', '#ffe3a3', '#b9f3da', '#ffc6d8', '#bfe6ff', '#2a2170', '#ffb8a0', '#ffffff'];

/*
  Rig (VRM-like):
  root > owl (hips: hop/squash)
           > body (spine: breathing) > belly, wings(L/R), scarf
           > head (neck: look-at, tilt) > face, eyes(L/R: pupil, lid, happy), cheeks, beak, mouth, tufts, hats
*/
export function buildOwl(o = {}) {
  const base = new THREE.Color(o.body || '#7b6cf6');
  const dark = base.clone().lerp(new THREE.Color('#2a1f6e'), 0.28);
  const face = base.clone().lerp(new THREE.Color('#ffffff'), 0.62);
  const belly = new THREE.Color(o.belly || '#fff4dc');
  const acc = new Set(Array.isArray(o.acc) ? o.acc : o.acc ? [o.acc] : []);

  const root = new THREE.Group();
  const owl = new THREE.Group();
  root.add(owl);
  const rig = { owl, eyes: [], wings: [], tufts: [] };

  /* body */
  const body = new THREE.Group();
  owl.add(body);
  rig.body = body;
  const bodyMat = toon(base);
  body.add(mesh(sphere(0.8), bodyMat, [0, 0.78, 0], [1, 0.95, 0.9]));
  body.add(mesh(sphere(0.6), toon(belly, { weight: 0.7 }), [0, 0.66, 0.42], [0.86, 0.86, 0.52]));
  const markMat = flat(belly.clone().lerp(new THREE.Color('#d9b98a'), 0.45));
  for (const [x, y] of [[-0.14, 0.78], [0.14, 0.78], [-0.24, 0.58], [0, 0.56], [0.24, 0.58], [-0.12, 0.38], [0.12, 0.38]]) {
    const z = 0.42 + 0.312 * Math.sqrt(Math.max(0, 1 - (x / 0.516) ** 2 - ((y - 0.66) / 0.516) ** 2));
    body.add(mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 20, Math.PI), markMat, [x, y, z - 0.004], null, [-0.3, x * 0.9, Math.PI]));
  }
  // tail
  body.add(mesh(new THREE.ConeGeometry(0.22, 0.4, 24), toon(dark), [0, 0.22, -0.62], [1, 1, 0.5], [-2.2, 0, 0]));

  // wings (shoulder pivots)
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.74, 1.0, 0.02);
    const wing = new THREE.Group();
    wing.add(mesh(sphere(0.36), toon(dark), [0, -0.3, 0], [0.32, 1, 0.68]));
    wing.add(mesh(sphere(0.16), toon(dark, { weight: 0.8 }), [s * 0.01, -0.62, 0.05], [0.32, 0.7, 0.55]));
    pivot.add(wing);
    pivot.userData.side = s;
    body.add(pivot);
    rig.wings.push(pivot);
  }

  // feet
  const footMat = toon('#ffb84d', { weight: 0.7 });
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++)
    owl.add(mesh(sphere(0.07, 16, 12), footMat, [s * 0.26 + k * 0.085, 0.04, 0.55], [1, 0.62, 1.5]));

  /* head */
  const head = new THREE.Group();
  head.position.set(0, 1.22, 0.02);
  owl.add(head);
  rig.head = head;
  const headMat = toon(base);
  head.add(mesh(sphere(0.82), headMat, [0, 0.42, 0], [1.08, 0.95, 0.95]));

  // soft ear tufts (rounded, not horns)
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.5, 1.02, 0.0);
    pivot.rotation.z = -s * 0.55;
    pivot.add(mesh(sphere(0.16), headMat, [0, 0.12, 0], [0.62, 1.35, 0.5]));
    pivot.userData.side = s;
    head.add(pivot);
    rig.tufts.push(pivot);
  }

  // heart-shaped face disc
  const faceMat = toon(face, { weight: 0.55 });
  for (const s of [-1, 1]) head.add(mesh(sphere(0.37), faceMat, [s * 0.29, 0.43, 0.6], [1, 1.02, 0.42]));

  // anime eyes
  const white = toon('#ffffff', { weight: 0.8 });
  const iris = flat('#ffae3b');
  const irisDeep = flat('#e0781e');
  const pupilMat = flat('#1d1540');
  const shine = flat('#ffffff');
  const lidMat = toon(face, { weight: 0.8 });
  const happyMat = toon('#1d1540', { outline: false });
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.29, 0.45, 0.76);
    eye.rotation.y = s * 0.22;
    const open = new THREE.Group();
    open.add(mesh(sphere(0.235), white, [0, 0, 0], [1, 1.12, 0.42]));
    const pupil = new THREE.Group();
    pupil.position.z = 0.085;
    pupil.add(mesh(sphere(0.175, 32, 20), iris, [0, 0, 0], [1, 1.1, 0.3]));
    pupil.add(mesh(sphere(0.15, 32, 20), irisDeep, [0, -0.035, 0.01], [1, 0.75, 0.3]));
    pupil.add(mesh(sphere(0.118, 32, 20), pupilMat, [0, 0.005, 0.025], [1, 1.12, 0.3]));
    pupil.add(mesh(sphere(0.055, 16, 12), shine, [-0.06, 0.07, 0.06], [1, 1.1, 0.5]));
    pupil.add(mesh(sphere(0.026, 12, 10), shine, [0.06, -0.06, 0.06]));
    open.add(pupil);
    const lid = mesh(sphere(0.245), lidMat, [0, 0, 0.01], [1, 0.001, 0.46]);
    lid.visible = false;
    open.add(lid);
    eye.add(open);
    // ^ ^ happy eye
    const happy = mesh(new THREE.TorusGeometry(0.13, 0.032, 10, 24, Math.PI), happyMat, [0, -0.02, 0.1], [1, 0.9, 1]);
    happy.visible = false;
    eye.add(happy);
    head.add(eye);
    rig.eyes.push({ eye, open, pupil, lid, happy });
  }

  // blush
  const blush = flat('#ff8fb1', { transparent: true, opacity: 0.75 });
  for (const s of [-1, 1]) head.add(mesh(sphere(0.085, 20, 14), blush, [s * 0.5, 0.19, 0.66], [1.4, 0.75, 0.35], [0, s * 0.5, 0]));

  // beak + little mouth
  head.add(mesh(new THREE.ConeGeometry(0.075, 0.16, 20), toon('#ffb84d', { weight: 0.7 }), [0, 0.24, 0.84], null, [Math.PI - 0.45, 0, 0]));
  const mouth = mesh(sphere(0.05, 16, 12), flat('#7a2347'), [0, 0.13, 0.8], [1.1, 0.001, 0.5]);
  mouth.visible = false;
  head.add(mouth);
  rig.mouth = mouth;

  /* gear */
  const gold = toon('#ffd36e');
  if (acc.has('glasses')) {
    const frame = toon('#2b2263', { weight: 0.5 });
    for (const s of [-1, 1]) head.add(mesh(new THREE.TorusGeometry(0.27, 0.028, 12, 48), frame, [s * 0.3, 0.45, 0.86], null, [0, s * 0.22, 0]));
    head.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8), frame, [0, 0.49, 0.93], null, [0, 0, Math.PI / 2]));
    const glint = flat('#ffffff', { transparent: true, opacity: 0.55 });
    for (const s of [-1, 1]) head.add(mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 16, 0.9), glint, [s * 0.3, 0.45, 0.9], null, [0, s * 0.22, 1.9]));
  }
  if (acc.has('cap')) {
    head.add(mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.26, 32), toon('#2a2170'), [0, 1.14, -0.02], null, [-0.08, 0, 0]));
    head.add(mesh(new THREE.BoxGeometry(1.35, 0.07, 1.35), toon('#3b2f9a'), [0, 1.3, -0.04], null, [-0.08, Math.PI / 4, 0]));
    head.add(mesh(sphere(0.06, 16, 12), gold, [0, 1.36, -0.04]));
    head.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.45, 8), gold, [0.88, 1.08, 0.02]));
    head.add(mesh(new THREE.ConeGeometry(0.07, 0.17, 12), gold, [0.88, 0.83, 0.02]));
  }
  if (acc.has('headphones')) {
    const pink = toon('#ff5f9e');
    head.add(mesh(new THREE.TorusGeometry(0.93, 0.06, 14, 48, Math.PI), toon('#2b2450'), [0, 0.42, -0.04]));
    for (const s of [-1, 1]) {
      head.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 32), pink, [s * 0.88, 0.42, -0.04], null, [0, 0, Math.PI / 2]));
      head.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 32), flat('#ffd1e3'), [s * 0.99, 0.42, -0.04], null, [0, 0, Math.PI / 2]));
    }
  }
  if (acc.has('crown')) {
    const crown = new THREE.Group();
    crown.position.set(0, 1.16, -0.02);
    crown.rotation.z = 0.12;
    crown.add(mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 32, 1, true), toon('#ffd36e', { side: THREE.DoubleSide })));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      crown.add(mesh(sphere(0.06, 12, 10), gold, [Math.sin(a) * 0.37, 0.18, Math.cos(a) * 0.37]));
    }
    crown.add(mesh(sphere(0.06, 16, 12), toon('#ff5f9e'), [0, 0, 0.39]));
    head.add(crown);
  }
  if (acc.has('wizard')) {
    const hat = toon('#2a1f6e');
    const g = new THREE.Group();
    g.position.set(0, 1.06, -0.04);
    g.rotation.set(-0.1, 0, 0.12);
    g.add(mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.06, 40), hat));
    g.add(mesh(new THREE.ConeGeometry(0.55, 1.15, 32), hat, [0.06, 0.6, 0], null, [0, 0, -0.18]));
    g.add(mesh(new THREE.TorusGeometry(0.53, 0.05, 10, 40), gold, [0, 0.08, 0], null, [Math.PI / 2, 0, 0]));
    for (const [x, y, z] of [[0.12, 0.55, 0.37], [-0.2, 0.32, 0.44], [0.16, 0.85, 0.22]]) g.add(mesh(new THREE.OctahedronGeometry(0.06), gold, [x, y, z]));
    head.add(g);
  }
  if (acc.has('scarf')) {
    const red = toon('#ff6b6b');
    body.add(mesh(new THREE.TorusGeometry(0.62, 0.13, 18, 48), red, [0, 1.3, 0.02], [1, 1, 0.92], [Math.PI / 2 + 0.12, 0, 0]));
    body.add(mesh(new THREE.BoxGeometry(0.24, 0.5, 0.09), red, [0.32, 1.02, 0.66], null, [0.35, 0, 0.2]));
    for (const y of [0.92, 1.08]) body.add(mesh(new THREE.BoxGeometry(0.26, 0.045, 0.1), flat('#ffd8cf'), [0.31 + (1.02 - y) * 0.2, y, 0.69], null, [0.35, 0, 0.2]));
  }
  if (acc.has('astronaut')) {
    const glass = new THREE.MeshPhysicalMaterial({ color: '#d9f0ff', transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false });
    glass.userData.outlineParameters = outlineOf(0.8);
    head.add(mesh(sphere(1.12, 48, 32), glass, [0, 0.45, 0]));
    head.add(mesh(sphere(0.1, 16, 12), flat('#ffffff', { transparent: true, opacity: 0.8 }), [-0.55, 1.0, 0.75], [1, 1.8, 0.4], [0, 0, 0.6]));
    body.add(mesh(new THREE.TorusGeometry(0.8, 0.12, 16, 48), toon('#eef1fa'), [0, 1.08, 0.02], null, [Math.PI / 2, 0, 0]));
  }

  root.userData.rig = rig;
  return root;
}

/* expressions + pose, shared by live and still renders */
function pose(rig, p) {
  const { happy = 0, blink = 0, gazeX = 0, gazeY = 0, tilt = 0, wave = 0, waveT = 0, flap = 0, talk = 0, breathe = 0, tuft = 0 } = p;
  rig.head.rotation.set(gazeY * 0.22, gazeX * 0.55, tilt);
  rig.body.scale.set(1 + breathe * 0.012, 1 + breathe * 0.02, 1 + breathe * 0.012);
  for (const e of rig.eyes) {
    const isHappy = happy > 0.5;
    e.open.visible = !isHappy;
    e.happy.visible = isHappy;
    e.pupil.position.set(gazeX * 0.05, -gazeY * 0.045, 0.085);
    e.lid.visible = blink > 0.02;
    e.lid.scale.y = Math.max(0.001, blink * 1.12);
  }
  for (const w of rig.wings) {
    const s = w.userData.side;
    let z = s * (0.1 + flap);
    if (s === 1 && wave > 0) z = s * (0.1 + wave * (2.3 + Math.sin(waveT * 12) * 0.35));
    w.rotation.z = z;
    w.rotation.x = s === 1 ? -wave * 0.3 : 0;
  }
  for (const t of rig.tufts) t.rotation.z = -t.userData.side * (0.55 + tuft);
  rig.mouth.visible = talk > 0.05 || happy > 0.5;
  rig.mouth.scale.y = Math.max(0.001, happy > 0.5 ? 0.55 : talk * 0.9);
}

/* ---------------- floating island ---------------- */
export function buildIsland({ props = true } = {}) {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.35, 1.6, 9, 2), toon('#4b3aa8'));
  rock.position.y = -0.95;
  const pos = rock.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0.7) { pos.setX(i, pos.getX(i) * (0.9 + Math.sin(i * 7.1) * 0.08)); pos.setZ(i, pos.getZ(i) * (0.9 + Math.cos(i * 3.7) * 0.08)); }
  }
  rock.geometry.computeVertexNormals();
  g.add(rock);
  g.add(mesh(new THREE.CylinderGeometry(2.2, 2.15, 0.28, 40), toon('#7fe6b5'), [0, -0.14, 0]));
  g.add(mesh(new THREE.CylinderGeometry(2.24, 2.2, 0.08, 40), toon('#a6f5cf', { outline: false }), [0, -0.02, 0]));
  if (props) {
    [['#ff8fb1', 0.6], ['#7fd3ff', 0.52], ['#ffd36e', 0.58]].forEach(([c, w], i) =>
      g.add(mesh(new THREE.BoxGeometry(w, 0.14, 0.42), toon(c), [-1.35, 0.07 + i * 0.145, 0.35], null, [0, i * 0.25 - 0.2, 0])));
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.5, 8), toon('#241d4f'), [1.55, 0.75, -0.2]));
    const bulb = mesh(sphere(0.15, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffe08a' }), [1.55, 1.58, -0.2]);
    bulb.material.userData.outlineParameters = outlineOf(1);
    g.add(bulb);
    const light = new THREE.PointLight('#ffd36e', 3, 4);
    light.position.copy(bulb.position);
    g.add(light);
    for (const [x, z, s] of [[0.9, 0.9, 1], [-0.7, 1.2, 0.8], [1.2, -0.9, 0.9]]) {
      g.add(mesh(sphere(0.09 * s, 14, 10), toon('#ff9cc0', { weight: 0.6 }), [x, 0.08, z]));
      g.add(mesh(sphere(0.04 * s, 10, 8), flat('#fff4dc'), [x, 0.15 * s, z]));
    }
  }
  return g;
}

function lights(scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#b8a8ff', 1.5));
  const key = new THREE.DirectionalLight('#fff4e6', 1.9);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#c9bbff', 1.6);
  rim.position.set(3, 3, -5);
  scene.add(rim);
}

/* ---------------- live stage ---------------- */
export function createStage(container, opts = {}) {
  const {
    owl: owlOpts = {}, island = true, anchor = () => ({ x: 0.5, y: 0.5 }),
    fov = 30, distance = 11, scale = 1, drag = false, onPoke
  } = opts;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  const effect = new OutlineEffect(renderer, { defaultThickness: 0.004, defaultColor: INK });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  camera.position.set(0, 1.4, distance);
  camera.lookAt(0, 1.4, 0);
  lights(scene);

  const world = new THREE.Group();
  scene.add(world);
  let isle = null;
  if (island) { isle = buildIsland(); world.add(isle); }

  let owl, rig;
  function setOwl(o) {
    if (owl) { world.remove(owl); dispose(owl); }
    owl = buildOwl(o);
    rig = owl.userData.rig;
    world.add(owl);
  }
  setOwl(owlOpts);

  let w = 1, h = 1;
  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const a = anchor(w, h);
    const visH = 2 * Math.tan((fov * Math.PI) / 360) * distance;
    const visW = visH * camera.aspect;
    const s = typeof scale === 'function' ? scale(w, h) : scale;
    world.scale.setScalar(s);
    world.position.set((a.x - 0.5) * visW, 1.4 - (a.y - 0.5) * visH - 1.2 * s, 0);
  }
  new ResizeObserver(layout).observe(container);
  layout();

  /* input */
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const headPos = new THREE.Vector3();
  let gaze = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, lastMove = 0, hovering = false;
  function owlHit(e) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(owl, true).length > 0;
  }
  addEventListener('pointermove', e => {
    headPos.set(0, 1.65, 0); owl.localToWorld(headPos); headPos.project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    const sx = r.left + (headPos.x + 1) / 2 * r.width, sy = r.top + (1 - headPos.y) / 2 * r.height;
    gaze = {
      x: Math.max(-1, Math.min(1, ((e.clientX - sx) / Math.max(innerWidth, 1)) * 2.4)),
      y: Math.max(-1, Math.min(1, ((e.clientY - sy) / Math.max(innerHeight, 1)) * 2.4))
    };
    lastMove = performance.now();
    if (!dragging && e.target === renderer.domElement) {
      hovering = owlHit(e);
      renderer.domElement.style.cursor = hovering ? 'pointer' : (drag ? 'grab' : '');
    } else if (e.target !== renderer.domElement) hovering = false;
  }, { passive: true });

  let dragging = false, dragX = 0, spin = 0, spinV = 0, moved = 0;
  renderer.domElement.addEventListener('pointerdown', e => {
    moved = 0;
    if (drag) { dragging = true; dragX = e.clientX; renderer.domElement.setPointerCapture(e.pointerId); }
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!dragging) return;
    const d = e.clientX - dragX; dragX = e.clientX; moved += Math.abs(d);
    spinV = d * 0.012; spin += spinV;
  });
  renderer.domElement.addEventListener('pointerup', e => {
    dragging = false;
    if (moved < 6 && owlHit(e)) poke();
  });
  renderer.domElement.addEventListener('pointerleave', () => { hovering = false; });

  /* behaviour state */
  let hopT = -1, thinking = false, talkT = 0;
  let blinkT = 1.2, blinkPhase = -1;
  let waveT = 0.4, happyT = 0, tiltTarget = 0, tilt = 0, idleT = 3, wanderT = 0, wander = { x: 0, y: 0 };
  function poke() { hopT = 0; happyT = 1.4; waveT = 0; onPoke && onPoke(); }

  let visible = true, raf = 0, last = performance.now(), t = 0;
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(container);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;

    // idle behaviours: wave hello, curious tilt, smile, glance around
    idleT -= dt;
    if (idleT <= 0 && !reduce) {
      const r = Math.random();
      if (r < 0.3) waveT = 0;
      else if (r < 0.6) tiltTarget = (Math.random() < 0.5 ? -1 : 1) * 0.22;
      else if (r < 0.8) happyT = 1.1;
      else { wander = { x: (Math.random() - 0.5) * 1.4, y: (Math.random() - 0.5) * 0.6 }; wanderT = 1.6; }
      idleT = 3 + Math.random() * 3.5;
    }
    if (Math.random() < dt * 0.4) tiltTarget = 0;
    tilt += (tiltTarget + (thinking ? Math.sin(t * 1.6) * 0.18 : 0) - tilt) * Math.min(1, dt * 4);

    const idleLook = performance.now() - lastMove > 2500;
    wanderT -= dt;
    const tgt = wanderT > 0 ? wander : idleLook ? { x: Math.sin(t * 0.4) * 0.25, y: 0.05 } : gaze;
    cur.x += (tgt.x - cur.x) * Math.min(1, dt * 5);
    cur.y += (tgt.y - cur.y) * Math.min(1, dt * 5);

    if (!dragging) { spinV *= 0.92; spin += spinV; if (drag) spin *= 0.985; }

    // blink (sometimes double)
    blinkT -= dt;
    if (blinkT <= 0 && blinkPhase < 0) { blinkPhase = 0; blinkT = Math.random() < 0.2 ? 0.25 : 2 + Math.random() * 3; }
    let blink = 0;
    if (blinkPhase >= 0) { blinkPhase += dt / 0.14; blink = Math.sin(Math.min(1, blinkPhase) * Math.PI); if (blinkPhase >= 1) blinkPhase = -1; }

    // wave hello
    let wave = 0;
    if (waveT >= 0) {
      waveT += dt;
      const d = 1.6;
      wave = waveT < 0.25 ? waveT / 0.25 : waveT > d - 0.3 ? Math.max(0, (d - waveT) / 0.3) : 1;
      if (waveT >= d) waveT = -1;
    }
    happyT -= dt;
    talkT -= dt;

    const o = rig.owl;
    o.position.y = reduce ? 0 : Math.sin(t * 1.5) * 0.03;
    o.scale.set(1, 1, 1);
    let flap = thinking ? (Math.sin(t * 3) * 0.5 + 0.5) * 0.18 : 0;
    if (hopT >= 0) {
      hopT += dt / 0.62;
      const k = Math.min(1, hopT);
      o.position.y += Math.sin(k * Math.PI) * 0.6;
      const sq = Math.sin(k * Math.PI * 2) * 0.07;
      o.scale.set(1 - sq, 1 + sq, 1 - sq);
      flap = Math.sin(k * Math.PI * 3) ** 2 * 1.0;
      if (hopT >= 1) hopT = -1;
    }
    owl.rotation.y = spin + cur.x * 0.25;

    const smiling = happyT > 0 || hovering;
    pose(rig, {
      happy: smiling ? 1 : 0,
      blink: smiling ? 0 : blink,
      gazeX: cur.x, gazeY: cur.y,
      tilt,
      wave, waveT,
      flap,
      talk: talkT > 0 ? Math.abs(Math.sin(t * 13)) : 0,
      breathe: reduce ? 0 : Math.sin(t * 2.2),
      tuft: Math.sin(t * 3.1) * 0.05 + (hopT >= 0 ? 0.25 : 0)
    });

    if (isle && !reduce) { isle.position.y = Math.sin(t * 1.1) * 0.06; isle.rotation.y = Math.sin(t * 0.3) * 0.05; }

    setOutlinePx(h);
    effect.render(scene, camera);
    if (visible) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    poke,
    setOwl,
    wave() { waveT = 0; },
    setThinking(v) { thinking = v; },
    talk(sec = 1.2) { talkT = sec; happyT = 0; },
    smile(sec = 1.2) { happyT = sec; },
    canvas: renderer.domElement
  };
}

function dispose(obj) {
  obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
}

/* ---------------- still renders (PFPs, stickers, cards) ---------------- */
let shot;
export function renderOwlImage(o = {}, { size = 512, bg = null, rotY = 0, island = false, zoom = 1, y = 0, happy = false, wave = 0, gazeX = 0, gazeY = 0, tilt = 0 } = {}) {
  if (!shot) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const effect = new OutlineEffect(renderer, { defaultThickness: 0.004, defaultColor: INK });
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    lights(scene);
    shot = { renderer, effect, scene, camera };
  }
  const { renderer, effect, scene, camera } = shot;
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  scene.background = bg ? new THREE.Color(bg) : null;
  const holder = new THREE.Group();
  const owl = buildOwl(o);
  owl.rotation.y = rotY;
  pose(owl.userData.rig, { happy: happy ? 1 : 0, wave, waveT: 0.13, gazeX, gazeY, tilt });
  holder.add(owl);
  if (island) holder.add(buildIsland({ props: false }));
  scene.add(holder);
  const tall = (o.acc || []).includes('wizard');
  const dist = (tall ? 8.6 : 7.6) / zoom;
  camera.position.set(0, 1.35 + y, dist);
  camera.lookAt(0, (tall ? 1.45 : 1.25) + y, 0);
  setOutlinePx(size);
  effect.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(holder);
  dispose(holder);
  return url;
}

export function downloadOwl(o, { name = 'owly', sticker = false, size = 1024 } = {}) {
  const url = renderOwlImage(o, { size, bg: sticker ? null : o.bg, gazeX: 0.05, gazeY: 0.1 });
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}${sticker ? '-sticker' : ''}.png`;
  document.body.appendChild(a); a.click(); a.remove();
}
