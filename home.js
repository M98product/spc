import { createStage, renderOwlImage, PRESETS } from './owl3d.js';
import { starfield, hoot, FACTS } from './site.js';

document.querySelectorAll('canvas.stars').forEach(c => starfield(c));

// still renders for cards
const byId = Object.fromEntries(PRESETS.map(p => [p.id, p]));
for (const img of document.querySelectorAll('img[data-render]')) {
  const p = byId[img.dataset.render];
  const bg = img.dataset.bg === 'none' ? null : (img.dataset.bg || p.bg);
  img.src = renderOwlImage(p, { size: 512, bg, rotY: +(img.dataset.roty || 0), zoom: +(img.dataset.zoom || 0.98), happy: !!img.dataset.happy, wave: +(img.dataset.wave || 0), gazeY: 0.1 });
}

// live hero
const heroEl = document.getElementById('hero3d');
const bubble = document.querySelector('.bubble');
let i = 0, bt;
const mobile = () => innerWidth < 760;
createStage(heroEl, {
  owl: byId.classic,
  anchor: (w, h) => (mobile() ? { x: 0.5, y: 0.7 } : { x: 0.74, y: 0.62 }),
  scale: (w, h) => (mobile() ? 0.72 : Math.min(0.92, h / 600)),
  onPoke() {
    hoot();
    bubble.textContent = FACTS[i++ % FACTS.length];
    bubble.hidden = false;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    document.querySelector('.hero-hint')?.remove();
    clearTimeout(bt); bt = setTimeout(() => (bubble.hidden = true), 4200);
  }
});
