// Shared header, footer, links and contract pill for every page.
const cfg = window.OWLY_CONFIG || {};
export { cfg };

const page = document.body.dataset.page || 'home';
const COPY_ICON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="7" width="10.5" height="10.5" rx="2.5"/><path d="M12.8 6.8V4.5a2 2 0 0 0-2-2H4.5a2 2 0 0 0-2 2v6.3a2 2 0 0 0 2 2h2.3"/></svg>';
const CHECK_ICON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5l4 4 8-9"/></svg>';
const NAV = [
  ['home', 'index.html', 'home'],
  ['chat', 'chat.html', 'chat'],
  ['characters', 'characters.html', 'characters']
];

const header = document.querySelector('[data-site-header]');
if (header) {
  header.className = 'topbar wrap';
  header.innerHTML = `
    <a class="brand" href="index.html" aria-label="Owlysium home">
      <img class="brand-mark" src="favicon.svg" alt="" width="44" height="44">
      Owlysium
    </a>
    <nav aria-label="Main navigation">
      ${NAV.map(([id, href, label]) => `<a href="${href}"${id === page ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
    </nav>
    <button class="ca-chip" type="button" data-ca-copy aria-label="Copy contract address">
      <span class="ca-chip-label">CA:</span>
      <span class="ca-chip-value" data-ca-short>SOON</span>
      <span class="ca-chip-icon" aria-hidden="true">${COPY_ICON}</span>
    </button>`;
}

const footer = document.querySelector('[data-site-footer]');
if (footer) {
  footer.className = 'site-foot wrap';
  footer.innerHTML = `
    <div class="foot-row">
      <a class="brand brand-sm" href="index.html"><img class="brand-mark" src="favicon.svg" alt="" width="30" height="30">Owlysium</a>
      <div class="foot-links">
        <a href="chat.html">Chat with Owly</a>
        <a href="characters.html">Characters</a>
        <a data-x target="_blank" rel="noopener noreferrer">X</a>
        <a data-chat target="_blank" rel="noopener noreferrer">Community</a>
      </div>
    </div>
    <div class="disclaimer">
      <p><strong>$OWLY</strong> is a community-run memecoin on Elysium, made for fun. It has no intrinsic value and no promise of financial return.</p>
      <p>Crypto assets are very volatile and you can lose everything you put in. Nothing on this site is financial advice. Always check the contract address on the official X account. Fake tokens are common.</p>
    </div>`;
}

function setLink(sel, url) {
  document.querySelectorAll(sel).forEach(a => {
    if (url) { a.href = url; a.removeAttribute('aria-disabled'); }
    else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.title = 'Coming soon'; }
  });
}
function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
async function copyCA(iconEl) {
  if (!cfg.ca) { toast('CA drops soon. Only trust our official X. 🦉'); return; }
  try { await navigator.clipboard.writeText(cfg.ca); }
  catch { window.prompt('Copy the contract address', cfg.ca); return; }
  toast('CA copied!');
  if (iconEl) {
    iconEl.innerHTML = CHECK_ICON;
    iconEl.parentElement.classList.add('copied');
    setTimeout(() => { iconEl.innerHTML = COPY_ICON; iconEl.parentElement.classList.remove('copied'); }, 1600);
  }
}
export function wireLinks() {
  const short = cfg.ca ? cfg.ca.slice(0, 6) + '…' + cfg.ca.slice(-4) : 'SOON';
  document.querySelectorAll('[data-ca-short]').forEach(el => (el.textContent = short));
  document.querySelectorAll('[data-ca-copy]').forEach(b => (b.onclick = () => copyCA(b.querySelector('.ca-chip-icon'))));
  setLink('[data-x]', cfg.xUrl);
  setLink('[data-chat]', cfg.chatUrl);
  document.querySelectorAll('.ca-pill').forEach(pill => {
    pill.querySelector('[data-ca]').textContent = cfg.ca || 'SOON · launching on Elysium';
    pill.onclick = () => copyCA(pill.querySelector('.ca-icon'));
  });
}
wireLinks();

/* little starfield used behind dark scenes */
export function starfield(canvas, density = 3800) {
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stars = [];
  function size() {
    const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1;
    canvas.width = r.width * d; canvas.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    stars = Array.from({ length: Math.round((r.width * r.height) / density) }, () => ({
      x: Math.random() * r.width, y: Math.random() * r.height,
      s: Math.random() * 1.6 + 0.4, p: Math.random() * 7, v: Math.random() * 0.02 + 0.005
    }));
  }
  function draw() {
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);
    for (const s of stars) {
      s.p += s.v;
      ctx.globalAlpha = 0.45 + Math.sin(s.p) * 0.4;
      ctx.fillStyle = '#fff6dc';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, 7); ctx.fill();
    }
    if (!reduce) requestAnimationFrame(draw);
  }
  size(); draw();
  new ResizeObserver(() => { size(); if (reduce) draw(); }).observe(canvas);
}

/* the "hoo hoo" sound */
let audio;
export function hoot() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime;
    [0, 0.28].forEach((d, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(i ? 430 : 470, t + d);
      o.frequency.exponentialRampToValueAtTime(i ? 300 : 360, t + d + 0.22);
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.16, t + d + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
      o.connect(g).connect(audio.destination); o.start(t + d); o.stop(t + d + 0.27);
    });
  } catch { /* optional */ }
}

export const FACTS = [
  'Hoo! Owls can turn their heads about 270°. I use it to watch every chart at once.',
  'A group of owls is called a parliament. This one votes for memes.',
  'I read 400 pages last night. All of them were about Elysium.',
  'Night owls ship more. That is just science. Probably.',
  'My glasses are not for seeing. They are for looking smart.',
  'Owls fly almost silently. I hoot loudly to make up for it.',
  'Drag me around on the characters page. I like spinning.'
];
