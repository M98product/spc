// Owly: a stylised-realistic 3D owl (think animated feature film, not flat toon).
// Procedural feather / iris / bark textures, physically based materials with sheen,
// real eyeballs with upper + lower lids, soft shadows and studio lighting.
// No model files: everything is generated in code.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

/* ------------------------------------------------------------------ */
/* procedural textures                                                 */
/* ------------------------------------------------------------------ */
const texCache = new Map();
const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const css = c => '#' + c.getHexString();

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}
function asTexture(c, { repeat = [1, 1], color = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Overlapping contour feathers, tileable. Returns { map, bump }.
function featherTextures(hex, { cols = 16, rows = 12, belly = false } = {}) {
  const key = `f${hex}${cols}${rows}${belly}`;
  if (texCache.has(key)) return texCache.get(key);
  const S = 512;
  const [c, g] = canvas(S);
  const [cb, b] = canvas(S);
  const base = new THREE.Color(hex);
  g.fillStyle = css(base.clone().multiplyScalar(0.86)); g.fillRect(0, 0, S, S);
  b.fillStyle = '#202020'; b.fillRect(0, 0, S, S);
  const cw = S / cols, rh = S / rows;
  const bar = base.clone().lerp(new THREE.Color('#7a5a3a'), 0.55);

  const feathers = [];
  for (let r = rows; r >= -1; r--) for (let k = -1; k <= cols; k++) {
    feathers.push({
      x: (k + (r % 2 ? 0.5 : 0) + (rand() - 0.5) * 0.18) * cw,
      y: (r + (rand() - 0.5) * 0.15) * rh,
      w: cw * (1.05 + rand() * 0.15),
      h: rh * (1.55 + rand() * 0.2),
      l: (rand() - 0.5) * 0.05,
      bar: rand() < 0.85
    });
  }
  for (const f of feathers) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
    const x = f.x + ox, y = f.y + oy;
    if (x < -cw * 2 || x > S + cw * 2 || y < -rh * 2 || y > S + rh * 2) continue;
    const path = () => {
      g.beginPath();
      g.moveTo(x - f.w / 2, y);
      g.bezierCurveTo(x - f.w / 2, y + f.h * 0.72, x - f.w * 0.22, y + f.h, x, y + f.h);
      g.bezierCurveTo(x + f.w * 0.22, y + f.h, x + f.w / 2, y + f.h * 0.72, x + f.w / 2, y);
      g.closePath();
    };
    const col = base.clone().offsetHSL(0, 0, f.l);
    const grd = g.createLinearGradient(0, y, 0, y + f.h);
    grd.addColorStop(0, css(col.clone().multiplyScalar(0.88)));
    grd.addColorStop(0.65, css(col));
    grd.addColorStop(1, css(col.clone().offsetHSL(0, -0.03, 0.04)));
    path(); g.fillStyle = grd; g.fill();
    // barbs
    g.save(); path(); g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
    for (let i = -6; i <= 6; i++) {
      g.beginPath(); g.moveTo(x, y + f.h * 0.15 + Math.abs(i) * 2);
      g.lineTo(x + i * f.w * 0.09, y + f.h * 0.95); g.stroke();
    }
    if (belly && f.bar) { // soft chevron barring like a real owl's chest
      g.strokeStyle = css(bar); g.globalAlpha = 0.32; g.lineWidth = Math.max(2, f.w * 0.08); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - f.w * 0.22, y + f.h * 0.66); g.lineTo(x, y + f.h * 0.8); g.lineTo(x + f.w * 0.22, y + f.h * 0.66); g.stroke();
      g.globalAlpha = 1;
    }
    g.restore();
    // shaft
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y + f.h * 0.2); g.lineTo(x, y + f.h * 0.92); g.stroke();
    // edge shading
    path(); g.strokeStyle = 'rgba(20,10,40,0.07)'; g.lineWidth = 1; g.stroke();

    // bump: each feather rises toward its tip
    b.beginPath();
    b.moveTo(x - f.w / 2, y);
    b.bezierCurveTo(x - f.w / 2, y + f.h * 0.72, x - f.w * 0.22, y + f.h, x, y + f.h);
    b.bezierCurveTo(x + f.w * 0.22, y + f.h, x + f.w / 2, y + f.h * 0.72, x + f.w / 2, y);
    b.closePath();
    const bg = b.createLinearGradient(0, y, 0, y + f.h);
    bg.addColorStop(0, '#606060'); bg.addColorStop(0.85, '#b0b0b0'); bg.addColorStop(1, '#909090');
    b.fillStyle = bg; b.fill();
  }
  const out = { map: asTexture(c), bump: asTexture(cb, { color: false }) };
  texCache.set(key, out);
  return out;
}

