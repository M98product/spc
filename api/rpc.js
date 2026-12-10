// Vercel serverless function: read-only proxy to the Elysium public RPC.
// The site calls /api/rpc first, then falls back to the public RPC directly.
const UPSTREAM = 'https://rpc.elysium.kinetiq.xyz';
const ALLOWED = new Set([
  'eth_blockNumber',
  'eth_gasPrice',
  'eth_getBlockByNumber',
  'eth_chainId',
  'net_version',
  'eth_feeHistory',
  'eth_getBalance',
  'eth_getCode',
  'eth_getTransactionCount',
  'eth_getTransactionByHash',
  'eth_getTransactionReceipt',
  'eth_getBlockByHash',
  'eth_call',
  'eth_estimateGas',
  'eth_getLogs',
  'eth_maxPriorityFeePerGas'
]);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { res.status(400).json({ error: 'Bad JSON' }); return; }
  }
  const id = body && body.id !== undefined ? body.id : 1;
  if (!body || !ALLOWED.has(body.method)) {
    res.status(400).json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not allowed' } });
    return;
  }
  try {
    const r = await fetch(UPSTREAM, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method: body.method, params: Array.isArray(body.params) ? body.params : [] }),
      signal: AbortSignal.timeout(8000)
    });
    const json = await r.json();
    res.status(200).json(json);
  } catch {
    res.status(502).json({ jsonrpc: '2.0', id, error: { code: -32000, message: 'Upstream unavailable' } });
  }
};
