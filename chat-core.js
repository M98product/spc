// Owly's brain: calls /api/chat (Groq on Vercel), falls back to offline answers.
import { cfg } from './site.js';

export function localReply(q) {
  q = q.toLowerCase();
  if (/elysium/.test(q)) return 'Elysium is my home chain. Fast, cheap, and the sky there is always purple. Hoo.';
  if (/(buy|price|pump|moon|wen|financ)/.test(q)) return 'I am an owl, not a financial advisor. Do your own research and never risk what you cannot afford to lose.';
  if (/\b(ca|contract|address)\b/.test(q)) return cfg.ca ? `The official CA is ${cfg.ca}. Always double-check it on our X.` : 'The CA is not out yet. Only trust the one posted on our official X.';
  if (/(pfp|character|sticker|download|avatar)/.test(q)) return 'Head to the Characters page: pick an Owly, dress him up, and download a PFP or a transparent sticker.';
  if (/(who|what).*(you|owly)/.test(q)) return 'I am Owly: small, round, wears glasses, knows things. The flock mascot of Elysium.';
  if (/(joke|funny|blague)/.test(q)) return 'Why did the owl join Elysium? Because the gas was owl-most zero. …I will see myself out. Hoo.';
  if (/^(hi|hello|hey|yo|salut|gm)\b/.test(q)) return 'Hoo hoo! Welcome to the flock.';
  return 'Hmm… *adjusts glasses* … that one needs more reading. Ask me again after midnight.';
}

export async function askOwly(history) {
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history.slice(-12), ca: cfg.ca })
    });
    if (res.ok) {
      const { reply } = await res.json();
      if (reply) return reply;
    }
  } catch { /* offline */ }
  await new Promise(r => setTimeout(r, 500 + Math.random() * 500));
  return localReply(history[history.length - 1]?.content || '');
}
