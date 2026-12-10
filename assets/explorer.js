/* Spacexium — live Elysium explorer */
(() => {
const { rpc, esc, short, ago, notify } = window.SPX;
const V = new ethers.Interface(window.SPX_CONTRACTS.AgentVault.abi), F = new ethers.Interface(window.SPX_CONTRACTS.SpacexiumFactory.abi);
const $ = s => document.querySelector(s); const x = $('#xview');
const hex = h => Number(BigInt(h)); const big = h => BigInt(h);
const fmtE = w => { const s = ethers.formatEther(w); const n = Number(s); return n === 0 ? '0' : n < 1e-6 ? s : n.toLocaleString('en-US', { maximumFractionDigits: 8 }); };
const A = a => a ? `<a class="addr" href="#address/${a}">${a}</a>` : '—';
const T = h => `<a class="addr" href="#tx/${h}">${short(h)}</a>`;
const B = n => `<a href="#block/${n}">#${n.toLocaleString('en-US')}</a>`;
const kv = rows => `<div class="detail">${rows.map(([k, v]) => `<div class="k">${k}</div><div>${v}</div>`).join('')}</div>`;
const loading = t => { x.innerHTML = `<div class="panel"><p class="hint" style="margin:0">${t}</p></div>`; };
const fail = (t, e) => { x.innerHTML = `<div class="panel"><h3>${t}</h3><p class="hint">${esc((e && e.message) || 'Elysium RPC unavailable. Try again shortly.')}</p><a class="link" href="#" style="margin-top:14px">Back to latest blocks</a></div>`; };
let timer;

$('#search').onsubmit = e => {
  e.preventDefault(); const q = $('#q').value.trim();
  if (/^\d+$/.test(q)) location.hash = 'block/' + q;
  else if (/^0x[0-9a-fA-F]{64}$/.test(q)) location.hash = 'tx/' + q;
  else if (/^0x[0-9a-fA-F]{40}$/.test(q)) location.hash = 'address/' + q;
  else notify('Enter a block number, a 66-char tx hash or a 42-char address', 3000);
};

async function home() {
  loading('Reading the latest blocks…');
  const draw = async () => {
    const n = hex(await rpc('eth_blockNumber'));
    const blocks = (await Promise.all([...Array(10)].map((_, i) => rpc('eth_getBlockByNumber', ['0x' + (n - i).toString(16), true]).catch(() => null)))).filter(Boolean);
    const txs = blocks.flatMap(b => b.transactions.map(t => ({ ...t, ts: hex(b.timestamp) }))).slice(0, 12);
    const gp = await rpc('eth_gasPrice').catch(() => null);
    x.innerHTML = `<div class="kpis"><div><span>Latest block</span><b>#${n.toLocaleString('en-US')}</b></div><div><span>Gas price</span><b>${gp ? (Number(big(gp)) / 1e9).toPrecision(3) + ' gwei' : '—'}</b></div><div><span>Txs (last 10 blocks)</span><b>${blocks.reduce((s, b) => s + b.transactions.length, 0)}</b></div><div><span>Chain</span><b>Elysium · 99901</b></div></div>
    <div class="split2" style="margin-top:14px">
      <div><h3 style="font-family:var(--display);font-size:22px;letter-spacing:-.03em;margin:10px 0 12px">Latest blocks</h3><div class="list">${blocks.map(b => `<a class="li" style="grid-template-columns:1fr auto auto" href="#block/${hex(b.number)}"><span class="nm"><span class="av">BK</span>#${hex(b.number).toLocaleString('en-US')}</span><span class="muted">${b.transactions.length} txs</span><span class="muted addr" data-ts="${hex(b.timestamp)}">${ago(hex(b.timestamp))}</span></a>`).join('')}</div></div>
      <div><h3 style="font-family:var(--display);font-size:22px;letter-spacing:-.03em;margin:10px 0 12px">Latest transactions</h3><div class="list">${txs.length ? txs.map(t => `<a class="li" style="grid-template-columns:1fr auto" href="#tx/${t.hash}"><span><span class="addr">${short(t.hash)}</span><br><span class="muted addr">${short(t.from)} → ${t.to ? short(t.to) : 'contract creation'}</span></span><span class="addr">${fmtE(big(t.value))} HYPE</span></a>`).join('') : '<div class="empty">No transactions in the last 10 blocks.</div>'}</div></div>
    </div>`;
  };
  try { await draw(); clearInterval(timer); timer = setInterval(() => { if (!document.hidden && !location.hash.replace('#', '')) draw().catch(() => {}); }, 5000); }
  catch (e) { fail('Explorer unavailable', e); }
}

async function block(n) {
  loading('Reading block #' + n + '…');
  try {
    const b = await rpc('eth_getBlockByNumber', ['0x' + Number(n).toString(16), true]);
    if (!b) throw new Error('Block not found (yet).');
    const N = hex(b.number);
    x.innerHTML = `<h2 class="h2" style="font-size:44px">Block #${N.toLocaleString('en-US')}</h2><div style="margin:14px 0 18px;display:flex;gap:8px"><a class="pillbtn" href="#block/${N - 1}" style="display:inline-flex;align-items:center">← ${N - 1}</a><a class="pillbtn" href="#block/${N + 1}" style="display:inline-flex;align-items:center">${N + 1} →</a></div>` +
      kv([['Hash', `<span class="addr">${b.hash}</span>`], ['Time', new Date(hex(b.timestamp) * 1000).toLocaleString() + ' · ' + ago(hex(b.timestamp))], ['Transactions', b.transactions.length], ['Gas used', hex(b.gasUsed).toLocaleString('en-US') + ' / ' + hex(b.gasLimit).toLocaleString('en-US')], ['Base fee', b.baseFeePerGas ? (Number(big(b.baseFeePerGas)) / 1e9).toPrecision(4) + ' gwei' : '—'], ['Proposer', A(b.miner)], ['Parent', `<a class="addr" href="#block/${N - 1}">${b.parentHash}</a>`]]) +
      (b.transactions.length ? `<h3 style="font-family:var(--display);font-size:22px;margin:30px 0 12px">Transactions</h3><div class="list">${b.transactions.map(t => `<a class="li" style="grid-template-columns:1fr auto" href="#tx/${t.hash}"><span><span class="addr">${t.hash}</span><br><span class="muted addr">${short(t.from)} → ${t.to ? short(t.to) : 'contract creation'}</span></span><span class="addr">${fmtE(big(t.value))} HYPE</span></a>`).join('')}</div>` : '');
  } catch (e) { fail('Block not found', e); }
}

function decodeInput(to, input) {
  if (!input || input === '0x') return '';
  for (const [I, n] of [[V, 'AgentVault'], [F, 'SpacexiumFactory']]) { try { const d = I.parseTransaction({ data: input }); if (d) return `${n}.${d.name}(${d.args.map(a => esc(typeof a === 'bigint' ? a.toString() : String(a))).join(', ')})`; } catch {} }
  return '';
}
function decodeLog(l) {
  for (const [I, n] of [[V, 'AgentVault'], [F, 'Factory']]) { try { const p = I.parseLog(l); if (p) return `${n} · ${p.name}(${p.args.map(a => esc(typeof a === 'bigint' ? a.toString() : String(a))).join(', ')})`; } catch {} }
  return null;
}

async function tx(h) {
  loading('Reading transaction…');
  try {
    const [t, r] = await Promise.all([rpc('eth_getTransactionByHash', [h]), rpc('eth_getTransactionReceipt', [h]).catch(() => null)]);
    if (!t) throw new Error('Transaction not found. It may still be pending, or belong to another chain.');
    const fee = r ? big(r.gasUsed) * big(r.effectiveGasPrice || t.gasPrice || '0x0') : null;
    const dec = decodeInput(t.to, t.input);
    const logs = r ? r.logs.map(l => decodeLog(l)).filter(Boolean) : [];
    x.innerHTML = `<h2 class="h2" style="font-size:44px">Transaction</h2><div style="margin:14px 0 18px">${r ? (r.status === '0x1' ? '<span class="badge2 ok">✓ success</span>' : '<span class="badge2 bad">✗ reverted</span>') : '<span class="badge2">pending</span>'}</div>` +
      kv([['Hash', `<span class="addr" data-copy="${t.hash}" style="cursor:pointer">${t.hash}</span>`], ['Block', t.blockNumber ? B(hex(t.blockNumber)) : 'pending'], ['From', A(t.from)], ['To', t.to ? A(t.to) : (r && r.contractAddress ? 'Created ' + A(r.contractAddress) : 'contract creation')], ['Value', fmtE(big(t.value)) + ' HYPE'], ['Fee', fee !== null ? fmtE(fee) + ' HYPE' : '—'], ['Gas used', r ? hex(r.gasUsed).toLocaleString('en-US') : '—'], ['Nonce', hex(t.nonce)], ...(dec ? [['Call', `<span class="addr">${dec}</span>`]] : []), ['Input', `<span class="addr" style="font-size:11.5px">${t.input.length > 400 ? t.input.slice(0, 400) + '…' : t.input}</span>`]]) +
      (logs.length ? `<h3 style="font-family:var(--display);font-size:22px;margin:30px 0 12px">Spacexium receipts</h3><div class="list">${logs.map(l => `<div class="li" style="grid-template-columns:1fr"><span class="addr" style="font-size:12.5px">${l}</span></div>`).join('')}</div>` : '');
  } catch (e) { fail('Transaction not found', e); }
}

async function address(a) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) return fail('Invalid address');
  loading('Reading address…');
  try {
    const [bal, nonce, code] = await Promise.all([rpc('eth_getBalance', [a, 'latest']), rpc('eth_getTransactionCount', [a, 'latest']), rpc('eth_getCode', [a, 'latest'])]);
    const isC = code && code !== '0x';
    let vault = null;
    if (isC) { try { const r = await rpc('eth_call', [{ to: a, data: V.encodeFunctionData('symbol') }, 'latest']); const n = await rpc('eth_call', [{ to: a, data: V.encodeFunctionData('name') }, 'latest']); await rpc('eth_call', [{ to: a, data: V.encodeFunctionData('sharePrice') }, 'latest']); vault = { symbol: V.decodeFunctionResult('symbol', r)[0], name: V.decodeFunctionResult('name', n)[0] }; } catch {} }
    x.innerHTML = `<h2 class="h2" style="font-size:44px">${vault ? esc(vault.name) : isC ? 'Contract' : 'Address'}</h2><div style="margin:14px 0 18px;display:flex;gap:8px;flex-wrap:wrap">${vault ? `<span class="badge2 ok">Spacexium agent vault · $${esc(vault.symbol)}</span><a class="btn btn-dark btn-sm" href="/app/#vault/${a}"><span class="lbl"><span>Open in the app</span><span>Open in the app</span></span></a>` : `<span class="badge2">${isC ? 'contract' : 'wallet'}</span>`}</div>` +
      kv([['Address', `<span class="addr" data-copy="${a}" style="cursor:pointer">${a}</span>`], ['Balance', fmtE(big(bal)) + ' HYPE'], ['Nonce', hex(nonce)], ['Bytecode', isC ? ((code.length - 2) / 2).toLocaleString('en-US') + ' bytes' : 'none']]) +
      `<p class="hint" style="margin-top:16px">Full transaction history needs an indexer; use the block view or the <a class="link" href="${window.SPX.ELYSIUM.explorer}" target="_blank" rel="noopener">Elysium explorer ↗</a>.</p>`;
  } catch (e) { fail('Address unavailable', e); }
}

function route() {
  clearInterval(timer); scrollTo({ top: 0, behavior: 'smooth' });
  const h = location.hash.replace(/^#/, '');
  const [k, v] = h.split('/');
  if (k === 'block' && /^\d+$/.test(v)) return block(v);
  if (k === 'tx' && /^0x[0-9a-fA-F]{64}$/.test(v)) return tx(v);
  if (k === 'address' && v) return address(v);
  return home();
}
setInterval(() => document.querySelectorAll('[data-ts]').forEach(a => a.textContent = ago(+a.dataset.ts)), 1000);
addEventListener('hashchange', route); route();
})();
