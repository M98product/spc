/* Spacexium — shared runtime: nav, price, CA, footer, reveal, RPC */
(() => {
const CFG = window.SPX_CONFIG || {};
const ELYSIUM = { id: 99901, name: 'Elysium', rpc: 'https://rpc.elysium.kinetiq.xyz', explorer: 'https://elysium.kinetiq.xyz/explorer', symbol: 'HYPE' };

/* ---------- icon sprite ---------- */
const sprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="logo" viewBox="0 0 48 48"><g transform="rotate(-24 24 24)" fill="none">
<path d="M3.5 24 A20.5 6.6 0 0 1 44.5 24" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>
<circle cx="24" cy="24" r="11.2" fill="currentColor"/>
<path d="M3.5 24 A20.5 6.6 0 0 0 44.5 24" stroke="var(--logo-bg,#f2f2f2)" stroke-width="7" stroke-linecap="round"/>
<path d="M3.5 24 A20.5 6.6 0 0 0 44.5 24" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>
<path d="M6 26.2 A20.5 6.6 0 0 0 42 26.2" stroke="var(--logo-bg,#f2f2f2)" stroke-width="1.1" stroke-dasharray="0.7 1.5"/></g></symbol>
<symbol id="planet-line" viewBox="0 0 400 400"><g fill="none" stroke="currentColor" stroke-width="2">
<ellipse cx="200" cy="200" rx="190" ry="58"/><ellipse cx="200" cy="200" rx="168" ry="48" stroke-width="1" stroke-dasharray="2 5"/>
<circle cx="200" cy="200" r="105"/><ellipse cx="200" cy="200" rx="105" ry="30" stroke-width="1" opacity=".5"/><ellipse cx="200" cy="200" rx="40" ry="105" stroke-width="1" opacity=".5"/></g></symbol>
<symbol id="arr" viewBox="0 0 16 16"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="ext" viewBox="0 0 16 16"><path d="M5 11l6-6M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="plus" viewBox="0 0 16 16"><path d="M8 3.5v9M3.5 8h9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></symbol>
<symbol id="copy" viewBox="0 0 16 16"><rect x="5" y="5" width="8.5" height="8.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 10.5V4a1.5 1.5 0 0 1 1.5-1.5H10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></symbol>
</defs></svg>`;
document.body.insertAdjacentHTML('afterbegin', sprite);

const page = document.body.dataset.page || 'home';
const lbl = t => `<span class="lbl"><span>${t}</span><span>${t}</span></span>`;
const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
const links = [['technology', '/technology/', 'Technology'], ['developers', '/developers/', 'Developers'], ['docs', '/docs/', 'Docs'], ['explorer', '/explorer/', 'Explorer'], ['app', '/app/', 'Agents']];

/* ---------- header ---------- */
const header = document.createElement('header');
header.className = 'nav'; header.id = 'nav';
header.innerHTML = `<div class="nav-in">
  <a href="/" class="brand" aria-label="Spacexium home"><svg><use href="#logo"/></svg>spacexium</a>
  <nav class="nav-links" aria-label="Main">${links.map(([k, h, t]) => `<a href="${h}" class="${k === page ? 'on' : ''}">${t}</a>`).join('')}</nav>
  <div class="nav-right">
    <div class="status"><span class="dot" data-el-dot></span><img src="/assets/elysium.png" alt="" width="18" height="18" style="border-radius:50%"><span>Elysium<b data-el-block>connecting…</b></span></div>
    <div class="px">
      <span class="price" title="$${CFG.tokenSymbol || 'SPACEXIUM'} price"><span class="sx"><svg><use href="#logo"/></svg></span><b>$${CFG.tokenSymbol || 'SPACEXIUM'}</b><span class="v" data-price>—</span><span class="ch" data-change></span></span>
      <button class="ca ${CFG.tokenCA ? '' : 'soon'}" data-ca type="button">CA <span>${CFG.tokenCA ? short(CFG.tokenCA) : 'soon'}</span><i><svg><use href="#copy"/></svg></i></button>
    </div>
    <a href="/app/" class="btn btn-dark btn-sm">${lbl('Launch app')}</a>
    <button class="burger" aria-label="Menu" aria-expanded="false" data-burger><svg width="16" height="16" viewBox="0 0 16 16"><path d="M2 5h12M2 11h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
  </div></div>`;
document.body.prepend(header);
const mob = document.createElement('div');
mob.className = 'mob';
mob.innerHTML = `<a href="/">Home</a>${links.map(([, h, t]) => `<a href="${h}">${t}</a>`).join('')}
  <div class="mob-px"><span class="price"><span class="sx"><svg><use href="#logo"/></svg></span><b>$${CFG.tokenSymbol || 'SPACEXIUM'}</b><span class="v" data-price>—</span></span><button class="ca ${CFG.tokenCA ? '' : 'soon'}" data-ca type="button">CA <span>${CFG.tokenCA ? short(CFG.tokenCA) : 'soon'}</span><i><svg><use href="#copy"/></svg></i></button></div>`;
header.after(mob);
const burger = header.querySelector('[data-burger]');
burger.onclick = () => { const o = mob.classList.toggle('open'); burger.setAttribute('aria-expanded', o); };
mob.querySelectorAll('a').forEach(a => a.onclick = () => mob.classList.remove('open'));
const onScroll = () => header.classList.toggle('pill', scrollY > 60);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

/* ---------- footer ---------- */
if (!document.body.hasAttribute('data-no-footer')) {
  const f = document.createElement('footer');
  f.innerHTML = `<section class="cta"><div class="wrap"><div class="cta-card reveal"><div class="cta-in">
    <div><h2>The agents are<br>clocking in.</h2><p>Spacexium is building in the open on Elysium. Deploy an agent vault today, read the parent chain live, and be ready when the L3 opens.</p>
    <a href="/app/" class="btn btn-white">${lbl('Launch an agent')}<svg class="arrow"><use href="#arr"/></svg></a></div>
    <div class="fcols">
      <div><h6>Network</h6><a href="/technology/">Technology</a><a href="/explorer/">Explorer</a><a href="/app/">Agent vaults</a></div>
      <div><h6>Build</h6><a href="/developers/">Developers</a><a href="/docs/">Documentation</a><a href="/docs/#contracts">Contracts</a></div>
      <div><h6>Project</h6><a href="${(CFG.links || {}).x || '#'}" target="_blank" rel="noopener">X<span class="ext">↗</span></a><a href="${(CFG.links || {}).github || '#'}" target="_blank" rel="noopener">GitHub<span class="ext">↗</span></a><a href="${ELYSIUM.explorer}" target="_blank" rel="noopener">Elysium<span class="ext">↗</span></a></div>
    </div></div>
    <div class="cta-bottom"><span>Spacexium — an independent EVM L3 on Elysium.</span><span>Equity-powered execution for the agent economy.</span></div></div></div></section>
    <section class="mega" aria-label="Spacexium"><svg class="ghost"><use href="#planet-line"/></svg><div class="word"><svg><use href="#logo"/></svg>spacexium</div>
    <p>Spacexium is software in development. Its contracts have not been audited. Agent vaults run on Elysium today; the Spacexium L3 is not yet open. Live figures come from Elysium's public RPC. Nothing on this site is investment advice.</p></section>`;
  document.body.append(f);
}

/* ---------- toast & copy ---------- */
const toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); document.body.append(toast);
let tt;
function notify(m, ms = 2000) { toast.textContent = m; toast.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('show'), ms); }
async function copy(t, label) { try { await navigator.clipboard.writeText(t); notify(label || 'Copied'); } catch { notify('Select the text to copy it.'); } }
document.querySelectorAll('[data-ca]').forEach(b => b.onclick = () => CFG.tokenCA ? copy(CFG.tokenCA, 'Contract address copied') : notify('CA announced at launch on X'));
document.addEventListener('click', e => { const el = e.target.closest('[data-copy]'); if (el) copy(el.dataset.copy, 'Copied'); });