function irisTexture() {
  if (texCache.has('iris')) return texCache.get('iris');
  const S = 256, [c, g] = canvas(S), m = S / 2;
  const rg = g.createRadialGradient(m, m, 0, m, m, m);
  rg.addColorStop(0, '#050308'); rg.addColorStop(0.46, '#07040a');
  rg.addColorStop(0.5, '#7a3308'); rg.addColorStop(0.5, '#e8901c');
  rg.addColorStop(0.78, '#ffbe3d'); rg.addColorStop(0.9, '#c8701a'); rg.addColorStop(0.97, '#2a1406'); rg.addColorStop(1, '#2a1406');
  g.fillStyle = rg; g.fillRect(0, 0, S, S);
  // radial fibres
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2, r0 = m * (0.45 + rand() * 0.06), r1 = m * (0.62 + rand() * 0.3);
    g.strokeStyle = rand() < 0.5 ? `rgba(255,230,150,${0.08 + rand() * 0.18})` : `rgba(90,30,0,${0.08 + rand() * 0.2})`;
    g.lineWidth = 0.6 + rand() * 1.2;
    g.beginPath(); g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0);
    g.lineTo(m + Math.cos(a + (rand() - 0.5) * 0.08) * r1, m + Math.sin(a + (rand() - 0.5) * 0.08) * r1); g.stroke();
  }
  // collarette
  g.strokeStyle = 'rgba(120,50,5,0.5)'; g.lineWidth = 3;
  g.beginPath(); g.arc(m, m, m * 0.55, 0, 7); g.stroke();
  // the upper lid casts a soft shadow on the top of the iris
  const lid = g.createLinearGradient(0, 0, 0, S * 0.55);
  lid.addColorStop(0, 'rgba(30,10,0,0.55)'); lid.addColorStop(1, 'rgba(30,10,0,0)');
  g.fillStyle = lid; g.fillRect(0, 0, S, S * 0.55);
  // warm light bouncing into the bottom of the iris
  const bounce = g.createRadialGradient(m, S * 0.82, 0, m, S * 0.82, m * 0.7);
  bounce.addColorStop(0, 'rgba(255,220,120,0.45)'); bounce.addColorStop(1, 'rgba(255,220,120,0)');
  g.fillStyle = bounce; g.fillRect(0, 0, S, S);
  const t = asTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  texCache.set('iris', t);
  return t;
}

function glowTexture() {
  if (texCache.has('glow')) return texCache.get('glow');
  const S = 128, [c, g] = canvas(S), m = S / 2;
  const rg = g.createRadialGradient(m, m, 0, m, m, m);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.95)');
  rg.addColorStop(0.6, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set('glow', t);
  return t;
}

function barkTextures() {
  if (texCache.has('bark')) return texCache.get('bark');
  const S = 512, [c, g] = canvas(S), [cb, b] = canvas(S);
  g.fillStyle = '#4a3527'; g.fillRect(0, 0, S, S);
  b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const x = rand() * S, y = rand() * S, w = 2 + rand() * 7, h = 30 + rand() * 140;
    const l = rand();
    g.fillStyle = l < 0.5 ? `rgba(25,15,10,${0.2 + rand() * 0.35})` : `rgba(140,110,85,${0.12 + rand() * 0.25})`;
    b.fillStyle = l < 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.3)';
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      g.fillRect(x + ox, y + oy, w, h);
      b.fillRect(x + ox, y + oy, w, h);
    }
  }
  const out = { map: asTexture(c, { repeat: [3, 1] }), bump: asTexture(cb, { repeat: [3, 1], color: false }) };
  texCache.set('bark', out);
  return out;
}

/* ------------------------------------------------------------------ */
/* materials + helpers                                                 */
/* ------------------------------------------------------------------ */
function featherMat(hex, { belly = false, cols, rows, repeat = [1, 1], sheen = 0.9 } = {}) {
  const { map, bump } = featherTextures(hex, { belly, cols, rows });
  const m = new THREE.MeshPhysicalMaterial({
    map: map.clone(), bumpMap: bump.clone(), bumpScale: 1.1,
    roughness: 0.82, sheen, sheenRoughness: 0.45,
    sheenColor: new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), 0.55)
  });
  m.map.repeat.set(...repeat); m.bumpMap.repeat.set(...repeat);
  m.map.needsUpdate = m.bumpMap.needsUpdate = true;
  return m;
}
const phys = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, ...extra });
const sphere = (r = 1, w = 64, h = 48) => new THREE.SphereGeometry(r, w, h);
function mesh(g, m, p, s, r) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = true;
  o.receiveShadow = true;
  if (p) o.position.set(...p);
  if (s) o.scale.set(...s);
  if (r) o.rotation.set(...r);
  return o;
}
// a single long feather (for wings, tufts, tail)
function featherBlade(len, wid, mat) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(wid * 0.6, -len * 0.15, wid * 0.55, -len * 0.75, 0, -len);
  sh.bezierCurveTo(-wid * 0.55, -len * 0.75, -wid * 0.6, -len * 0.15, 0, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: wid * 0.08, bevelEnabled: true, bevelThickness: wid * 0.06, bevelSize: wid * 0.06, bevelSegments: 3, curveSegments: 16 });
  geo.translate(0, 0, -wid * 0.04);
  return mesh(geo, mat);
}

