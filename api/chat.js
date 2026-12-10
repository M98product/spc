// Vercel serverless function: Owly's brain (Groq). Set GROQ_API_KEY in the Vercel project.
// Token savings:
//  - small fast model by default (llama-3.1-8b-instant), override with GROQ_MODEL
//  - short system prompt, max 6 turns of history, 280 chars per message, 110 output tokens
//  - per-visitor daily cap (OWLY_DAILY_PER_IP, default 20) and a global daily cap per instance
//    (OWLY_DAILY_TOTAL, default 1500). Over the cap the API answers 429 and the site shows 100%.
const PER_IP = +process.env.OWLY_DAILY_PER_IP || 20;
const TOTAL = +process.env.OWLY_DAILY_TOTAL || 1500;
const day = () => new Date().toISOString().slice(0, 10);
let bucket = { day: day(), total: 0, ips: new Map() };

function allow(ip) {
  if (bucket.day !== day()) bucket = { day: day(), total: 0, ips: new Map() };
  const n = bucket.ips.get(ip) || 0;
  if (n >= PER_IP || bucket.total >= TOTAL) return false;
  bucket.ips.set(ip, n + 1);
  bucket.total += 1;
  return true;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(503).json({ error: 'no key' });

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
  if (!allow(ip)) return res.status(429).json({ error: 'limit' });

  const { messages = [], ca = '' } = req.body || {};
  const clean = messages
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-6)
    .map(m => ({ role: m.role, content: m.content.slice(0, 280) }));
  if (!clean.length) return res.status(400).json({ error: 'empty' });

  const system = `You are Owly, the tiny smart owl mascot of Owlysium on the Elysium chain. Warm, playful, nerdy, says "hoo" sometimes. Reply in the user's language, 1-2 short sentences. No financial advice or price talk, never name other tokens. ${ca ? `Official CA: ${ca}.` : 'CA not public yet; trust only the official X.'}`;

  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
        temperature: 0.8,
        max_tokens: 110,
        messages: [{ role: 'system', content: system }, ...clean]
      })
    });
    if (r.status === 429) return res.status(429).json({ error: 'limit' });
    if (!r.ok) return res.status(502).json({ error: 'upstream' });
    const data = await r.json();
    res.status(200).json({ reply: data.choices?.[0]?.message?.content?.trim() || '' });
  } catch {
    res.status(500).json({ error: 'failed' });
  }
}
