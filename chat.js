import { createStage, PRESETS } from './owl3d.js';
import { starfield, hoot } from './site.js';
import { askOwly } from './chat-core.js';

document.querySelectorAll('canvas.stars').forEach(c => starfield(c, 2600));
const byId = Object.fromEntries(PRESETS.map(p => [p.id, p]));

const stage = createStage(document.getElementById('chat3d'), {
  owl: byId.classic,
  anchor: () => ({ x: 0.5, y: 0.52 }),
  scale: (w, h) => Math.min(1.1, Math.max(0.55, Math.min(w / 600, h / 520))),
  onPoke: hoot
});

document.querySelectorAll('[data-outfit]').forEach(b => b.addEventListener('click', () => {
  stage.setOwl(byId[b.dataset.outfit]);
  document.querySelectorAll('[data-outfit]').forEach(x => x.setAttribute('aria-pressed', x === b));
  stage.poke();
}));

const KEY = 'owly-chat-v1';
const GREETING = "Hoo! I'm Owly. Ask me about Elysium, the flock, or life as a very small genius.";
let messages = [];
try { messages = JSON.parse(localStorage.getItem(KEY)) || []; } catch { messages = []; }

const log = document.querySelector('.chat-log');
const suggest = document.querySelector('.chat-suggest');
const form = document.querySelector('.chat-compose');
const input = document.getElementById('msg');
const status = document.querySelector('[data-status]');
let busy = false;

function bubble(text, who) {
  const row = document.createElement('div');
  row.className = 'row row-' + who;
  if (who === 'owl') row.innerHTML = '<img class="avatar" src="favicon.svg" alt="">';
  const b = document.createElement('div');
  b.className = 'msg msg-' + who;
  b.textContent = text;
  row.appendChild(b);
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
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
  if (!text || busy) return;
  busy = true;
  suggest.hidden = true;
  messages.push({ role: 'user', content: text });
  bubble(text, 'me');
  const pending = bubble('', 'owl');
  pending.classList.add('typing');
  pending.innerHTML = '<span></span><span></span><span></span>';
  stage.setThinking(true);
  status.textContent = 'Owly is thinking…';

  const reply = await askOwly(messages);

  stage.setThinking(false);
  pending.classList.remove('typing');
  pending.textContent = '';
  stage.talk(Math.min(3, 0.6 + reply.length / 60));
  status.textContent = 'Owly is talking';
  // typewriter
  let i = 0;
  await new Promise(done => {
    const step = () => {
      i = Math.min(reply.length, i + 3);
      pending.textContent = reply.slice(0, i);
      log.scrollTop = log.scrollHeight;
      if (i < reply.length) setTimeout(step, 16); else done();
    };
    step();
  });
  messages.push({ role: 'assistant', content: reply });
  save();
  status.textContent = 'Owly is listening';
  busy = false;
  input.focus();
}

form.addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; autosize(); send(v); });
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
function autosize() { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; }
input.addEventListener('input', autosize);
suggest.querySelectorAll('button').forEach(b => b.addEventListener('click', () => send(b.textContent)));
document.querySelector('[data-new]').addEventListener('click', () => { messages = []; save(); renderAll(); stage.poke(); });

renderAll();
const q = new URLSearchParams(location.search).get('q');
if (q) { window.history.replaceState(null, '', 'chat.html'); send(q); }