/* ------------------------------------------------------------------ */
/* characters                                                          */
/* ------------------------------------------------------------------ */
export const PRESETS = [
  { id: 'professor', name: 'Professor Owly', tag: 'Has read every block on Elysium.', body: '#8a7bd8', acc: ['glasses', 'cap'], bg: '#e9dcc0' },
  { id: 'dj', name: 'DJ Owly', tag: 'Spins hoots until sunrise.', body: '#d98aa6', acc: ['headphones'], bg: '#d7d2ee' },
  { id: 'king', name: 'King Owly', tag: 'Rules the parliament. Kindly.', body: '#6c72c2', acc: ['crown'], bg: '#ecd3d6' },
  { id: 'cozy', name: 'Cozy Owly', tag: 'Always cold, always cute.', body: '#6aa2e0', acc: ['scarf'], bg: '#d3e3ee' },
  { id: 'astro', name: 'Astro Owly', tag: 'First owl to orbit Elysium.', body: '#6cc4a2', acc: ['astronaut'], bg: '#27304f' },
  { id: 'wizard', name: 'Wizard Owly', tag: 'Casts gas-free spells.', body: '#9a8cf0', acc: ['wizard'], bg: '#d4e8dc' },
  { id: 'classic', name: 'Owly', tag: 'The original tiny genius.', body: '#8a7bd8', acc: ['glasses'], bg: '#dcd6f0' },
  { id: 'night', name: 'Night Owly', tag: 'A real barn-brown night owl.', body: '#b08a66', acc: [], bg: '#efe2c9' }
];
export const GEAR = ['glasses', 'cap', 'headphones', 'crown', 'scarf', 'astronaut', 'wizard'];
export const FEATHERS = ['#8a7bd8', '#6aa2e0', '#6cc4a2', '#d98aa6', '#d99a5e', '#6c72c2', '#b08a66', '#e6e1f2'];
export const SKIES = ['#dcd6f0', '#e9dcc0', '#d4e8dc', '#ecd3d6', '#d3e3ee', '#27304f', '#f0c9b4', '#f6f4ef'];

