// Owly in real-time 3D: toon-shaded, outlined, built from primitives (no model files).
import * as THREE from 'three';
import { OutlineEffect } from './vendor/OutlineEffect.js';

const INK = [0.07, 0.055, 0.18];
// Outline thickness is set in screen pixels: OUTLINE.k is refreshed before each render.
const OUTLINE = { k: 1 };
function setOutlinePx(heightPx) {
  const px = Math.max(2.6, heightPx * 0.0085);
  OUTLINE.k = (px * 2) / heightPx;
}
const outlineOf = (weight = 1, visible = true) => ({ visible, color: INK, get thickness() { return weight * OUTLINE.k; } });
let grad;
function gradientMap() {
  if (grad) return grad;
  grad = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  return grad;
}
function toon(color, { outline = true, thick, ...extra } = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...extra });
  m.userData.outlineParameters = outlineOf((thick ?? 0.0045) / 0.0045, outline !== false);
  return m;
}
const flat = (color, extra = {}) => {
  const m = new THREE.MeshBasicMaterial({ color, ...extra });
  m.userData.outlineParameters = { visible: false };
  return m;
};
const sphere = (r = 1, w = 40, h = 28) => new THREE.SphereGeometry(r, w, h);
const mesh = (g, m, p, s, r) => {
  const o = new THREE.Mesh(g, m);
  if (p) o.position.set(...p);
  if (s) o.scale.set(...s);
  if (r) o.rotation.set(...r);
  return o;
};

/* ---------------- characters ---------------- */
export const PRESETS = [
  { id: 'professor', name: 'Professor Owly', tag: 'Has read every block on Elysium.', body: '#6c5ce7', acc: ['glasses', 'cap'], bg: '#ffe3a3' },
  { id: 'dj', name: 'DJ Owly', tag: 'Spins hoots until sunrise.', body: '#ff8fb1', acc: ['headphones'], bg: '#c9c3ff' },
  { id: 'king', name: 'King Owly', tag: 'Rules the parliament. Kindly.', body: '#3d3d72', acc: ['crown'], bg: '#ffc6d8' },
  { id: 'cozy', name: 'Cozy Owly', tag: 'Always cold, always cute.', body: '#2f86ff', acc: ['scarf'], bg: '#bfe6ff' },
  { id: 'astro', name: 'Astro Owly', tag: 'First owl to orbit Elysium.', body: '#47c79b', acc: ['astronaut'], bg: '#1b1640' },
  { id: 'wizard', name: 'Wizard Owly', tag: 'Casts gas-free spells.', body: '#4b3aa8', acc: ['wizard'], bg: '#b9f3da' },
  { id: 'classic', name: 'Owly', tag: 'The original tiny genius.', body: '#6c5ce7', acc: ['glasses'], bg: '#c9c3ff' },
  { id: 'night', name: 'Night Owly', tag: 'Ships while you sleep.', body: '#b08968', acc: [], bg: '#2a2170' }
];
export const GEAR = ['glasses', 'cap', 'headphones', 'crown', 'scarf', 'astronaut', 'wizard'];
export const FEATHERS = ['#6c5ce7', '#2f86ff', '#47c79b', '#ff8fb1', '#ff9f43', '#3d3d72', '#b08968', '#e8e4f8'];
export const SKIES = ['#c9c3ff', '#ffe3a3', '#b9f3da', '#ffc6d8', '#bfe6ff', '#1b1640', '#ff9f8a', '#ffffff'];

