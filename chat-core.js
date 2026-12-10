// Owly's brain: calls /api/chat (Groq on Vercel), falls back to offline answers.
// A daily usage quota (0-100%) keeps Groq costs low; the server enforces its own caps too.
import { cfg } from './site.js';

const LIMIT = Math.max(1, cfg.dailyMessages || 20);
const KEY = 'owly-usage-v1';
const today = () => new Date().toISOString().slice(0, 10);

function read() {
  try {
    const u = JSON.parse(localStorage.getItem(KEY));
    if (u && u.day === today()) return u;
  } catch {}
  return { day: today(), used: 0 };
}
function write(u) { try { localStorage.setItem(KEY, JSON.stringify(u)); } catch {} }

export function usage() {
  const u = read();
  const used = Math.min(LIMIT, u.used);
  return { used, limit: LIMIT, pct: Math.round((used / LIMIT) * 100), left: LIMIT - used, blocked: used >= LIMIT };
}
export function resetsIn() {
  const now = new Date(), next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const m = Math.round((next - now) / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}
function spend() { const u = read(); u.used += 1; write(u); }
function maxOut() { const u = read(); u.used = LIMIT; write(u); }

export function localReply(q) {
  q = q.toLowerCase();
  if (/elysium/.test(q)) return 'Elysium is my home chain. Fast, cheap, and the sky there is always purple. Hoo.';
  if (/(buy|price|pump|moon|wen|financ)/.test(q)) return 'I am an owl, not a financial advisor. Do your own research and never risk what you cannot afford to lose.';
  if (/\b(ca|contract|address)\b/.test(q)) return cfg.ca ? `The official CA is ${cfg.ca}. Always double-check it on our X.` : 'The CA is coming soon. Only trust the one posted on our official X.';
  if (/(pfp|character|sticker|download|avatar)/.test(q)) return 'Head to the Characters page: pick an Owly, dress him up, and download a PFP or a transparent sticker.';
  if (/(who|what).*(you|owly)/.test(q)) return 'I am Owly: small, round, wears glasses, knows things. The flock mascot of Elysium.';
  if (/(joke|funny|blague)/.test(q)) return 'Why did the owl join Elysium? Because the gas was owl-most zero. …I will see myself out. Hoo.';
  if (/(gm|tweet)/.test(q)) return 'gm flock 🦉 the night shift is over, the owls are still building on Elysium. hoo hoo.';
  if (/^(hi|hello|hey|yo|salut)\b/.test(q)) return 'Hoo hoo! Welcome to the flock.';
  return 'Hmm… *adjusts glasses* … that one needs more reading. Ask me again after midnight.';
}

// Returns { reply, limited }. Every answer counts toward the daily gauge.
export async function askOwly(history) {
  const last = history[history.length - 1]?.content || '';
  if (usage().blocked) return { reply: '', limited: true };
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // only the last few turns are sent: fewer tokens per message
      body: JSON.stringify({ messages: history.slice(-6), ca: cfg.ca })
    });
    if (res.status === 429) { maxOut(); return { reply: '', limited: true }; }
    if (res.ok) {
      const { reply } = await res.json();
      if (reply) { spend(); return { reply }; }
    }
  } catch { /* offline */ }
  await new Promise(r => setTimeout(r, 450 + Math.random() * 450));
  spend(); // every answer counts, so the gauge always reflects real use
  return { reply: localReply(last) };
}
