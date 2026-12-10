(function () {
  const cfg = window.OWLY_CONFIG || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- render every owl placeholder ---------- */
  document.querySelectorAll('[data-owl]').forEach(el => {
    const kind = el.dataset.owl;
    if (kind === 'pfp') return;
    if (kind === 'feature' && el.dataset.bg) el.style.background = el.dataset.bg;
    el.innerHTML = Owl.svg({
      acc: el.dataset.acc || (kind === 'hero' || kind === 'mini' ? 'glasses' : 'none'),
      body: el.dataset.body,
      back: kind === 'back',
      cls: 'owl-' + kind
    });
  });

  /* ---------- links + contract ---------- */
  const setLink = (sel, url) => document.querySelectorAll(sel).forEach(a => {
    if (url) a.href = url;
    else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.title = 'Coming soon'; }
  });
  setLink('[data-buy]', cfg.buyUrl);
  setLink('[data-x]', cfg.xUrl);
  setLink('[data-chat]', cfg.chatUrl);

  const pill = document.querySelector('.ca-pill');
  const caLabel = pill.querySelector('.ca-label');
  pill.querySelector('[data-ca]').textContent = cfg.ca || 'Launching soon on Elysium';
  if (!cfg.ca) pill.disabled = true;
  let caReset;
  pill.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(cfg.ca); caLabel.textContent = 'Copied!'; }
    catch { window.prompt('Copy the contract address', cfg.ca); }
    clearTimeout(caReset); caReset = setTimeout(() => (caLabel.textContent = 'CA'), 1600);
  });

  /* ---------- nav highlight ---------- */
  const links = document.querySelectorAll('nav a');
  const sync = () => links.forEach(a => a.toggleAttribute('aria-current', a.hash === location.hash));
  addEventListener('hashchange', sync); sync();

  /* ---------- starfield ---------- */
  const canvas = document.querySelector('.stars');
  const ctx = canvas.getContext('2d');
  let stars = [];
  function sizeStars() {
    const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1;
    canvas.width = r.width * d; canvas.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    stars = Array.from({ length: Math.round(r.width * r.height / 3800) }, () => ({
      x: Math.random() * r.width, y: Math.random() * r.height * 0.85,
      s: Math.random() * 1.6 + 0.4, p: Math.random() * Math.PI * 2, v: Math.random() * 0.02 + 0.005
    }));
  }
  function drawStars() {
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);
    for (const s of stars) {
      s.p += s.v;
      ctx.globalAlpha = 0.35 + Math.sin(s.p) * 0.35 + 0.3;
      ctx.fillStyle = '#fff6dc';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, 7); ctx.fill();
    }
    if (!reduce) requestAnimationFrame(drawStars);
  }
  sizeStars(); drawStars();
  new ResizeObserver(() => { sizeStars(); if (reduce) drawStars(); }).observe(canvas);

  /* ---------- hero owl: gaze, blink, poke ---------- */
  const heroBtn = document.querySelector('.owl-hero');
  const heroOwl = heroBtn.querySelector('svg');
  const pupils = heroOwl.querySelectorAll('.pupil-l, .pupil-r');
  const lids = heroOwl.querySelectorAll('.lid');

  let target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  addEventListener('pointermove', e => {
    const r = heroOwl.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.45;
    const dx = e.clientX - cx, dy = e.clientY - cy, dist = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, dist / 400);
    target = { x: dx / dist * 11 * k, y: dy / dist * 9 * k };
  });
  (function gaze() {
    cur.x += (target.x - cur.x) * 0.15; cur.y += (target.y - cur.y) * 0.15;
    pupils.forEach(p => p.setAttribute('transform', `translate(${cur.x.toFixed(2)} ${cur.y.toFixed(2)})`));
    requestAnimationFrame(gaze);
  })();

  function blink() {
    heroOwl.classList.add('blinking');
    setTimeout(() => heroOwl.classList.remove('blinking'), 160);
    setTimeout(blink, 2200 + Math.random() * 3500);
  }
  if (!reduce) setTimeout(blink, 1500);

  const facts = [
    'Hoo! Owls can turn their heads about 270°. I use it to watch every chart at once.',
    'Fun fact: a group of owls is called a parliament. This one votes for memes.',
    'I read 400 pages last night. All of them were about Elysium.',
    'Night owls ship more. That is just science. Probably.',
    'My glasses are not for seeing. They are for looking smart.',
    'Owls fly almost silently. I hoot loudly to make up for it.',
    'Poke me again and I will tell you a secret… there is no secret. Hoo.'
  ];
  const bubble = document.querySelector('.bubble');
  let factIdx = 0, bubbleT;
  function say(text) {
    bubble.textContent = text; bubble.hidden = false;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    clearTimeout(bubbleT); bubbleT = setTimeout(() => (bubble.hidden = true), 4200);
  }
  heroBtn.addEventListener('click', () => {
    heroOwl.classList.remove('hop'); void heroOwl.getBBox(); heroOwl.classList.add('hop');
    say(facts[factIdx++ % facts.length]);
    hoot();
  });

  let audio;
  function hoot() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime;
      [0, 0.28].forEach((d, i) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(i ? 430 : 470, t + d);
        o.frequency.exponentialRampToValueAtTime(i ? 300 : 360, t + d + 0.22);
        g.gain.setValueAtTime(0.0001, t + d);
        g.gain.exponentialRampToValueAtTime(0.18, t + d + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
        o.connect(g).connect(audio.destination); o.start(t + d); o.stop(t + d + 0.27);
      });
    } catch { /* sound is optional */ }
  }

  /* ---------- Ask Owly ---------- */
  const chat = document.querySelector('.chat');
  const form = document.querySelector('.chat-form');
  const input = form.querySelector('input');
  const history = [];

  function addMsg(text, who) {
    const d = document.createElement('div');
    d.className = 'msg msg-' + who; d.textContent = text;
    chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d;
  }
  function localReply(q) {
    q = q.toLowerCase();
    if (/elysium/.test(q)) return 'Elysium is my home chain. Fast, cheap, and the sky there is always purple. Hoo.';
    if (/(buy|price|pump|moon|wen)/.test(q)) return 'I am an owl, not a financial advisor. Do your own research and never risk what you cannot lose.';
    if (/(ca|contract|address)/.test(q)) return cfg.ca ? `The official CA is ${cfg.ca}. Always double-check it on our X.` : 'The CA is not out yet. Only trust the one posted on our official X.';
    if (/(who|what).*(you|owly)/.test(q)) return 'I am Owly: small, round, wears glasses, knows things. The flock mascot of Elysium.';
    if (/(hi|hello|hey|yo|salut)/.test(q)) return 'Hoo hoo! Welcome to the flock.';
    return 'Hmm… *adjusts glasses* … that one needs more reading. Ask me again after midnight.';
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const q = input.value.trim(); if (!q) return;
    input.value = ''; addMsg(q, 'me');
    const pending = addMsg('…', 'owl'); pending.classList.add('typing');
    history.push({ role: 'user', content: q });
    let answer;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-8), ca: cfg.ca })
      });
      if (!res.ok) throw new Error(res.status);
      answer = (await res.json()).reply;
    } catch { /* no backend: stay friendly offline */ }
    answer = answer || localReply(q);
    history.push({ role: 'assistant', content: answer });
    pending.classList.remove('typing'); pending.textContent = answer;
    chat.scrollTop = chat.scrollHeight;
  });

  /* ---------- PFP builder ---------- */
  const stage = document.querySelector('.pfp-stage');
  const state = { acc: 'glasses', body: '#6c5ce7', bg: '#c9c3ff' };
  const options = {
    acc: Owl.accessories,
    body: ['#6c5ce7', '#2f86ff', '#47c79b', '#ff8fb1', '#ff9f43', '#3d3d55', '#b08968'],
    bg: ['#c9c3ff', '#ffe3a3', '#b9f3da', '#ffc6d8', '#bfe6ff', '#1b1640', '#ffffff']
  };
  const labels = { none: 'Plain', glasses: 'Glasses', cap: 'Grad cap', headphones: 'Headphones', crown: 'Crown', scarf: 'Scarf', astronaut: 'Astronaut' };

  function renderPfp() {
    stage.innerHTML = Owl.svg({ ...state, cls: 'owl-pfp' });
    document.querySelectorAll('.chips button').forEach(b =>
      b.setAttribute('aria-pressed', state[b.dataset.group] === b.dataset.value));
  }
  Object.entries(options).forEach(([group, vals]) => {
    const box = document.querySelector(`[data-group="${group}"]`);
    vals.forEach(v => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.group = group; b.dataset.value = v;
      if (group === 'acc') b.textContent = labels[v] || v;
      else { b.style.setProperty('--c', v); b.setAttribute('aria-label', `${group === 'bg' ? 'Sky' : 'Feathers'} ${v}`); }
      b.addEventListener('click', () => { state[group] = v; renderPfp(); });
      box.appendChild(b);
    });
  });
  document.querySelector('[data-random]').addEventListener('click', () => {
    for (const k in options) state[k] = options[k][Math.floor(Math.random() * options[k].length)];
    renderPfp();
  });
  document.querySelector('[data-download]').addEventListener('click', () => {
    const svg = Owl.svg({ ...state, noLids: true }).replace('<svg ', '<svg width="1000" height="1000" ');
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 1000;
      c.getContext('2d').drawImage(img, 0, 0, 1000, 1000);
      c.toBlob(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `owly-${state.acc}.png`; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  renderPfp();
})();