/*
  Rig:
  root > owl (hips: hop / squash)
           > body (spine: breathing) > belly, wings L/R (shoulder pivots), tail, scarf
           > head (neck: look-at, tilt) > facial disc, eyes L/R (eyeball look-at, upper + lower lids), beak (jaw), tufts, hats
*/
export function buildOwl(o = {}) {
  const hex = o.body || '#8a7bd8';
  const base = new THREE.Color(hex);
  const darkHex = css(base.clone().lerp(new THREE.Color('#2a1f4e'), 0.32));
  const faceHex = css(base.clone().lerp(new THREE.Color('#fff3e2'), 0.68));
  const acc = new Set(Array.isArray(o.acc) ? o.acc : o.acc ? [o.acc] : []);

  const root = new THREE.Group();
  const owl = new THREE.Group();
  root.add(owl);
  const rig = { owl, eyes: [], wings: [], tufts: [] };

  /* body */
  const body = new THREE.Group();
  owl.add(body);
  rig.body = body;
  body.add(mesh(sphere(0.8), featherMat(hex, { repeat: [3, 2] }), [0, 0.8, 0], [1, 0.97, 0.9]));
  body.add(mesh(sphere(0.62), featherMat('#f3e6cf', { belly: true, cols: 9, rows: 8, sheen: 0.7, repeat: [3, 2] }), [0, 0.7, 0.36], [0.86, 0.9, 0.58]));
  // neck ruff: blends head into body like real plumage
  body.add(mesh(sphere(0.66), featherMat(hex, { repeat: [3, 2] }), [0, 1.3, -0.02], [1, 0.55, 0.9]));
  // tail feathers
  const tailMat = featherMat(darkHex, { cols: 4, rows: 3, repeat: [5, 5] });
  for (let i = -2; i <= 2; i++) {
    const f = featherBlade(0.5, 0.2, tailMat);
    f.position.set(i * 0.07, 0.42, -0.6);
    f.rotation.set(-0.55, i * 0.08, i * 0.15);
    body.add(f);
  }

  // wings: covert mass + fanned primaries
  const wingMat = featherMat(darkHex, { cols: 7, rows: 6, repeat: [3, 2] });
  const primMat = featherMat(css(new THREE.Color(darkHex).multiplyScalar(0.85)), { cols: 4, rows: 3, repeat: [5, 5] });
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.72, 1.05, 0.02);
    const wing = new THREE.Group();
    wing.add(mesh(sphere(0.4), wingMat, [s * 0.02, -0.3, 0], [0.3, 0.95, 0.66]));
    for (let i = 0; i < 4; i++) {
      const f = featherBlade(0.42 - i * 0.03, 0.16, primMat);
      f.position.set(s * 0.05, -0.42, 0.12 - i * 0.1);
      f.rotation.set(0.15 + i * 0.12, s * Math.PI / 2, 0);
      wing.add(f);
    }
    pivot.add(wing);
    pivot.userData.side = s;
    body.add(pivot);
    rig.wings.push(pivot);
  }

  // feet: toes + talons
  const footMat = phys('#e9a447', { roughness: 0.45, clearcoat: 0.3 });
  const talonMat = phys('#2b2230', { roughness: 0.25, clearcoat: 0.8 });
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) {
    const toe = new THREE.Group();
    toe.position.set(s * 0.25 + k * 0.08, 0.06, 0.5);
    toe.rotation.y = k * 0.35;
    toe.add(mesh(new THREE.CapsuleGeometry(0.045, 0.14, 6, 12), footMat, [0, 0, 0.07], null, [Math.PI / 2, 0, 0]));
    toe.add(mesh(new THREE.ConeGeometry(0.03, 0.08, 10), talonMat, [0, -0.02, 0.18], null, [Math.PI / 2 + 0.6, 0, 0]));
    owl.add(toe);
  }

  /* head */
  const head = new THREE.Group();
  head.position.set(0, 1.2, 0.02);
  owl.add(head);
  rig.head = head;
  const headMat = featherMat(hex, { cols: 13, rows: 10, repeat: [3, 2] });
  head.add(mesh(sphere(0.82), headMat, [0, 0.42, 0], [1.08, 0.95, 0.95]));

  // ear tufts: little bundles of real feathers
  const tuftMat = featherMat(hex, { cols: 4, rows: 3, repeat: [6, 6] });
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.5, 1.0, 0.02);
    pivot.rotation.z = -s * 0.5;
    for (let i = -1; i <= 1; i++) {
      const f = featherBlade(0.34 - Math.abs(i) * 0.06, 0.14, tuftMat);
      f.rotation.set(0, 0, Math.PI + i * 0.22);
      f.position.set(i * 0.04, -0.02, i * 0.02);
      pivot.add(f);
    }
    pivot.userData.side = s;
    head.add(pivot);
    rig.tufts.push(pivot);
  }

  // facial disc
  const faceMat = featherMat(faceHex, { cols: 16, rows: 12, sheen: 1, repeat: [2, 2] });
  for (const s of [-1, 1]) head.add(mesh(sphere(0.38), faceMat, [s * 0.29, 0.43, 0.55], [1, 1.04, 0.48]));

  // eyes: eyeball (rotates to look) + upper/lower lids
  const sclera = phys('#fbf8f2', { roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 });
  const irisMat = new THREE.MeshPhysicalMaterial({ map: irisTexture(), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 });
  const glint = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, toneMapped: false });
  const lidMat = featherMat(faceHex, { cols: 10, rows: 6, sheen: 1, repeat: [2, 2] });
  const lashMat = phys('#1d1424', { roughness: 0.5 });
  const corneaMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.06, roughness: 0, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 3, depthWrite: false });
  for (const s of [-1, 1]) {
    const socket = new THREE.Group();
    socket.position.set(s * 0.29, 0.45, 0.6);
    socket.rotation.y = s * 0.16;
    socket.rotation.z = -s * 0.14; // outer corners slightly down: a kind, soft look
    const ball = new THREE.Group();
    ball.add(mesh(sphere(0.23, 48, 32), sclera));
    const irisGeo = new THREE.RingGeometry(0.0005, 0.185, 64, 14);
    const ip = irisGeo.attributes.position;
    for (let i = 0; i < ip.count; i++) ip.setZ(i, 0.004 + Math.sqrt(Math.max(0, 0.232 ** 2 - ip.getX(i) ** 2 - ip.getY(i) ** 2)));
    irisGeo.computeVertexNormals();
    const iris = mesh(irisGeo, irisMat);
    iris.castShadow = false;
    ball.add(iris);
    // glossy cornea bulge
    const cornea = mesh(new THREE.SphereGeometry(0.236, 48, 24, 0, Math.PI * 2, 0, 0.95), corneaMat, [0, 0, 0], null, [Math.PI / 2, 0, 0]);
    cornea.castShadow = false;
    ball.add(cornea);
    socket.add(ball);
    // soft catchlights: fixed to the socket so they stay put while the eye looks around (like real reflections)
    const g1 = mesh(new THREE.PlaneGeometry(0.11, 0.11), glint, [-0.065, 0.07, 0.245]);
    const g2 = mesh(new THREE.PlaneGeometry(0.045, 0.045), glint, [0.07, -0.06, 0.24]);
    g1.castShadow = g2.castShadow = g1.receiveShadow = g2.receiveShadow = false;
    socket.add(g1, g2);
    const upper = new THREE.Group();
    upper.add(mesh(new THREE.SphereGeometry(0.245, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), lidMat));
    // dark lash line along the lid edge (front half only), moves with the blink
    upper.add(mesh(new THREE.TorusGeometry(0.246, 0.02, 10, 40, Math.PI), lashMat, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
    const lower = new THREE.Group();
    lower.add(mesh(new THREE.SphereGeometry(0.243, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat));
    socket.add(upper, lower);
    head.add(socket);
    rig.eyes.push({ ball, upper, lower });
  }

  // beak with a hinged lower jaw
  const beakMat = phys('#e9a447', { roughness: 0.35, clearcoat: 0.6 });
  const beak = new THREE.Group();
  beak.position.set(0, 0.25, 0.8);
  beak.add(mesh(new THREE.ConeGeometry(0.075, 0.2, 24), beakMat, [0, -0.02, 0.03], [1, 1, 0.8], [Math.PI - 0.35, 0, 0]));
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.04, 0.0);
  jaw.add(mesh(new THREE.ConeGeometry(0.05, 0.09, 20), beakMat, [0, -0.03, 0.03], [1, 1, 0.7], [Math.PI - 0.2, 0, 0]));
  beak.add(jaw);
  head.add(beak);
  rig.jaw = jaw;

  /* gear */
  const gold = phys('#d9b25a', { metalness: 1, roughness: 0.28 });
  if (acc.has('glasses')) {
    const frame = phys('#2a2230', { metalness: 0.6, roughness: 0.3, clearcoat: 1 });
    const lens = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0, clearcoat: 1, depthWrite: false });
    for (const s of [-1, 1]) {
      const rim = mesh(new THREE.TorusGeometry(0.28, 0.022, 16, 64), frame, [s * 0.3, 0.45, 0.86], null, [0, s * 0.16, 0]);
      rim.castShadow = false; // thin frames would draw hard loops on the body
      head.add(rim);
      const l = mesh(new THREE.CircleGeometry(0.27, 48), lens, [s * 0.3, 0.45, 0.855], null, [0, s * 0.16, 0]);
      l.castShadow = false; head.add(l);
    }
    head.add(mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 24, Math.PI), frame, [0, 0.47, 0.9]));
  }
  if (acc.has('cap')) {
    const cloth = phys('#22264a', { roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#6a6fb0') });
    head.add(mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.26, 48), cloth, [0, 1.14, -0.02], null, [-0.08, 0, 0]));
    head.add(mesh(new THREE.BoxGeometry(1.35, 0.06, 1.35), cloth, [0, 1.3, -0.04], null, [-0.08, Math.PI / 4, 0]));
    head.add(mesh(sphere(0.05, 16, 12), cloth, [0, 1.35, -0.04]));
    const tassel = phys('#e0b648', { roughness: 0.7, sheen: 1, sheenColor: new THREE.Color('#fff0b0') });
    head.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), tassel, [0.88, 1.1, 0.02]));
    head.add(mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.18, 16), tassel, [0.88, 0.84, 0.02]));
  }
  if (acc.has('headphones')) {
    const plastic = phys('#2b2833', { roughness: 0.35, clearcoat: 0.8 });
    const pad = phys('#e86f9c', { roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#ffc2da') });
    head.add(mesh(new THREE.TorusGeometry(0.93, 0.05, 16, 64, Math.PI), plastic, [0, 0.42, -0.04]));
    for (const s of [-1, 1]) {
      head.add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.16, 48), plastic, [s * 0.92, 0.42, -0.04], null, [0, 0, Math.PI / 2]));
      head.add(mesh(new THREE.TorusGeometry(0.2, 0.07, 16, 40), pad, [s * 0.83, 0.42, -0.04], null, [0, Math.PI / 2, 0]));
    }
  }
  if (acc.has('crown')) {
    const crown = new THREE.Group();
    crown.position.set(0, 1.15, -0.02);
    crown.rotation.z = 0.12;
    crown.add(mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.2, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: '#d9b25a', metalness: 1, roughness: 0.25, side: THREE.DoubleSide })));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      crown.add(mesh(new THREE.ConeGeometry(0.06, 0.16, 16), gold, [Math.sin(a) * 0.37, 0.17, Math.cos(a) * 0.37]));
      crown.add(mesh(sphere(0.03, 12, 8), gold, [Math.sin(a) * 0.37, 0.27, Math.cos(a) * 0.37]));
    }
    crown.add(mesh(new THREE.OctahedronGeometry(0.06), phys('#c2185b', { roughness: 0.05, transmission: 0, clearcoat: 1, metalness: 0.2 }), [0, 0, 0.4]));
    head.add(crown);
  }
  if (acc.has('wizard')) {
    const felt = phys('#2c2458', { roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#7a6ad0') });
    const g = new THREE.Group();
    g.position.set(0, 1.06, -0.04);
    g.rotation.set(-0.1, 0, 0.12);
    g.add(mesh(new THREE.CylinderGeometry(0.92, 0.95, 0.05, 64), felt));
    // slightly bent cone
    const cone = new THREE.ConeGeometry(0.55, 1.2, 48, 12);
    const p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.6; p.setX(i, p.getX(i) + y * y * 0.18); }
    cone.computeVertexNormals();
    g.add(mesh(cone, felt, [0, 0.62, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.54, 0.05, 12, 48), gold, [0, 0.08, 0], null, [Math.PI / 2, 0, 0]));
    for (const [x, y, z] of [[0.15, 0.55, 0.37], [-0.18, 0.32, 0.45], [0.2, 0.86, 0.22]]) g.add(mesh(new THREE.OctahedronGeometry(0.05), gold, [x, y, z]));
    head.add(g);
  }
  if (acc.has('scarf')) {
    const knit = phys('#c9443f', { roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#ff9a90') });
    const band = new THREE.TorusGeometry(0.64, 0.13, 24, 64);
    const p = band.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 + Math.sin(i * 0.9) * 0.06)); // knit lumps
    band.computeVertexNormals();
    body.add(mesh(band, knit, [0, 1.3, 0.02], [1, 1, 0.92], [Math.PI / 2 + 0.12, 0, 0]));
    const tail = mesh(new THREE.BoxGeometry(0.24, 0.5, 0.08, 4, 8, 1), knit, [0.32, 1.02, 0.64], null, [0.38, 0, 0.2]);
    body.add(tail);
    for (const y of [0.85, 0.9]) body.add(mesh(new THREE.BoxGeometry(0.25, 0.03, 0.09), phys('#f2e6d8', { roughness: 1 }), [0.32 + (1.02 - y) * 0.2, y + 0.08, 0.69], null, [0.38, 0, 0.2]));
  }
  if (acc.has('astronaut')) {
    const glass = new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', transparent: true, opacity: 0.16, roughness: 0.02, clearcoat: 1, depthWrite: false, envMapIntensity: 2 });
    const helm = mesh(sphere(1.12, 64, 48), glass, [0, 0.45, 0]);
    helm.castShadow = false;
    head.add(helm);
    head.add(mesh(sphere(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }), [-0.55, 1.0, 0.75], [1, 2, 0.3], [0, 0, 0.6]));
    body.add(mesh(new THREE.TorusGeometry(0.76, 0.12, 24, 64), phys('#e9ecf2', { roughness: 0.5, clearcoat: 0.6 }), [0, 1.1, 0.02], null, [Math.PI / 2, 0, 0]));
  }

  root.userData.rig = rig;
  return root;
}