export function buildOwl(o = {}) {
  const body = new THREE.Color(o.body || '#6c5ce7');
  const dark = body.clone().multiplyScalar(0.7);
  const belly = new THREE.Color(o.belly || '#fff1cf');
  const acc = new Set(Array.isArray(o.acc) ? o.acc : o.acc ? [o.acc] : []);

  const root = new THREE.Group();
  const owl = new THREE.Group();
  root.add(owl);
  const parts = { owl, pupils: [], lids: [], wings: [] };

  const bodyMat = toon(body);
  owl.add(mesh(sphere(1), bodyMat, [0, 1.12, 0], [1, 1.12, 0.95]));
  owl.add(mesh(sphere(0.75), toon(belly), [0, 0.85, 0.62], [0.85, 0.95, 0.55]));

  // belly feather marks
  const markMat = flat(belly.clone().multiplyScalar(0.78));
  const bz = (x, y) => 0.62 + 0.4125 * Math.sqrt(Math.max(0, 1 - (x / 0.6375) ** 2 - ((y - 0.85) / 0.7125) ** 2));
  for (const [x, y] of [[-0.15, 0.98], [0.15, 0.98], [-0.27, 0.74], [0, 0.72], [0.27, 0.74], [-0.15, 0.5], [0.15, 0.5]]) {
    const m = mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 20, Math.PI), markMat, [x, y, bz(x, y) - 0.01], null, [-0.25, x * 0.8, Math.PI]);
    owl.add(m);
  }

  // ear tufts
  for (const s of [-1, 1]) owl.add(mesh(new THREE.ConeGeometry(0.2, 0.55, 20), bodyMat, [s * 0.6, 2.18, -0.05], null, [0, 0, -s * 0.5]));

  // eyes
  const white = toon('#ffffff');
  const iris = toon('#ffb43b', { outline: false });
  const ink = flat('#120e2e');
  const shine = flat('#ffffff');
  const lidMat = toon(body);
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.36, 1.5, 0.8);
    eye.rotation.y = s * 0.3;
    eye.add(mesh(sphere(0.34), white, [0, 0, 0], [1, 1, 0.45]));
    const pupil = new THREE.Group();
    pupil.position.z = 0.135;
    pupil.add(mesh(sphere(0.21, 32, 20), iris, [0, 0, 0], [1, 1, 0.3]));
    pupil.add(mesh(sphere(0.115, 24, 16), ink, [0, 0, 0.04], [1, 1, 0.3]));
    pupil.add(mesh(sphere(0.045, 16, 12), shine, [-0.07, 0.07, 0.08]));
    eye.add(pupil);
    const lid = mesh(sphere(0.36), lidMat, [0, 0, 0.005], [1, 0.001, 0.5]);
    lid.visible = false;
    eye.add(lid);
    owl.add(eye);
    parts.pupils.push(pupil);
    parts.lids.push(lid);
  }

  // beak
  owl.add(mesh(new THREE.ConeGeometry(0.11, 0.3, 20), toon('#ffb43b'), [0, 1.2, 0.99], null, [Math.PI - 0.5, 0, 0]));

  // wings
  const wingMat = toon(dark);
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.9, 1.42, 0.05);
    pivot.add(mesh(sphere(0.5), wingMat, [0, -0.45, 0], [0.32, 1, 0.75]));
    pivot.userData.side = s;
    pivot.rotation.z = s * 0.12;
    owl.add(pivot);
    parts.wings.push(pivot);
  }

  // feet
  const footMat = toon('#ffb43b', { thick: 0.003 });
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++)
    owl.add(mesh(sphere(0.085, 16, 12), footMat, [s * 0.3 + k * 0.1, 0.05, 0.6], [1, 0.6, 1.5]));

  /* --- gear --- */
  const gold = toon('#ffd36e');
  if (acc.has('glasses')) {
    const frame = toon('#241d4f', { thick: 0.002 });
    for (const s of [-1, 1]) owl.add(mesh(new THREE.TorusGeometry(0.37, 0.04, 12, 48), frame, [s * 0.38, 1.5, 0.98], null, [0, s * 0.3, 0]));
    owl.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), frame, [0, 1.53, 1.06], null, [0, 0, Math.PI / 2]));
  }
  if (acc.has('cap')) {
    const navy = toon('#2a2170');
    owl.add(mesh(new THREE.CylinderGeometry(0.58, 0.6, 0.3, 32), navy, [0, 2.17, 0]));
    owl.add(mesh(new THREE.BoxGeometry(1.55, 0.08, 1.55), toon('#3b2f9a'), [0, 2.36, 0], null, [0, Math.PI / 4, 0]));
    owl.add(mesh(sphere(0.07, 16, 12), gold, [0, 2.42, 0]));
    owl.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), gold, [1.0, 2.12, 0.05]));
    owl.add(mesh(new THREE.ConeGeometry(0.08, 0.2, 12), gold, [1.0, 1.82, 0.05]));
  }
  if (acc.has('headphones')) {
    const pink = toon('#ff5f9e');
    owl.add(mesh(new THREE.TorusGeometry(1.06, 0.07, 14, 48, Math.PI), toon('#2b2450'), [0, 1.42, 0]));
    for (const s of [-1, 1]) {
      owl.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 32), pink, [s * 1.0, 1.42, 0], null, [0, 0, Math.PI / 2]));
      owl.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32), toon('#2b2450', { outline: false }), [s * 1.12, 1.42, 0], null, [0, 0, Math.PI / 2]));
    }
  }
  if (acc.has('crown')) {
    const crown = new THREE.Group();
    crown.position.y = 2.2;
    crown.add(mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.26, 32, 1, true), toon('#ffd36e', { side: THREE.DoubleSide })));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      crown.add(mesh(new THREE.ConeGeometry(0.09, 0.26, 12), gold, [Math.sin(a) * 0.42, 0.25, Math.cos(a) * 0.42]));
    }
    crown.add(mesh(sphere(0.07, 16, 12), toon('#ff5f9e'), [0, 0, 0.45]));
    owl.add(crown);
  }
  if (acc.has('scarf')) {
    const red = toon('#ff5a5a');
    owl.add(mesh(new THREE.TorusGeometry(0.88, 0.15, 18, 48), red, [0, 1.02, 0], [1, 1, 1], [Math.PI / 2 + 0.08, 0, 0]));
    owl.add(mesh(new THREE.BoxGeometry(0.28, 0.62, 0.1), red, [0.42, 0.72, 0.98], null, [0.15, 0, 0.18]));
    for (const y of [0.55, 0.75]) owl.add(mesh(new THREE.BoxGeometry(0.3, 0.05, 0.11), flat('#ffd0c4'), [0.43 - (y - 0.72) * 0.18, y, 1.0], null, [0.15, 0, 0.18]));
  }
  if (acc.has('wizard')) {
    const hat = toon('#2a1f6e');
    owl.add(mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.07, 40), hat, [0, 2.13, 0], null, [0.08, 0, 0]));
    const cone = mesh(new THREE.ConeGeometry(0.62, 1.3, 32), hat, [0.05, 2.78, -0.05], null, [0.05, 0, -0.12]);
    owl.add(cone);
    owl.add(mesh(new THREE.TorusGeometry(0.6, 0.06, 10, 40), gold, [0, 2.2, 0], null, [Math.PI / 2 + 0.08, 0, 0]));
    for (const [x, y, z] of [[0.15, 2.7, 0.42], [-0.18, 2.45, 0.5], [0.1, 3.05, 0.25]])
      owl.add(mesh(new THREE.OctahedronGeometry(0.07), gold, [x, y, z]));
  }
  if (acc.has('astronaut')) {
    const glass = new THREE.MeshPhysicalMaterial({ color: '#cfeaff', transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false });
    glass.userData.outlineParameters = outlineOf(1);
    owl.add(mesh(sphere(1.62, 48, 32), glass, [0, 1.3, 0]));
    owl.add(mesh(new THREE.TorusGeometry(1.15, 0.16, 16, 48), toon('#e9edf7'), [0, 0.12, 0], null, [Math.PI / 2, 0, 0]));
    owl.add(mesh(sphere(0.12, 16, 12), flat('#ffffff', { transparent: true, opacity: 0.85 }), [-0.75, 2.1, 1.1], [1, 1.6, 0.4], [0, 0, 0.6]));
  }

  root.userData.parts = parts;
  return root;
}

