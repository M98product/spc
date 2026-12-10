/* Spacexium — live Elysium feed & gas (technology page) */
(() => {
const { rpc, sig, ago } = window.SPX;
const $ = s => document.querySelector(s);
const hex = h => Number(BigInt(h)); const fmtInt = n => n.toLocaleString('en-US');
let last = null, blocks = [];
function render() {
  const f = $('#feed'); if (!f || !blocks.length) return;
  const shown = new Set([...f.querySelectorAll('.row')].map(r => +r.dataset.n));
  f.innerHTML = blocks.map(b => { const pct = b.limit ? b.used / b.limit * 100 : 0; return `<a href="/explorer/#block/${b.n}" class="row" data-n="${b.n}" style="${shown.has(b.n) ? 'animation:none' : ''}"><span class="bn"><i></i>#${fmtInt(b.n)}</span><span class="mono">${b.tx} ${b.tx === 1 ? 'tx' : 'txs'}</span><span><span class="mono">${fmtInt(b.used)}</span><div class="bar"><i style="width:${Math.max(1, pct).toFixed(1)}%"></i></div></span><span class="age" data-ts="${b.ts}">${ago(b.ts)}</span></a>`; }).join('');
}
setInterval(() => document.querySelectorAll('.age[data-ts]').forEach(a => a.textContent = ago(+a.dataset.ts)), 1000);
let fails = 0;
async function tick() {
  try {
    const [bnH, gpH] = await Promise.all([rpc('eth_blockNumber'), rpc('eth_gasPrice')]);
    const bn = hex(bnH), gasWei = Number(BigInt(gpH)); fails = 0;
    if ($('#g-total')) { $('#g-total').textContent = sig(gasWei * 21000 / 1e18, 3); $('#g-price').textContent = sig(gasWei / 1e9, 4) + ' gwei'; }
    if (last === null || bn > last) {
      const from = last === null ? bn - 5 : Math.max(last + 1, bn - 5);
      const nums = []; for (let n = from; n <= bn; n++) nums.push(n);
      const got = (await Promise.all(nums.map(n => rpc('eth_getBlockByNumber', ['0x' + n.toString(16), false]).catch(() => null)))).filter(Boolean);
      for (const b of got) blocks.push({ n: hex(b.number), tx: b.transactions.length, used: hex(b.gasUsed), limit: hex(b.gasLimit), ts: hex(b.timestamp) });
      blocks.sort((a, b) => b.n - a.n); blocks = blocks.filter((b, i, a) => a.findIndex(x => x.n === b.n) === i).slice(0, 7);
      last = bn; render();
    }
  } catch { if (++fails >= 2 && !blocks.length && $('#feed')) $('#feed').innerHTML = '<div class="empty">Elysium RPC unavailable. Retrying…</div>'; }
}
tick(); setInterval(() => { if (!document.hidden) tick(); }, 3000);
})();