/* expressions + pose (live and stills) */
const LID = { upOpen: -0.88, upShut: 1.6, loOpen: 1.45, loHappy: 0.9 };
function pose(rig, p) {
  const { happy = 0, blink = 0, gazeX = 0, gazeY = 0, tilt = 0, wave = 0, waveT = 0, flap = 0, talk = 0, breathe = 0, tuft = 0, sleepy = 0 } = p;
  rig.head.rotation.set(gazeY * 0.2, gazeX * 0.5, tilt);
  rig.body.scale.set(1 + breathe * 0.01, 1 + breathe * 0.018, 1 + breathe * 0.01);
  // lids follow the eyeball's vertical gaze, like real eyelids do
  const follow = gazeY * 0.32;
  const upOpen = LID.upOpen + sleepy * 0.3 - happy * 0.1 + follow;
  for (const e of rig.eyes) {
    e.ball.rotation.set(gazeY * 0.32, gazeX * 0.42, 0);
    e.upper.rotation.x = upOpen + (LID.upShut - upOpen) * blink;
    e.lower.rotation.x = LID.loOpen + (LID.loHappy - LID.loOpen) * happy + follow * 0.6;
  }
  for (const w of rig.wings) {
    const s = w.userData.side;
    let z = s * (0.08 + flap);
    if (s === 1 && wave > 0) z = s * (0.08 + wave * (2.2 + Math.sin(waveT * 11) * 0.3));
    w.rotation.z = z;
    w.rotation.x = s === 1 ? -wave * 0.25 : 0;
  }
  for (const t of rig.tufts) t.rotation.z = -t.userData.side * (0.5 + tuft);
  rig.jaw.rotation.x = talk * 0.45;
}