/* ---------------- floating island ---------------- */
export function buildIsland({ props = true } = {}) {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.35, 1.6, 9, 2), toon('#4b3aa8'));
  rock.position.y = -0.95;
  const pos = rock.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0.7) { pos.setX(i, pos.getX(i) * (0.9 + Math.sin(i * 7.1) * 0.08)); pos.setZ(i, pos.getZ(i) * (0.9 + Math.cos(i * 3.7) * 0.08)); }
  }
  rock.geometry.computeVertexNormals();
  g.add(rock);
  g.add(mesh(new THREE.CylinderGeometry(2.2, 2.15, 0.28, 40), toon('#7fe6b5'), [0, -0.14, 0]));
  g.add(mesh(new THREE.CylinderGeometry(2.24, 2.2, 0.08, 40), toon('#a6f5cf', { outline: false }), [0, -0.02, 0]));
  if (props) {
    const books = [['#ff8fb1', 0.6], ['#7fd3ff', 0.52], ['#ffd36e', 0.58]];
    books.forEach(([c, w], i) => g.add(mesh(new THREE.BoxGeometry(w, 0.14, 0.42), toon(c), [-1.35, 0.07 + i * 0.145, 0.35], null, [0, i * 0.25 - 0.2, 0])));
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.5, 8), toon('#241d4f'), [1.55, 0.75, -0.2]));
    const bulb = mesh(sphere(0.15, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffe08a' }), [1.55, 1.58, -0.2]);
    bulb.material.userData.outlineParameters = outlineOf(1);
    g.add(bulb);
    const light = new THREE.PointLight('#ffd36e', 3, 4);
    light.position.copy(bulb.position);
    g.add(light);
    for (const [x, z, s] of [[0.9, 0.9, 1], [-0.7, 1.2, 0.8], [1.2, -0.9, 0.9]])
      g.add(mesh(new THREE.ConeGeometry(0.08 * s, 0.22 * s, 6), toon('#47c79b', { thick: 0.003 }), [x, 0.1, z]));
  }
  return g;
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
  const effect = new OutlineEffect(renderer, { defaultThickness: 0.0045, defaultColor: INK });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  camera.position.set(0, 1.4, distance);
  camera.lookAt(0, 1.4, 0);
  scene.add(new THREE.AmbientLight('#ffffff', 1.25));
  const sun = new THREE.DirectionalLight('#fff6e6', 2.4);
  sun.position.set(-3, 6, 5);
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#a99bff', 1.2);
  rim.position.set(4, 2, -4);
  scene.add(rim);

  const world = new THREE.Group();
  scene.add(world);
  let isle = null;
  if (island) { isle = buildIsland(); world.add(isle); }

  let owl, parts;
  function setOwl(o) {
    if (owl) { world.remove(owl); dispose(owl); }
    owl = buildOwl(o);
    parts = owl.userData.parts;
    world.add(owl);
  }
  setOwl(owlOpts);

  // layout: place the world at a screen anchor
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

  // pointer / gaze / poke
  const pointer = new THREE.Vector2(0, 0);
  let gaze = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const ray = new THREE.Raycaster();
  const head = new THREE.Vector3();
  function owlHit(e) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(owl, true).length > 0;
  }
  addEventListener('pointermove', e => {
    head.set(0, 1.5, 0); owl.localToWorld(head); head.project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    const sx = r.left + (head.x + 1) / 2 * r.width, sy = r.top + (1 - head.y) / 2 * r.height;
    const dx = (e.clientX - sx) / Math.max(innerWidth, 1), dy = (e.clientY - sy) / Math.max(innerHeight, 1);
    gaze = { x: Math.max(-1, Math.min(1, dx * 2.2)), y: Math.max(-1, Math.min(1, dy * 2.2)) };
    if (!dragging && e.target === renderer.domElement) renderer.domElement.style.cursor = owlHit(e) ? 'pointer' : (drag ? 'grab' : '');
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

  let hopT = -1, thinking = false, blinkT = 1.5 + Math.random() * 2, blinkPhase = -1, talkT = -1;
  function poke() { hopT = 0; onPoke && onPoke(); }

  // render loop, paused when off-screen
  let visible = true, raf = 0, last = performance.now(), t = 0;
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(container);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    cur.x += (gaze.x - cur.x) * Math.min(1, dt * 6);
    cur.y += (gaze.y - cur.y) * Math.min(1, dt * 6);
    if (!dragging) { spinV *= 0.92; spin += spinV; if (drag) spin *= 0.985; }

    const o = parts.owl;
    o.position.y = reduce ? 0 : Math.sin(t * 1.6) * 0.04;
    owl.rotation.y = spin + cur.x * 0.45 + (thinking ? Math.sin(t * 2) * 0.15 : 0);
    o.rotation.x = cur.y * 0.12;
    o.rotation.z = thinking ? Math.sin(t * 1.3) * 0.12 : -cur.x * 0.05;
    for (const p of parts.pupils) p.position.set(cur.x * 0.09, -cur.y * 0.08, 0.135);
    if (isle && !reduce) { isle.position.y = Math.sin(t * 1.1) * 0.06; isle.rotation.y = Math.sin(t * 0.3) * 0.05; }

    // blink
    blinkT -= dt;
    if (blinkT <= 0 && blinkPhase < 0) { blinkPhase = 0; blinkT = 2 + Math.random() * 3.5; }
    let lid = 0;
    if (blinkPhase >= 0) { blinkPhase += dt / 0.16; lid = Math.sin(Math.min(1, blinkPhase) * Math.PI); if (blinkPhase >= 1) blinkPhase = -1; }
    for (const l of parts.lids) { l.visible = lid > 0.02; l.scale.y = Math.max(0.001, lid); }

    // hop + flap
    let flap = thinking ? (Math.sin(t * 3) * 0.5 + 0.5) * 0.25 : 0;
    o.scale.set(1, 1, 1);
    if (hopT >= 0) {
      hopT += dt / 0.6;
      const k = Math.min(1, hopT);
      o.position.y += Math.sin(k * Math.PI) * 0.7;
      const sq = Math.sin(k * Math.PI * 2) * 0.06;
      o.scale.set(1 - sq, 1 + sq, 1 - sq);
      flap = Math.sin(k * Math.PI * 3) ** 2 * 1.1;
      if (hopT >= 1) hopT = -1;
    }
    if (talkT >= 0) { talkT -= dt; flap = Math.max(flap, (Math.sin(t * 14) * 0.5 + 0.5) * 0.35); }
    for (const wg of parts.wings) wg.rotation.z = wg.userData.side * (0.12 + flap);

    setOutlinePx(h);
    effect.render(scene, camera);
    if (visible) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    poke,
    setOwl,
    setThinking(v) { thinking = v; },
    talk(sec = 1.2) { talkT = sec; },
    canvas: renderer.domElement
  };
}