/* ---------- reveal ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
const observe = root => (root || document).querySelectorAll('.reveal:not(.in)').forEach(el => io.observe(el));
observe();

/* ---------- RPC (proxy first, then public) ---------- */
const RPCS = ['/api/rpc', ELYSIUM.rpc]; let good = null;
async function rpc(method, params = []) {
  const order = good === null ? [0, 1] : [good, 1 - good];
  let lastErr;
  for (const i of order) {
    if (i === 0 && location.protocol === 'file:') continue;
    try {
      const r = await fetch(RPCS[i], { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(9000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j.error) throw new Error(j.error.message || 'RPC error');
      good = i; return j.result;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('RPC unavailable');
}

/* ---------- Elysium status in nav ---------- */
let navFails = 0;
async function navTick() {
  try {
    const n = Number(BigInt(await rpc('eth_blockNumber'))); navFails = 0;
    document.querySelectorAll('[data-el-dot]').forEach(d => d.classList.add('on'));
    document.querySelectorAll('[data-el-block]').forEach(b => b.textContent = '#' + n.toLocaleString('en-US'));
  } catch { if (++navFails >= 2) { document.querySelectorAll('[data-el-dot]').forEach(d => d.classList.remove('on')); document.querySelectorAll('[data-el-block]').forEach(b => b.textContent = 'reconnecting…'); } }
}
if (page !== 'home') { navTick(); setInterval(() => { if (!document.hidden) navTick(); }, 6000); }

/* ---------- live token price (DexScreener) ---------- */
function fmtUsd(x) {
  if (!isFinite(x) || x <= 0) return '—';
  if (x >= 1) return '$' + x.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const d = Math.min(10, 3 - Math.floor(Math.log10(x)));
  return '$' + x.toFixed(d);
}
async function priceTick() {
  if (!CFG.tokenCA) { document.querySelectorAll('[data-price]').forEach(el => { el.textContent = 'soon'; el.title = 'Live price starts at launch'; }); return; }
  try {
    const r = await fetch('https://api.dexscreener.com/latest/dex/tokens/' + CFG.tokenCA, { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    const pairs = (j.pairs || []).filter(p => p.baseToken && p.baseToken.address.toLowerCase() === CFG.tokenCA.toLowerCase());
    pairs.sort((a, b) => ((b.liquidity || {}).usd || 0) - ((a.liquidity || {}).usd || 0));
    const p = pairs[0];
    if (!p) throw 0;
    const px = parseFloat(p.priceUsd), ch = (p.priceChange || {}).h24;
    document.querySelectorAll('[data-price]').forEach(el => { const prev = el.textContent; el.textContent = fmtUsd(px); el.title = '$' + (CFG.tokenSymbol || 'SPACEXIUM') + ' · ' + (p.dexId || '') + ' · live'; if (prev !== el.textContent && prev !== '—') { el.animate([{ color: '#16a34a' }, { color: 'inherit' }], { duration: 900 }); } });
    document.querySelectorAll('[data-change]').forEach(el => { if (typeof ch === 'number') { el.textContent = (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%'; el.className = 'ch ' + (ch >= 0 ? 'up' : 'down'); } });
    window.dispatchEvent(new CustomEvent('spx:price', { detail: { usd: px, change: ch, pair: p } }));
  } catch { document.querySelectorAll('[data-price]').forEach(el => { if (el.textContent === '—') el.textContent = '—'; }); }
}
priceTick(); setInterval(() => { if (!document.hidden) priceTick(); }, 15000);

/* ---------- helpers ---------- */
function sig(x, n = 3) { if (!isFinite(x) || x === 0) return '0'; const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x)))); return x.toFixed(Math.min(d, 18)); }
function weiToHype(w, n = 4) { const x = Number(BigInt(w)) / 1e18; return x === 0 ? '0' : x < 0.0001 ? sig(x, 3) : x.toLocaleString('en-US', { maximumFractionDigits: n }); }
function ago(ts) { const s = Math.max(0, Math.round(Date.now() / 1000 - ts)); return s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

window.SPX = { CFG, ELYSIUM, rpc, notify, copy, observe, short, sig, weiToHype, ago, esc, lbl };
})();