/* ------------------------------------------------------------------ */
/* perch: a mossy branch with leaves                                   */
/* ------------------------------------------------------------------ */
export function buildBranch({ length = 9, leaves = true, twigs = true } = {}) {
  const g = new THREE.Group();
  const { map, bump } = barkTextures();
  const bark = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 3, roughness: 0.95, color: '#ffffff' });
  // main limb: tapered + gently curved
  const geo = new THREE.CylinderGeometry(0.17, 0.32, length, 24, 40, false);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / length;
    p.setX(i, p.getX(i) + Math.sin(y * 3.2) * 0.12);
    p.setZ(i, p.getZ(i) + Math.sin(y * 7.1) * 0.05);
  }
  geo.computeVertexNormals();
  const limb = mesh(geo, bark, [length / 2 - 0.8, -0.18, -0.1], null, [0, 0, Math.PI / 2 + 0.04]);
  g.add(limb);
  // twigs
  const twig = (x, len, rz, ry) => {
    const tg = new THREE.CylinderGeometry(0.03, 0.09, len, 10, 8);
    tg.translate(0, len / 2, 0);
    g.add(mesh(tg, bark, [x, -0.1, -0.1], null, [0, ry, rz]));
    return [x - Math.sin(rz) * len, -0.1 + Math.cos(rz) * len];
  };
  const tips = twigs ? [twig(2.2, 1.3, -0.8, 0.4), twig(3.6, 1.0, 0.7, -0.6), twig(-0.2, 0.7, 2.6, 0.3)] : [[-0.5, 0.05], [-0.2, -0.25], [6.5, 0.1]];
  // moss
  const moss = new THREE.MeshPhysicalMaterial({ color: '#4a6530', roughness: 1, sheen: 1, sheenColor: new THREE.Color('#b7d97a') });
  for (let i = 0; i < 7; i++) {
    const x = 0.8 + rand() * 4;
    g.add(mesh(sphere(0.09 + rand() * 0.05, 16, 10), moss, [x, -0.06, -0.12 + (rand() - 0.5) * 0.12], [1.5, 0.22, 1.3]));
  }
  if (leaves) {
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.12, 0.08, 0.14, 0.28, 0, 0.42);
    leafShape.bezierCurveTo(-0.14, 0.28, -0.12, 0.08, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 10);
    const pos = leafGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, -Math.abs(pos.getX(i)) * 0.5 + pos.getY(i) * pos.getY(i) * 0.2);
    leafGeo.computeVertexNormals();
    const greens = ['#4f7a3a', '#5d8c42', '#3f6a33', '#6b9a4c'].map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color('#c8f0a0') }));
    for (const [tx, ty] of tips) for (let i = 0; i < 6; i++) {
      const leaf = mesh(leafGeo, greens[i % 4], [tx + (rand() - 0.5) * 0.4, ty + (rand() - 0.5) * 0.3, -0.1 + (rand() - 0.5) * 0.4], [1.1, 1.1, 1.1], [rand() * 1.2 - 0.3, rand() * 3, rand() * 6.28]);
      g.add(leaf);
    }
  }
  return g;
}

