import { createStage, renderOwlImage, downloadOwl, PRESETS, GEAR, FEATHERS, SKIES } from './owl3d.js';
import { hoot, task } from './site.js';

const stageDone = task('stage');
const thumbsDone = task('thumbs');
const queue = [];
function later(img, o, opts) { img.dataset.pending = 1; queue.push(() => { img.onload = () => img.classList.add('loaded'); img.src = renderOwlImage(o, opts); }); }

const DL = '<svg class="ico-dl" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M5 19.5h14"/></svg>';
const EDIT = '<svg class="ico-dl" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>';
const LABEL = { glasses: 'Glasses', cap: 'Grad cap', headphones: 'Headphones', crown: 'Crown', scarf: 'Scarf', astronaut: 'Astronaut', wizard: 'Wizard hat' };
const byId = Object.fromEntries(PRESETS.map(p => [p.id, p]));
const start = byId[location.hash.slice(1)] || byId.classic;
let state = { ...start, acc: [...start.acc] };

const stageBox = document.getElementById('studioStage');
const stage = createStage(document.getElementById('studio3d'), {
  owl: state, perch: 'ground', drag: true,
  anchor: () => ({ x: 0.5, y: 0.53 }),
  scale: (w, h) => Math.min(1.5, Math.min(w, h) / 360),
  onPoke: hoot
});

const $ = s => document.querySelector(s);
const nameEl = $('[data-name]');

function apply({ rebuild = true } = {}) {
  if (rebuild) stage.setOwl(state);
  stageBox.style.setProperty('--sky', state.bg);
  stageBox.classList.toggle('dark-sky', ['#1b1640', '#2a2170'].includes(state.bg));
  nameEl.textContent = state.name || 'My Owly';
  document.querySelectorAll('[data-presets] button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === state.id));
  document.querySelectorAll('[data-gear] button').forEach(b => b.setAttribute('aria-pressed', state.acc.includes(b.dataset.v)));
  document.querySelectorAll('[data-feathers] button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === state.body));
  document.querySelectorAll('[data-skies] button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === state.bg));
}
const custom = () => { state.id = 'custom'; state.name = 'My Owly'; };

// presets
for (const p of PRESETS) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.id = p.id; b.title = p.name;
  b.innerHTML = `<img alt="${p.name}">`;
  later(b.firstChild, p, { size: 160, bg: p.bg, gazeY: 0.1 });
  b.onclick = () => { state = { ...p, acc: [...p.acc] }; apply(); stage.poke(); };
  $('[data-presets]').appendChild(b);
}
// gear
for (const g of GEAR) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.v = g; b.textContent = LABEL[g];
  b.onclick = () => {
    const on = state.acc.includes(g);
    state.acc = on ? state.acc.filter(x => x !== g) : [...state.acc, g];
    // hats don't stack
    const hats = ['cap', 'crown', 'wizard', 'astronaut'];
    if (!on && hats.includes(g)) state.acc = state.acc.filter(x => x === g || !hats.includes(x));
    if (!on && g === 'headphones') state.acc = state.acc.filter(x => !['cap', 'wizard', 'astronaut'].includes(x));
    if (!on && ['cap', 'wizard', 'astronaut'].includes(g)) state.acc = state.acc.filter(x => x !== 'headphones');
    custom(); apply();
  };
  $('[data-gear]').appendChild(b);
}
function swatches(sel, list, key, label) {
  for (const c of list) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.v = c; b.style.setProperty('--c', c); b.setAttribute('aria-label', `${label} ${c}`);
    b.onclick = () => { state[key] = c; custom(); apply({ rebuild: key === 'body' }); };
    $(sel).appendChild(b);
  }
}
swatches('[data-feathers]', FEATHERS, 'body', 'Feathers');
swatches('[data-skies]', SKIES, 'bg', 'Sky');

$('[data-random]').onclick = () => {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const extras = [pick(['cap', 'crown', 'wizard', 'astronaut', 'headphones', null])];
  if (Math.random() < 0.6) extras.push('glasses');
  if (Math.random() < 0.3) extras.push('scarf');
  state = { id: 'custom', name: 'My Owly', body: pick(FEATHERS), bg: pick(SKIES), acc: extras.filter(Boolean) };
  apply(); stage.poke();
};
const fileName = s => (s.id === 'custom' ? 'my-owly' : 'owly-' + s.id);
document.querySelectorAll('[data-dl]').forEach(b => b.onclick = () =>
  downloadOwl(state, { name: fileName(state), sticker: b.dataset.dl === 'sticker' }));

// flock grid
const grid = $('[data-grid]');
for (const p of PRESETS) {
  const card = document.createElement('article');
  card.className = 'owl-card';
  card.id = p.id;
  card.style.setProperty('--sky', p.bg);
  card.innerHTML = `
    <div class="owl-card-art"><img alt="${p.name}" width="480" height="480"></div>
    <h3>${p.name}</h3>
    <p>${p.tag}</p>
    <div class="owl-card-actions">
      <button class="btn btn-lime" type="button" data-a="pfp">${DL}PFP</button>
      <button class="btn btn-ghost" type="button" data-a="sticker">${DL}Sticker</button>
      <button class="btn btn-ghost" type="button" data-a="edit" aria-label="Customize ${p.name}">${EDIT}Edit</button>
    </div>`;
  card.querySelector('[data-a="pfp"]').onclick = () => downloadOwl(p, { name: 'owly-' + p.id });
  card.querySelector('[data-a="sticker"]').onclick = () => downloadOwl(p, { name: 'owly-' + p.id, sticker: true });
  card.querySelector('[data-a="edit"]').onclick = () => {
    state = { ...p, acc: [...p.acc] }; apply(); stage.poke();
    stageBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  later(card.querySelector('img'), p, { size: 480, bg: p.bg, zoom: 1.05, gazeY: 0.1 });
  card.dataset.reveal = (PRESETS.indexOf(p) % 4) * 90;
  grid.appendChild(card);
}
$('[data-pack]').onclick = async () => {
  for (const p of PRESETS) {
    downloadOwl(p, { name: 'owly-' + p.id });
    await new Promise(r => setTimeout(r, 450));
  }
};

apply({ rebuild: false });
requestAnimationFrame(() => requestAnimationFrame(stageDone));
// render thumbnails a few at a time so the loader and page stay smooth
(function drain() {
  const t0 = performance.now();
  while (queue.length && performance.now() - t0 < 30) queue.shift()();
  if (queue.length) setTimeout(drain, 0); else thumbsDone();
})();
// reveal-on-scroll for the cards created here
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
grid.querySelectorAll('[data-reveal]').forEach(el => { el.style.setProperty('--d', el.dataset.reveal + 'ms'); io.observe(el); });
