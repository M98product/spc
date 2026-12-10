import { createStage, renderOwlImage, PRESETS } from './owl3d.js';
import { starfield, hoot, FACTS, task } from './site.js';

const byId = Object.fromEntries(PRESETS.map(p => [p.id, p]));
const heroDone = task('hero');
const cardsDone = task('cards');

document.querySelectorAll('canvas.stars').forEach(c => starfield(c));

// live hero
const heroEl = document.getElementById('hero3d');
const bubble = document.querySelector('.bubble');
let i = 0, bt;
const mobile = () => innerWidth < 760;
createStage(heroEl, {
  owl: byId.classic,
  anchor: () => (mobile() ? { x: 0.5, y: 0.72 } : { x: 0.72, y: 0.62 }),
  scale: (w, h) => (mobile() ? 0.72 : Math.min(0.92, h / 600)),
  onPoke() {
    hoot();
    bubble.textContent = FACTS[i++ % FACTS.length];
    bubble.hidden = false;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    document.querySelector('.hero-hint')?.classList.add('gone');
    clearTimeout(bt); bt = setTimeout(() => (bubble.hidden = true), 4200);
  }
});
requestAnimationFrame(() => requestAnimationFrame(heroDone));

// still renders: the ones near the top during loading, the rest when scrolled near
function render(img) {
  if (img.dataset.done) return;
  img.dataset.done = 1;
  const p = byId[img.dataset.render];
  const bg = img.dataset.bg === 'none' ? null : (img.dataset.bg || p.bg);
  img.onload = () => img.classList.add('loaded');
  img.src = renderOwlImage(p, {
    size: 512, bg,
    rotY: +(img.dataset.roty || 0), zoom: +(img.dataset.zoom || 0.98),
    happy: !!img.dataset.happy, wave: +(img.dataset.wave || 0), gazeY: 0.1
  });
}
const imgs = [...document.querySelectorAll('img[data-render]')];
const lazy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { lazy.unobserve(e.target); render(e.target); }
}), { rootMargin: '400px 0px' });
const first = imgs.filter(im => im.getBoundingClientRect().top < innerHeight * 1.3);
let k = 0;
(function next() {
  if (k < first.length) { render(first[k++]); setTimeout(next, 0); }
  else { cardsDone(); imgs.forEach(im => lazy.observe(im)); }
})();