function shadowCatcher(size = 6, opacity = 0.28) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ */
/* renderer + lights                                                   */
/* ------------------------------------------------------------------ */
function makeRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}
let envTex;
function studio(scene, renderer, { warm = false } = {}) {
  if (!envTex) {
    const pm = new THREE.PMREMGenerator(renderer);
    envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  }
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(warm ? '#ffe7c9' : '#f4f1ff', '#3a3355', 0.9));
  const key = new THREE.DirectionalLight(warm ? '#ffd9a8' : '#fff3e4', 2.6);
  key.position.set(-2.5, 8, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -4;
  key.shadow.camera.right = key.shadow.camera.top = 4;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(warm ? '#9fb6ff' : '#c9c2ff', 2.2);
  rim.position.set(3, 3, -5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight('#ffffff', 0.5);
  fill.position.set(4, 1, 6);
  scene.add(fill);
}

/* ------------------------------------------------------------------ */
/* live stage                                                          */
/* ------------------------------------------------------------------ */
export function createStage(container, opts = {}) {
  const {
    owl: owlOpts = {}, perch = 'branch', anchor = () => ({ x: 0.5, y: 0.5 }),
    fov = 28, distance = 11, scale = 1, drag = false, onPoke, warm = false
  } = opts;
  const renderer = makeRenderer();
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  camera.position.set(0, 1.5, distance);
  camera.lookAt(0, 1.3, 0);
  studio(scene, renderer, { warm });

  const world = new THREE.Group();
  scene.add(world);
  let perchObj = null;
  if (perch === 'branch') { perchObj = buildBranch(); world.add(perchObj); }
  if (perch === 'ground') world.add(shadowCatcher(6, 0.22));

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
    world.position.set((a.x - 0.5) * visW, 1.3 - (a.y - 0.5) * visH - 1.25 * s, 0);
    if (rig) renderer.render(scene, camera);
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
    headPos.set(0, 1.7, 0); owl.localToWorld(headPos); headPos.project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    const sx = r.left + (headPos.x + 1) / 2 * r.width, sy = r.top + (1 - headPos.y) / 2 * r.height;
    gaze = {
      x: Math.max(-1, Math.min(1, ((e.clientX - sx) / Math.max(innerWidth, 1)) * 2.2)),
      y: Math.max(-1, Math.min(1, ((e.clientY - sy) / Math.max(innerHeight, 1)) * 2.2))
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

  /* behaviour */
  let hopT = -1, thinking = false, talkT = 0;
  let blinkT = 1.2, blinkPhase = -1;
  let waveT = 0.6, happyT = 0, tiltTarget = 0, tilt = 0, idleT = 3.5, wanderT = 0, wander = { x: 0, y: 0 };
  let ruffleT = -1;
  function poke() { hopT = 0; happyT = 1.3; onPoke && onPoke(); }

  let visible = true, raf = 0, last = performance.now(), t = 0;
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(container);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = (a, b, k) => a + (b - a) * k;

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;

    idleT -= dt;
    if (idleT <= 0 && !reduce) {
      const r = Math.random();
      if (r < 0.2) waveT = 0;
      else if (r < 0.5) tiltTarget = (Math.random() < 0.5 ? -1 : 1) * (0.18 + Math.random() * 0.12); // curious head tilt
      else if (r < 0.65) happyT = 1;
      else if (r < 0.8) ruffleT = 0;                                                               // feather ruffle
      else { wander = { x: (Math.random() - 0.5) * 1.6, y: (Math.random() - 0.5) * 0.5 }; wanderT = 1.4; }
      idleT = 2.8 + Math.random() * 3.5;
    }
    if (Math.random() < dt * 0.35) tiltTarget = 0;
    tilt = ease(tilt, tiltTarget + (thinking ? Math.sin(t * 1.4) * 0.16 : 0), Math.min(1, dt * 3.5));

    const idleLook = performance.now() - lastMove > 2500;
    wanderT -= dt;
    const tgt = wanderT > 0 ? wander : idleLook ? { x: Math.sin(t * 0.35) * 0.3, y: 0.05 } : gaze;
    // owls snap their heads, then settle: critically-damped follow
    cur.x = ease(cur.x, tgt.x, Math.min(1, dt * 6));
    cur.y = ease(cur.y, tgt.y, Math.min(1, dt * 6));

    if (!dragging) { spinV *= 0.92; spin += spinV; if (drag) spin *= 0.985; }

    blinkT -= dt;
    if (blinkT <= 0 && blinkPhase < 0) { blinkPhase = 0; blinkT = Math.random() < 0.2 ? 0.28 : 2.2 + Math.random() * 3; }
    let blink = 0;
    if (blinkPhase >= 0) {
      blinkPhase += dt / 0.17;
      const k = Math.min(1, blinkPhase);
      blink = k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6; // fast close, slower open
      if (blinkPhase >= 1) blinkPhase = -1;
    }

    let wave = 0;
    if (waveT >= 0) {
      waveT += dt;
      const d = 1.7;
      wave = waveT < 0.3 ? Math.sin((waveT / 0.3) * Math.PI / 2) : waveT > d - 0.35 ? Math.max(0, (d - waveT) / 0.35) : 1;
      if (waveT >= d) waveT = -1;
    }
    happyT -= dt;
    talkT -= dt;

    const o = rig.owl;
    o.position.y = reduce ? 0 : Math.sin(t * 1.3) * 0.012;
    o.scale.set(1, 1, 1);
    o.rotation.z = 0;
    let flap = thinking ? (Math.sin(t * 2.6) * 0.5 + 0.5) * 0.12 : 0;
    if (ruffleT >= 0) {
      ruffleT += dt / 0.7;
      const k = Math.min(1, ruffleT);
      const s = Math.sin(k * Math.PI);
      o.scale.set(1 + s * 0.05, 1 + s * 0.03, 1 + s * 0.05);
      o.rotation.z = Math.sin(k * Math.PI * 6) * 0.03 * s;
      flap = Math.max(flap, s * 0.2);
      if (ruffleT >= 1) ruffleT = -1;
    }
    if (hopT >= 0) {
      hopT += dt / 0.65;
      const k = Math.min(1, hopT);
      // anticipation squash, jump, land squash
      const up = k < 0.15 ? 0 : Math.sin(((k - 0.15) / 0.85) * Math.PI);
      o.position.y += up * 0.55;
      const sq = k < 0.15 ? -Math.sin((k / 0.15) * Math.PI) * 0.08 : Math.sin(k * Math.PI * 2) * 0.05;
      o.scale.set(1 - sq * 0.6, 1 + sq, 1 - sq * 0.6);
      flap = Math.sin(Math.min(1, k * 1.2) * Math.PI * 3) ** 2 * 1.1;
      if (hopT >= 1) hopT = -1;
    }
    owl.rotation.y = spin + cur.x * 0.2;

    const smiling = happyT > 0 || hovering;
    pose(rig, {
      happy: smiling ? 1 : 0,
      blink: smiling ? 0 : blink,
      gazeX: cur.x, gazeY: cur.y, tilt,
      wave, waveT, flap,
      talk: talkT > 0 ? Math.abs(Math.sin(t * 12)) : 0,
      breathe: reduce ? 0 : Math.sin(t * 2),
      tuft: Math.sin(t * 2.7) * 0.04 + (hopT >= 0 ? 0.2 : 0),
      sleepy: thinking ? 0.6 : 0
    });

    if (perchObj && !reduce) perchObj.rotation.z = Math.sin(t * 0.9) * 0.004; // the branch sways a little

    renderer.render(scene, camera);
    if (visible) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    poke, setOwl,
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

/* ------------------------------------------------------------------ */
/* still renders (cards, PFPs, stickers)                               */
/* ------------------------------------------------------------------ */
let shot;
export function renderOwlImage(o = {}, { size = 512, bg = null, rotY = 0, zoom = 1, y = 0, happy = false, wave = 0, gazeX = 0, gazeY = 0, tilt = 0, shadow = true } = {}) {
  if (!shot) {
    const renderer = makeRenderer();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    studio(scene, renderer);
    const catcher = shadowCatcher(6, 0.25);
    scene.add(catcher);
    shot = { renderer, scene, camera, catcher };
  }
  const { renderer, scene, camera, catcher } = shot;
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  scene.background = bg ? new THREE.Color(bg) : null;
  catcher.visible = shadow;
  const owl = buildOwl(o);
  owl.rotation.y = rotY;
  pose(owl.userData.rig, { happy: happy ? 1 : 0, wave, waveT: 0.14, gazeX, gazeY, tilt });
  scene.add(owl);
  const tall = (o.acc || []).includes('wizard');
  const dist = (tall ? 9.2 : 8.2) / zoom;
  camera.position.set(0, 1.55 + y, dist);
  camera.lookAt(0, (tall ? 1.5 : 1.3) + y, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(owl);
  dispose(owl);
  return url;
}

export function downloadOwl(o, { name = 'owly', sticker = false, size = 1024 } = {}) {
  const url = renderOwlImage(o, { size, bg: sticker ? null : o.bg, shadow: !sticker, gazeX: 0.05, gazeY: 0.1 });
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}${sticker ? '-sticker' : ''}.png`;
  document.body.appendChild(a); a.click(); a.remove();
}

/* wide renders for banners / marketing: several owls, optional branch */
export function renderScene({ width = 1500, height = 500, owls = [], branch = true, branchX = 0, fov = 24, cam = [0, 1.6, 12], look = [0, 1.3, 0] } = {}) {
  const renderer = makeRenderer();
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  studio(scene, renderer, { warm: true });
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 100);
  camera.position.set(...cam);
  camera.lookAt(...look);
  if (branch) { const b = buildBranch({ length: 16, twigs: false }); b.position.x = branchX; scene.add(b); }
  for (const w of owls) {
    const owl = buildOwl(w.owl);
    owl.position.set(w.x || 0, w.y || 0, w.z || 0);
    owl.rotation.y = w.rotY || 0;
    owl.scale.setScalar(w.scale || 1);
    pose(owl.userData.rig, { happy: w.happy ? 1 : 0, wave: w.wave || 0, waveT: 0.14, gazeX: w.gazeX || 0, gazeY: w.gazeY ?? 0.08, tilt: w.tilt || 0 });
    scene.add(owl);
  }
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  renderer.dispose();
  return url;
}
