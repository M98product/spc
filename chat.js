import { createStage, PRESETS } from './owl3d.js';
import { hoot, task } from './site.js';
import { mountSky } from './sky.js';
import { askOwly, usage, resetsIn } from './chat-core.js';

const stageDone = task('stage');
document.querySelectorAll('canvas.sky').forEach(c => mountSky(c, { night: +(c.dataset.night || 0) }));
const byId = Object.fromEntries(PRESETS.map(p => [p.id, p]));

const stage = createStage(document.getElementById('chat3d'), {
  owl: byId.classic,
  perch: 'branch',
  anchor: () => ({ x: 0.42, y: 0.6 }),
  scale: (w, h) => Math.min(1.1, Math.max(0.55, Math.min(w / 600, h / 520))),
  onPoke: hoot
});
requestAnimationFrame(() => requestAnimationFrame(stageDone));

document.querySelectorAll('[data-outfit]').forEach(b => b.addEventListener('click', () => {
  stage.setOwl(byId[b.dataset.outfit]);
  document.querySelectorAll('[data-outfit]').forEach(x => x.setAttribute('aria-pressed', x === b));
  stage.poke();
}));

const KEY = 'owly-chat-v1';
const GREETING = "Hoo! I'm Owly. Ask me about Elysium, the flock, or life as a very small genius.";
let messages = [];
try { messages = JSON.parse(localStorage.getItem(KEY)) || []; } catch { messages = []; }
if (!Array.isArray(messages)) messages = [];

const log = document.querySelector('.chat-log');
const suggest = document.querySelector('.chat-suggest');
const form = document.querySelector('.chat-compose');
const input = document.getElementById('msg');
const sendBtn = form.querySelector('button[type="submit"]');
const status = document.querySelector('[data-status]');
const limitNote = document.querySelector('[data-limit]');
let busy = false;
const queue = []; // messages typed while Owly is still answering

/* usage gauge 0-100% */
function renderUsage() {
  const u = usage();
  const box = document.querySelector('[data-usage]');
  document.querySelector('[data-usage-pct]').textContent = u.pct + '%';
  document.querySelector('[data-usage-bar]').style.transform = `scaleX(${u.pct / 100})`;
  document.querySelector('[data-usage-sub]').textContent = u.blocked
    ? `Resets in ${resetsIn()}`
    : `${u.left} message${u.left === 1 ? '' : 's'} left today`;
  box.dataset.level = u.pct >= 100 ? 'max' : u.pct >= 75 ? 'high' : u.pct >= 40 ? 'mid' : 'low';
  box.title = `You used ${u.used} of ${u.limit} AI messages today (${u.pct}%). Resets at midnight.`;
  limitNote.hidden = !u.blocked;
  limitNote.querySelector('[data-resets]').textContent = resetsIn();
  input.disabled = u.blocked;
  sendBtn.disabled = u.blocked;
  input.placeholder = u.blocked ? 'Owly is resting until midnight…' : 'Message Owly…';
  suggest.querySelectorAll('button').forEach(b => (b.disabled = u.blocked));
}
setInterval(renderUsage, 60000);

function bubble(text, who) {
  const row = document.createElement('div');
  row.className = 'row row-' + who;
  if (who === 'owl') row.innerHTML = '<img class="avatar" src="favicon.svg" alt="">';
  const b = document.createElement('div');
  b.className = 'msg msg-' + who;
  b.textContent = text;
  row.appendChild(b);
  log.appendChild(row);
  log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
  return b;
}
function renderAll() {
  log.innerHTML = '';
  bubble(GREETING, 'owl');
  for (const m of messages) bubble(m.content, m.role === 'user' ? 'me' : 'owl');
  suggest.hidden = messages.length > 0;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(messages.slice(-40))); } catch {} }

async function send(text) {
  text = text.trim();
  if (!text || usage().blocked) return;
  if (busy) { queue.push(text); bubble(text, 'me').parentElement.classList.add('queued'); return; }
  return run(text, false);
}
async function run(text, shown) {
  busy = true;
  suggest.hidden = true;
  messages.push({ role: 'user', content: text });
  if (!shown) bubble(text, 'me');
  const pending = bubble('', 'owl');
  pending.classList.add('typing');
  pending.innerHTML = '<span></span><span></span><span></span>';
  stage.setThinking(true);
  status.textContent = 'Owly is thinking…';

  const { reply, limited } = await askOwly(messages);
  stage.setThinking(false);
  pending.classList.remove('typing');

  if (limited) {
    messages.pop();
    pending.parentElement.remove();
    status.textContent = 'Owly is resting';
    busy = false;
    queue.length = 0;
    renderUsage();
    save();
    return;
  }

  renderUsage(); // gauge moves as soon as the answer arrives
  pending.textContent = '';
  stage.talk(Math.min(3, 0.6 + reply.length / 60));
  status.textContent = 'Owly is talking';
  // time-based typewriter (~70 chars/s): never lags, even on slow devices
  const t0 = performance.now();
  await new Promise(done => {
    const step = now => {
      const i = Math.min(reply.length, Math.ceil(((now - t0) / 1000) * 70));
      pending.textContent = reply.slice(0, i);
      log.scrollTop = log.scrollHeight;
      if (i < reply.length && !document.hidden) requestAnimationFrame(step);
      else { pending.textContent = reply; done(); }
    };
    requestAnimationFrame(step);
  });
  stage.smile(1);
  messages.push({ role: 'assistant', content: reply });
  save();
  status.textContent = 'Owly is listening';
  busy = false;
  renderUsage();
  if (queue.length && !usage().blocked) {
    log.querySelector('.row.queued')?.classList.remove('queued');
    return run(queue.shift(), true);
  }
  if (!usage().blocked) input.focus();
}

form.addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; autosize(); send(v); });
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
function autosize() { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; }
input.addEventListener('input', autosize);
suggest.querySelectorAll('button').forEach(b => b.addEventListener('click', () => send(b.textContent)));
document.querySelector('[data-new]').addEventListener('click', () => {
  if (busy) return;
  messages = []; save(); renderAll(); stage.poke();
});

renderAll();
renderUsage();
const q = new URLSearchParams(location.search).get('q');
if (q) { window.history.replaceState(null, '', 'chat.html'); send(q); }