function dispose(obj) {
  obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
}

/* ---------------- still renders (PFPs, stickers, cards) ---------------- */
let shot;
export function renderOwlImage(o = {}, { size = 512, bg = null, rotY = 0, island = false, zoom = 1, y = 0 } = {}) {
  if (!shot) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const effect = new OutlineEffect(renderer, { defaultThickness: 0.0045, defaultColor: INK });
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    scene.add(new THREE.AmbientLight('#ffffff', 1.25));
    const sun = new THREE.DirectionalLight('#fff6e6', 2.4); sun.position.set(-3, 6, 5); scene.add(sun);
    const rim = new THREE.DirectionalLight('#a99bff', 1.2); rim.position.set(4, 2, -4); scene.add(rim);
    shot = { renderer, effect, scene, camera };
  }
  const { renderer, effect, scene, camera } = shot;
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  scene.background = bg ? new THREE.Color(bg) : null;
  const holder = new THREE.Group();
  const owl = buildOwl(o);
  owl.rotation.y = rotY;
  holder.add(owl);
  if (island) holder.add(buildIsland({ props: false }));
  scene.add(holder);
  const hasHat = (o.acc || []).some(a => a === 'wizard' || a === 'astronaut');
  const dist = (hasHat ? 9.2 : 8.2) / zoom;
  camera.position.set(0, 1.35 + y, dist);
  camera.lookAt(0, (hasHat ? 1.4 : 1.25) + y, 0);
  setOutlinePx(size);
  effect.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(holder);
  dispose(holder);
  return url;
}

export function downloadOwl(o, { name = 'owly', sticker = false, size = 1024 } = {}) {
  const url = renderOwlImage(o, { size, bg: sticker ? null : o.bg });
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}${sticker ? '-sticker' : ''}.png`;
  document.body.appendChild(a); a.click(); a.remove();
}
