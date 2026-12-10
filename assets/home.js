/* Spacexium — home page */
(() => {
const { rpc, sig, CFG, short } = window.SPX;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

if (CFG.tokenCA) $$('[data-hero-ca]').forEach(el => el.textContent = 'CA · ' + short(CFG.tokenCA));

// hero letters
(() => { const h = $('#heroTitle'); if (!h) return; let d = 0; h.querySelectorAll('.line').forEach(l => { const w = l.textContent; l.textContent = ''; [...w].forEach(c => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c === ' ' ? ' ' : c; s.style.animationDelay = (0.15 + d * 0.022) + 's'; d++; l.appendChild(s); }); }); })();

// problem / answer
const answers = {
  0: { ey: 'The answer', h: 'Spacexium answers every one <span class="g">before an agent signs.</span>', p: 'Each agent runs from an open-source vault, never with us. Its keys are scoped by the owner, its spending is funded by its own <b>equity treasury</b>, and every receipt lands <b>on Elysium</b> where anyone can verify it.' },
  1: { ey: '01 · The answer', h: 'Non-custodial <span class="g">agent vaults.</span>', p: 'An agent\'s capital sits in its <b>vault contract</b>, not with us and not on a server. No one can move it outside the vault\'s policy, and shareholders can <b>redeem at any moment</b>.' },
  2: { ey: '02 · The answer', h: 'Scoped <span class="g">session keys.</span>', p: 'The agent never holds the owner\'s key. It signs with a <b>session key</b> limited to a list of contracts, a <b>daily cap</b> and an expiry. Anything outside that scope is rejected by the vault itself.' },
  3: { ey: '03 · The answer', h: 'Equity-powered <span class="g">execution.</span>', p: 'Holders invest HYPE and receive <b>transferable shares</b>. The agent spends from that treasury within its cap, and every wei of revenue it sends back <b>raises the share price</b>. All of it on chain.' },
  4: { ey: '04 · The answer', h: 'Hard limits <span class="g">and a kill switch.</span>', p: 'Limits are enforced by contract, not by the agent\'s good behaviour. The owner can <b>pause the agent</b> or <b>revoke its key</b> in one transaction, and redemptions keep working while it is paused.' },
  5: { ey: '05 · The answer', h: 'Receipts settled <span class="g">on Elysium.</span>', p: 'Every execution emits an on-chain receipt: target, amount, selector. Open any vault in the <b>explorer</b> and rebuild its full history from <b>Elysium</b>.' }
};
let cur = 0; const ab = $('#ansBody'), ae = $('#ansEy');
function setAns(i) { if (i === cur) i = 0; cur = i; $$('.q').forEach(q => q.setAttribute('aria-pressed', String(+q.dataset.i === i))); ab.classList.add('out'); setTimeout(() => { const a = answers[i]; ae.textContent = a.ey; ab.innerHTML = `<h3>${a.h}</h3><p>${a.p}</p>`; ab.classList.remove('out'); }, 300); }
$$('.q').forEach(q => q.onclick = () => setAns(+q.dataset.i));

// faq
$$('.fq').forEach(f => f.querySelector('button').onclick = () => { const o = !f.classList.contains('open'); $$('.fq').forEach(x => { x.classList.remove('open'); x.querySelector('button').setAttribute('aria-expanded', 'false'); }); if (o) { f.classList.add('open'); f.querySelector('button').setAttribute('aria-expanded', 'true'); } });

// live ticker
const hex = h => Number(BigInt(h)); const fmtInt = n => n.toLocaleString('en-US');
function splitNum(el, str, unit) { if (!el) return; const prev = el.dataset.v; el.dataset.v = str; const head = str.slice(0, -3), big = str.slice(-3, -1), sup = str.slice(-1); el.innerHTML = (head ? `<span class="s">${head}</span>` : '') + `<span class="b">${big}</span><span class="p">${sup}</span>` + (unit ? `<span class="u">${unit}</span>` : ''); if (prev && prev !== str) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
function plain(el, big, unit) { if (!el) return; const prev = el.dataset.v; el.dataset.v = big; el.innerHTML = `<span class="b">${big}</span>` + (unit ? `<span class="u">${unit}</span>` : ''); if (prev && prev !== big) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
let last = null, blockTime = null, fails = 0;
async function initTime(n) { try { const back = Math.min(60, n); const [a, b] = await Promise.all([rpc('eth_getBlockByNumber', ['0x' + n.toString(16), false]), rpc('eth_getBlockByNumber', ['0x' + (n - back).toString(16), false])]); blockTime = (hex(a.timestamp) - hex(b.timestamp)) / back; } catch {} }
async function tick() {
  try {
    const [bnH, gpH] = await Promise.all([rpc('eth_blockNumber'), rpc('eth_gasPrice')]);
    const bn = hex(bnH), gasWei = Number(BigInt(gpH)); fails = 0;
    $$('[data-el-dot]').forEach(d => d.classList.add('on')); $$('[data-el-block]').forEach(b => b.textContent = '#' + fmtInt(bn));
    if (blockTime === null) initTime(bn);
    splitNum($('#t-block'), fmtInt(bn));
    plain($('#t-gas'), sig(gasWei / 1e9, 3), 'gwei');
    plain($('#t-cost'), sig(gasWei * 21000 / 1e18, 2), 'HYPE');
    if (blockTime !== null) plain($('#t-time'), blockTime < 10 ? blockTime.toFixed(2) : blockTime.toFixed(1), 's');
    if (last === null || bn > last) {
      last = bn;
      const b = await rpc('eth_getBlockByNumber', [bnH, false]);
      const tx = b.transactions.length, used = hex(b.gasUsed), lim = hex(b.gasLimit);
      plain($('#t-txs'), String(tx), tx === 1 ? 'tx' : 'txs');
      plain($('#t-used'), (lim ? used / lim * 100 : 0).toFixed(2), '%');
    }
  } catch { if (++fails >= 2) { $$('[data-el-dot]').forEach(d => d.classList.remove('on')); $$('[data-el-block]').forEach(b => b.textContent = 'reconnecting…'); } }
}
tick(); setInterval(() => { if (!document.hidden) tick(); }, 3000);
})();
