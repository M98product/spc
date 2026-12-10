// Vercel serverless function: Owly's brain. Set GROQ_API_KEY in the Vercel project settings.
// Without the key, the site falls back to Owly's built-in offline answers.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(503).json({ error: 'no key' });

  const { messages = [], ca = '' } = req.body || {};
  const clean = messages
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-8)
    .map(m => ({ role: m.role, content: m.content.slice(0, 500) }));

  const system = `You are Owly, the tiny, very smart owl mascot of the Owlysium community on the Elysium blockchain.
Personality: warm, playful, a bit nerdy, says "hoo" now and then, wears glasses. Answer in the user's language.
Keep answers short: 1 to 3 sentences.
Never give financial advice, price predictions or tell anyone to buy. If asked, say you are an owl, not an advisor.
${ca ? `The only official $OWLY contract address is ${ca}. Never give any other address.` : 'The $OWLY contract address is not public yet; tell people to only trust the official X account.'}
Never mention or promote other tokens.`;

  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        temperature: 0.8,
        max_tokens: 180,
        messages: [{ role: 'system', content: system }, ...clean]
      })
    });
    if (!r.ok) return res.status(502).json({ error: 'upstream' });
    const data = await r.json();
    res.status(200).json({ reply: data.choices?.[0]?.message?.content?.trim() || '' });
  } catch {
    res.status(500).json({ error: 'failed' });
  }
}
