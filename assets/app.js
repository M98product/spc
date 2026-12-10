/* Spacexium — Agent vaults app (real contracts on Elysium) */
(() => {
const { CFG, notify, short, esc, observe } = window.SPX;
const W = window.SPXW;
const ART = window.SPX_CONTRACTS;
const VAULT_ABI = ART.AgentVault.abi, FACTORY_ABI = ART.SpacexiumFactory.abi;
const viface = new ethers.Interface(VAULT_ABI), fiface = new ethers.Interface(FACTORY_ABI);
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const view = $('#view');
let routing = 0;
const stale = t => t !== routing;
const fmt = (w, d = 4) => { const x = Number(ethers.formatEther(w)); return x === 0 ? '0' : x < 0.0001 ? '<0.0001' : x.toLocaleString('en-US', { maximumFractionDigits: d }); };
const lbl = t => `<span class="lbl"><span>${t}</span><span>${t}</span></span>`;

/* ---------- storage ---------- */
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const factoryAddr = () => { const a = CFG.factory || LS.get('spx.factory', ''); return ethers.isAddress(a) ? ethers.getAddress(a) : ''; };
const localVaults = () => LS.get('spx.vaults', []).filter(a => ethers.isAddress(a));
const rememberVault = a => { const l = localVaults(); if (!l.some(x => x.toLowerCase() === a.toLowerCase())) { l.unshift(ethers.getAddress(a)); LS.set('spx.vaults', l.slice(0, 50)); } };

/* ---------- tx log ---------- */
const log = $('#txlog'); let logged = false;
function line(html) { if (!logged) { log.innerHTML = ''; logged = true; } const d = document.createElement('div'); d.innerHTML = html; log.prepend(d); return d; }
const FRIENDLY = { CapExceeded: 'Daily cap exceeded', NotAgent: 'Only the agent key can execute', KeyExpired: 'The agent key has expired', AgentPaused: 'The agent is paused', TargetNotAllowed: 'Target not on the allow-list', NotOwner: 'Only the owner can do this', InsufficientShares: 'Not enough shares', ZeroAmount: 'Amount is zero', BadAddress: 'Invalid address' };
async function send(label, fn, sim) {
  const el = line(`… ${esc(label)}: confirm in your wallet`);
  try {
    if (sim) { try { await sim(); } catch (e) { const n = e && e.revert && e.revert.name; if (n || (e && e.code === 'CALL_EXCEPTION')) { const m = n ? (FRIENDLY[n] || n) : W.errMsg(e); const err = new Error(m); err.simulated = true; throw err; } } }
    const tx = await fn(await W.signer());
    el.innerHTML = `… ${esc(label)}: sent <a href="/explorer/#tx/${tx.hash}">${short(tx.hash)}</a>`;
    const rc = await tx.wait();
    if (rc.status !== 1) throw new Error('Transaction reverted');
    el.innerHTML = `<span class="ok">✓</span> ${esc(label)} · block ${rc.blockNumber} · <a href="/explorer/#tx/${tx.hash}">${short(tx.hash)}</a>`;
    notify(label + ' confirmed');
    return rc;
  } catch (e) { const m = e && e.simulated ? e.message : W.errMsg(e); el.innerHTML = `<span class="err">✗</span> ${esc(label)}: ${esc(m)}`; notify(m, 3000); throw e; }
}

/* ---------- wallet bar ---------- */
const cb = $('#connectBtn');
cb.onclick = async () => { if (W.state.account && W.state.chainId !== 99901) { try { await W.addOrSwitch(); } catch (e) { notify(W.errMsg(e)); } } else if (!W.state.account) await W.connect(); };
let balTimer, lastKey;
W.onChange(async st => {
  clearInterval(balTimer);
  const key = (st.account || '') + ':' + st.chainId; const changed = key !== lastKey; lastKey = key;
  if (changed) setTimeout(route, 0);
  if (!st.account) { $('#wTitle').textContent = 'Not connected'; $('#wSub').textContent = 'Connect a browser wallet (MetaMask, Rabby…) to use Elysium · 99901.'; cb.style.display = ''; cb.innerHTML = lbl('Connect wallet'); $('#wNet').className = 'badge2'; return; }
  $('#wTitle').innerHTML = `<span class="addr" style="font-size:15px">${short(st.account)}</span>`;
  const ok = st.chainId === 99901;
  $('#wNet').className = 'badge2 ' + (ok ? 'ok' : 'bad'); $('#wNet').textContent = ok ? '● Elysium · 99901' : 'Wrong network';
  cb.style.display = ok ? 'none' : ''; cb.innerHTML = lbl('Switch to Elysium');
  const bal = async () => { try { $('#wSub').textContent = fmt(await W.read.getBalance(st.account)) + ' HYPE on Elysium'; } catch { $('#wSub').textContent = 'Balance unavailable'; } };
  bal(); balTimer = setInterval(bal, 12000);
});

/* ---------- factory setup ---------- */
function refreshFactoryPanel() {
  const f = factoryAddr(), fp = $('#factoryPanel');
  if (CFG.factory && ethers.isAddress(CFG.factory)) { fp.style.display = 'none'; return; }
  fp.style.display = '';
  if (f) $('#factoryHint').innerHTML = `This browser uses the factory <span class="addr">${f}</span>. To share it with every visitor, paste it as <code class="addr">factory</code> in <code class="addr">assets/config.js</code> and push. <button class="pillbtn" data-copy="${f}" style="margin-left:6px">Copy address</button>`;
}
$('#deployFactory').onclick = async () => {
  try {
    const rc = await send('Deploy Spacexium factory', s => new ethers.ContractFactory(FACTORY_ABI, ART.SpacexiumFactory.bytecode, s).getDeployTransaction().then(tx => s.sendTransaction(tx)));
    LS.set('spx.factory', rc.contractAddress); refreshFactoryPanel(); notify('Factory deployed: ' + short(rc.contractAddress), 3500); route();
  } catch {}
};
$('#useFactory').onclick = async () => {
  const a = $('#factoryInput').value.trim();
  if (!ethers.isAddress(a)) return notify('Invalid address');
  try { await new ethers.Contract(a, FACTORY_ABI, W.read).vaultCount(); LS.set('spx.factory', ethers.getAddress(a)); refreshFactoryPanel(); route(); notify('Factory set'); }
  catch { notify('This address is not a Spacexium factory on Elysium', 3000); }
};
refreshFactoryPanel();

/* ---------- reads ---------- */
async function vaultInfo(addr) {
  const v = new ethers.Contract(addr, VAULT_ABI, W.read);
  const keys = ['name', 'symbol', 'owner', 'agent', 'agentExpiry', 'dailyCap', 'remainingToday', 'paused', 'anyTarget', 'totalSupply', 'totalAssets', 'sharePrice', 'totalInvested', 'totalRedeemed', 'totalSpent', 'totalRevenue', 'executions', 'metadata', 'createdAt'];
  const vals = await Promise.all(keys.map(k => v[k]()));
  const o = Object.fromEntries(keys.map((k, i) => [k, vals[i]]));
  o.address = ethers.getAddress(addr);
  if (W.state.account) o.mine = await v.balanceOf(W.state.account);
  return o;
}
async function isVault(addr) { try { const code = await W.read.getCode(addr); if (code === '0x') return false; await new ethers.Contract(addr, VAULT_ABI, W.read).sharePrice(); return true; } catch { return false; } }
function desc(meta) { try { const j = JSON.parse(meta); return j.desc || ''; } catch { return meta || ''; } }

/* ---------- views ---------- */
function setTab(t) { $$('#tabs .pillbtn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === t))); }
$$('#tabs .pillbtn').forEach(b => b.onclick = () => { location.hash = b.dataset.tab; });

function listHTML(items) {
  if (!items.length) return '';
  return `<div class="list">${items.map(i => `<a class="li" href="#vault/${i.address}"><span class="nm"><span class="av">${esc(i.symbol.slice(0, 3))}</span><span>${esc(i.name)}<br><span class="muted addr" style="font-weight:400">${short(i.address)}</span></span></span><span><span class="muted" style="font-size:12px">Treasury</span><br><b>${fmt(i.totalAssets)} HYPE</b></span><span><span class="muted" style="font-size:12px">Share price</span><br><b>${fmt(i.sharePrice, 6)}</b></span><span>${i.paused ? '<span class="badge2 bad">paused</span>' : i.agent !== ethers.ZeroAddress && Number(i.agentExpiry) > Date.now() / 1000 ? '<span class="badge2 ok">agent active</span>' : '<span class="badge2">no agent</span>'}</span></a>`).join('')}</div>`;
}
async function loadList(addrs) { const out = await Promise.all(addrs.map(a => vaultInfo(a).catch(() => null))); return out.filter(Boolean); }

async function viewRegistry() {
  const tok = routing; setTab('registry');
  const f = factoryAddr();
  view.innerHTML = `<div class="panel"><p class="hint" style="margin:0">Loading the registry from Elysium…</p></div>`;
  let items = [], count = null;
  try {
    if (f) { const F = new ethers.Contract(f, FACTORY_ABI, W.read); count = Number(await F.vaultCount()); items = await loadList([...(await F.latest(30))]); }
    else items = await loadList(localVaults());
  } catch (e) { if (stale(tok)) return; view.innerHTML = `<div class="panel"><h3>Registry unavailable</h3><p class="hint">${esc(W.errMsg(e))}. Elysium's RPC may be busy; try again in a moment.</p></div>`; return; }
  if (stale(tok)) return;
  const tvl = items.reduce((s, i) => s + i.totalAssets, 0n);
  view.innerHTML = `<div class="kpis" style="margin-bottom:14px"><div><span>Agents</span><b>${count ?? items.length}</b></div><div><span>Treasury (shown)</span><b>${fmt(tvl)} HYPE</b></div><div><span>Registry</span><b style="font-size:15px" class="addr">${f ? short(f) : 'local only'}</b></div><div><span>Network</span><b>Elysium</b></div></div>` +
    (items.length ? listHTML(items) : `<div class="panel"><h3>No agent yet</h3><p class="hint">Be the first: create an agent vault in one transaction.</p><a class="btn btn-dark btn-sm" href="#create" style="margin-top:16px">${lbl('Create an agent')}</a></div>`);
}

async function viewMine() {
  const tok = routing; setTab('mine');
  if (!W.state.account) { view.innerHTML = `<div class="panel"><h3>Connect your wallet</h3><p class="hint">Your vaults and your shares appear here.</p></div>`; return; }
  view.innerHTML = `<div class="panel"><p class="hint" style="margin:0">Loading your vaults…</p></div>`;
  try {
    const f = factoryAddr(); let addrs = localVaults();
    if (f) addrs = [...new Set([...(await new ethers.Contract(f, FACTORY_ABI, W.read).vaultsOf(W.state.account)), ...addrs])];
    const items = (await loadList(addrs)).filter(i => i.owner === W.state.account || (i.mine && i.mine > 0n) || i.agent === W.state.account);
    if (stale(tok)) return;
    view.innerHTML = items.length ? listHTML(items) : `<div class="panel"><h3>Nothing here yet</h3><p class="hint">Vaults you own, hold shares in, or act as agent for will show up here.</p><a class="btn btn-dark btn-sm" href="#create" style="margin-top:16px">${lbl('Create an agent')}</a></div>`;
  } catch (e) { if (stale(tok)) return; view.innerHTML = `<div class="panel"><h3>Could not load</h3><p class="hint">${esc(W.errMsg(e))}</p></div>`; }
}

function viewCreate() {
  setTab('create');
  const f = factoryAddr();
  view.innerHTML = `<div class="split2"><div class="panel">
    <h3>Create an agent vault</h3><p class="hint">${f ? 'Deployed through the Spacexium factory and listed in the public registry.' : 'Deployed directly from your wallet (no registry configured yet). It is saved in this browser.'} You become the owner: you set the agent's key and limits.</p>
    <div class="field"><label>Agent name</label><input class="input" id="cName" maxlength="48" placeholder="Atlas Trading Agent"></div>
    <div class="field"><label>Share symbol <span>max 12</span></label><input class="input mono" id="cSym" maxlength="12" placeholder="ATLAS"></div>
    <div class="field"><label>What does it do? <span>optional</span></label><textarea class="input" id="cDesc" maxlength="400" placeholder="Buys the dip on HYPE pairs, max 2 HYPE a day."></textarea></div>
    <button class="btn btn-dark btn-block" id="cGo" style="margin-top:20px">${lbl('Deploy on Elysium')}</button>
  </div><div class="panel" style="background:#000;color:#fff;box-shadow:none">
    <h3>What you get</h3>
    <ul class="hint" style="color:#bdbdbd;margin:14px 0 0 18px;line-height:2">
      <li>A vault contract that holds the agent's treasury in HYPE</li>
      <li>Transferable equity shares (ERC-20) for every investor</li>
      <li>A session key for the agent: daily cap, expiry, allowed targets</li>
      <li>Pause and revoke in one transaction</li>
      <li>Redemptions that always work, even when paused</li>
      <li>On-chain receipts for every execution</li>
    </ul></div></div>`;
  $('#cGo').onclick = async () => {
    const name = $('#cName').value.trim(), sym = $('#cSym').value.trim().toUpperCase(), d = $('#cDesc').value.trim();
    if (!name) return notify('Give the agent a name'); if (!/^[A-Z0-9]{1,12}$/.test(sym)) return notify('Symbol: letters and digits, max 12');
    const meta = JSON.stringify({ desc: d });
    try {
      let addr;
      if (f) {
        const rc = await send('Create vault ' + sym, s => new ethers.Contract(f, FACTORY_ABI, s).createVault(name, sym, meta));
        for (const l of rc.logs) { try { const p = fiface.parseLog(l); if (p && p.name === 'VaultCreated') addr = p.args.vault; } catch {} }
      } else {
        const rc = await send('Deploy vault ' + sym, async s => { const tx = await new ethers.ContractFactory(VAULT_ABI, ART.AgentVault.bytecode, s).getDeployTransaction(await s.getAddress(), name, sym, meta); return s.sendTransaction(tx); });
        addr = rc.contractAddress;
      }
      if (addr) { rememberVault(addr); location.hash = 'vault/' + addr; }
    } catch {}
  };
}

function viewOpen() {
  setTab('open');
  view.innerHTML = `<div class="panel" style="max-width:720px"><h3>Open a vault</h3><p class="hint">Paste any AgentVault address on Elysium.</p><div style="display:flex;gap:8px;margin-top:16px"><input class="input mono" id="oAddr" placeholder="0x…"><button class="btn btn-dark btn-sm" id="oGo" style="height:48px">${lbl('Open')}</button></div></div>`;
  $('#oGo').onclick = async () => { const a = $('#oAddr').value.trim(); if (!ethers.isAddress(a)) return notify('Invalid address'); if (!(await isVault(a))) return notify('No AgentVault at this address on Elysium', 3000); rememberVault(a); location.hash = 'vault/' + ethers.getAddress(a); };
}

async function viewVault(addr) {
  const tok = routing; setTab('');
  if (!ethers.isAddress(addr)) { view.innerHTML = `<div class="panel"><h3>Invalid address</h3></div>`; return; }
  view.innerHTML = `<div class="panel"><p class="hint" style="margin:0">Reading the vault on Elysium…</p></div>`;
  let i;
  try { if (!(await isVault(addr))) throw new Error('No AgentVault at this address'); i = await vaultInfo(addr); }
  catch (e) { if (stale(tok)) return; view.innerHTML = `<div class="panel"><h3>Vault not found</h3><p class="hint">${esc(W.errMsg(e))}</p></div>`; return; }
  if (stale(tok)) return;
  rememberVault(addr);
  const me = W.state.account, isOwner = me && me === i.owner, isAgent = me && me === i.agent;
  const now = Date.now() / 1000, exp = Number(i.agentExpiry), active = i.agent !== ethers.ZeroAddress && exp > now;
  const myVal = i.mine ? (i.mine * (i.totalAssets + 1n)) / (i.totalSupply + 1n) : 0n;
  const d = desc(i.metadata);
  view.innerHTML = `
  <div class="panel" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
    <span class="av" style="width:56px;height:56px;border-radius:16px;background:#000;color:#fff;display:grid;place-items:center;font-family:var(--mono)">${esc(i.symbol.slice(0, 4))}</span>
    <div style="flex:1;min-width:220px"><h3 style="font-size:28px">${esc(i.name)} <span class="muted" style="font-size:16px">$${esc(i.symbol)}</span></h3>
      <div class="hint" style="margin-top:4px"><span class="addr" data-copy="${i.address}" style="cursor:pointer">${i.address}</span> · owner <a class="addr" href="/explorer/#address/${i.owner}">${short(i.owner)}</a>${isOwner ? ' (you)' : ''}</div>
      ${d ? `<p class="hint" style="margin-top:8px;color:#2a2a2a">${esc(d)}</p>` : ''}</div>
    <span>${i.paused ? '<span class="badge2 bad">paused</span>' : active ? '<span class="badge2 ok">● agent active</span>' : '<span class="badge2">no active agent</span>'}</span>
  </div>
  <div class="kpis" style="margin-top:14px"><div><span>Treasury</span><b>${fmt(i.totalAssets)} HYPE</b></div><div><span>Share price</span><b>${fmt(i.sharePrice, 6)} HYPE</b></div><div><span>Shares issued</span><b>${fmt(i.totalSupply)}</b></div><div><span>Your shares</span><b>${me ? fmt(i.mine || 0n) + ` <small class="muted" style="font-size:13px">≈ ${fmt(myVal)} HYPE</small>` : '—'}</b></div></div>
  <div class="kpis" style="margin-top:14px"><div><span>Invested</span><b>${fmt(i.totalInvested)}</b></div><div><span>Revenue</span><b>${fmt(i.totalRevenue)}</b></div><div><span>Spent by agent</span><b>${fmt(i.totalSpent)}</b></div><div><span>Executions</span><b>${i.executions}</b></div></div>

  <div class="split3" style="margin-top:14px">
    <div class="panel"><h3>Invest</h3><p class="hint">Send HYPE, receive ${esc(i.symbol)} shares at the current price.</p>
      <div class="field"><label>Amount <span>HYPE</span></label><input class="input mono" id="vInv" inputmode="decimal" placeholder="0.5"></div>
      <div class="hint" id="vInvPrev" style="min-height:20px"></div>
      <button class="btn btn-dark btn-block" id="vInvGo" style="margin-top:10px">${lbl('Invest')}</button></div>
    <div class="panel"><h3>Redeem</h3><p class="hint">Burn shares, get your part of the treasury. Always available.</p>
      <div class="field"><label>Shares <span>${me ? '<button class="pillbtn" id="vMax" style="height:24px;padding:0 9px;font-size:11px">max</button>' : ''}</span></label><input class="input mono" id="vRed" inputmode="decimal" placeholder="0.0"></div>
      <div class="hint" id="vRedPrev" style="min-height:20px"></div>
      <button class="btn btn-light btn-block" id="vRedGo" style="margin-top:10px">${lbl('Redeem')}</button></div>
    <div class="panel"><h3>Send revenue</h3><p class="hint">HYPE sent here is revenue: it raises the share price for every holder.</p>
      <div class="field"><label>Amount <span>HYPE</span></label><input class="input mono" id="vRev" inputmode="decimal" placeholder="0.1"></div>
      <div class="hint" style="min-height:20px"></div>
      <button class="btn btn-light btn-block" id="vRevGo" style="margin-top:10px">${lbl('Send revenue')}</button></div>
  </div>

  <div class="split2" style="margin-top:14px">
    <div class="panel"><h3>Agent policy</h3>
      <div class="detail" style="margin-top:16px">
        <div class="k">Agent key</div><div class="addr">${i.agent === ethers.ZeroAddress ? '—' : `<a href="/explorer/#address/${i.agent}">${i.agent}</a>`}${isAgent ? ' (you)' : ''}</div>
        <div class="k">Daily cap</div><div>${fmt(i.dailyCap)} HYPE</div>
        <div class="k">Left today</div><div>${fmt(i.remainingToday)} HYPE <span class="muted">· resets 00:00 UTC</span></div>
        <div class="k">Key expires</div><div>${exp ? new Date(exp * 1000).toLocaleString() + (exp < now ? ' <span class="badge2 bad">expired</span>' : '') : '—'}</div>
        <div class="k">Targets</div><div>${i.anyTarget ? 'Any contract or address' : 'Allow-list only'}</div>
        <div class="k">Status</div><div>${i.paused ? 'Paused by owner' : 'Running'}</div>
      </div>
      ${isAgent ? `<h3 style="margin-top:26px;font-size:18px">Execute as agent</h3><p class="hint">Signed with your agent key, checked by the vault.</p>
        <div class="field"><label>Target</label><input class="input mono" id="aTo" placeholder="0x…"></div>
        <div class="row2"><div class="field"><label>Value <span>HYPE</span></label><input class="input mono" id="aVal" placeholder="0.01"></div><div class="field"><label>Calldata <span>optional</span></label><input class="input mono" id="aData" placeholder="0x"></div></div>
        <button class="btn btn-dark btn-block" id="aGo" style="margin-top:16px">${lbl('Execute')}</button>` : ''}
    </div>
    <div class="panel">${isOwner ? `<h3>Owner controls</h3><p class="hint">Only you can change the agent's limits.</p>
      <div class="field"><label>Agent key address</label><input class="input mono" id="oAgent" placeholder="0x…" value="${i.agent !== ethers.ZeroAddress ? i.agent : ''}"></div>
      <div class="row2"><div class="field"><label>Daily cap <span>HYPE</span></label><input class="input mono" id="oCap" value="${i.dailyCap ? ethers.formatEther(i.dailyCap) : '1'}"></div><div class="field"><label>Valid for <span>days</span></label><input class="input mono" id="oDays" value="7"></div></div>
      <button class="btn btn-dark btn-block" id="oSet" style="margin-top:16px">${lbl('Set agent key')}</button>
      <div class="field" style="margin-top:22px"><label>Allow a target</label><div style="display:flex;gap:8px"><input class="input mono" id="oTarget" placeholder="0x…"><button class="pillbtn" id="oAllow" style="height:48px;padding:0 14px">Allow</button><button class="pillbtn" id="oDeny" style="height:48px;padding:0 14px">Remove</button></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px">
        <button class="pillbtn" id="oAny">${i.anyTarget ? 'Restrict to allow-list' : 'Allow any target'}</button>
        <button class="pillbtn" id="oPause">${i.paused ? 'Unpause agent' : 'Pause agent'}</button>
        <button class="pillbtn" id="oRevoke" ${i.agent === ethers.ZeroAddress ? 'disabled' : ''}>Revoke key</button>
      </div>` : `<h3>Activity</h3>`}
      <div id="activity" style="margin-top:${isOwner ? '26px' : '14px'}"><p class="hint">Loading receipts…</p></div>
    </div>
  </div>`;

  // previews
  const num = el => { const v = (el.value || '').trim().replace(',', '.'); if (!/^\d*\.?\d+$/.test(v)) return null; try { return ethers.parseEther(v); } catch { return null; } };
  $('#vInv').oninput = () => { const w = num($('#vInv')); $('#vInvPrev').textContent = w ? '≈ ' + fmt((w * (i.totalSupply + 1n)) / (i.totalAssets + 1n)) + ' shares' : ''; };
  $('#vRed').oninput = () => { const w = num($('#vRed')); $('#vRedPrev').textContent = w ? '≈ ' + fmt((w * (i.totalAssets + 1n)) / (i.totalSupply + 1n)) + ' HYPE' : ''; };
  if ($('#vMax')) $('#vMax').onclick = () => { $('#vRed').value = ethers.formatEther(i.mine || 0n); $('#vRed').oninput(); };
  const V = s => new ethers.Contract(i.address, VAULT_ABI, s);
  const R = V(W.read), from = { from: me || ethers.ZeroAddress };
  const reload = () => { routing++; viewVault(i.address); };
  $('#vInvGo').onclick = async () => { const w = num($('#vInv')); if (!w) return notify('Enter an amount'); try { await send('Invest ' + ethers.formatEther(w) + ' HYPE', s => V(s).invest({ value: w }), () => R.invest.staticCall({ ...from, value: w })); reload(); } catch {} };
  $('#vRedGo').onclick = async () => { const w = num($('#vRed')); if (!w) return notify('Enter a number of shares'); try { await send('Redeem ' + ethers.formatEther(w) + ' shares', s => V(s).redeem(w), () => R.redeem.staticCall(w, from)); reload(); } catch {} };
  $('#vRevGo').onclick = async () => { const w = num($('#vRev')); if (!w) return notify('Enter an amount'); try { await send('Revenue ' + ethers.formatEther(w) + ' HYPE', s => s.sendTransaction({ to: i.address, value: w })); reload(); } catch {} };
  if (isAgent) $('#aGo').onclick = async () => {
    const to = $('#aTo').value.trim(); if (!ethers.isAddress(to)) return notify('Invalid target');
    const val = $('#aVal').value.trim() ? num($('#aVal')) : 0n; if (val === null) return notify('Invalid value');
    const data = $('#aData').value.trim() || '0x'; if (!/^0x([0-9a-fA-F]{2})*$/.test(data)) return notify('Calldata must be hex');
    try { await send('Agent execute → ' + short(to), s => V(s).execute(to, val, data), () => R.execute.staticCall(to, val, data, from)); reload(); } catch {}
  };
  if (isOwner) {
    $('#oSet').onclick = async () => {
      const a = $('#oAgent').value.trim(); if (!ethers.isAddress(a)) return notify('Invalid agent address');
      const cap = num($('#oCap')); if (cap === null) return notify('Invalid cap');
      const days = parseFloat($('#oDays').value); if (!(days > 0 && days <= 3650)) return notify('Days: between 0 and 3650');
      const expiry = Math.floor(Date.now() / 1000 + days * 86400);
      try { await send('Set agent ' + short(a), s => V(s).setAgent(a, cap, expiry)); reload(); } catch {}
    };
    const tgt = async ok => { const t = $('#oTarget').value.trim(); if (!ethers.isAddress(t)) return notify('Invalid target'); try { await send((ok ? 'Allow ' : 'Remove ') + short(t), s => V(s).setTarget(t, ok)); reload(); } catch {} };
    $('#oAllow').onclick = () => tgt(true); $('#oDeny').onclick = () => tgt(false);
    $('#oAny').onclick = async () => { try { await send(i.anyTarget ? 'Restrict targets' : 'Allow any target', s => V(s).setAnyTarget(!i.anyTarget)); reload(); } catch {} };
    $('#oPause').onclick = async () => { try { await send(i.paused ? 'Unpause agent' : 'Pause agent', s => V(s).setPaused(!i.paused)); reload(); } catch {} };
    $('#oRevoke').onclick = async () => { if (!confirm('Revoke the agent key? The agent will not be able to execute anymore.')) return; try { await send('Revoke agent key', s => V(s).revokeAgent()); reload(); } catch {} };
  }
  loadActivity(i.address, tok);
}

async function loadActivity(addr, tok) {
  const box = $('#activity'); if (!box) return;
  try {
    const latest = await W.read.getBlockNumber();
    let logs = [], span = 20000;
    for (let tries = 0; tries < 4; tries++) {
      try { logs = await W.read.getLogs({ address: addr, fromBlock: Math.max(0, latest - span), toBlock: latest }); break; }
      catch (e) { span = Math.floor(span / 4); if (span < 200) throw e; }
    }
    if (tok !== undefined && stale(tok)) return;
    const rows = logs.map(l => { try { return { p: viface.parseLog(l), l }; } catch { return null; } }).filter(x => x && x.p && x.p.name !== 'Transfer' && x.p.name !== 'Approval').reverse().slice(0, 14);
    if (!rows.length) { box.innerHTML = `<p class="hint">No receipts in the last ${span.toLocaleString('en-US')} blocks.</p>`; return; }
    const txt = ({ p }) => { const a = p.args; switch (p.name) {
      case 'Invested': return `Invest · ${short(a.investor)} · ${fmt(a.assets)} HYPE`;
      case 'Redeemed': return `Redeem · ${short(a.investor)} · ${fmt(a.assets)} HYPE`;
      case 'Revenue': return `Revenue · ${fmt(a.assets)} HYPE`;
      case 'Executed': return `Execute → ${short(a.to)} · ${fmt(a.value)} HYPE${a.selector !== '0x00000000' ? ' · ' + a.selector : ''}`;
      case 'AgentSet': return `Agent set · ${short(a.agent)} · cap ${fmt(a.dailyCap)}`;
      case 'AgentRevoked': return 'Agent key revoked';
      case 'Paused': return a.paused ? 'Agent paused' : 'Agent unpaused';
      case 'TargetSet': return `${a.allowed ? 'Allowed' : 'Removed'} ${short(a.target)}`;
      case 'AnyTargetSet': return a.allowed ? 'Any target allowed' : 'Allow-list only';
      case 'OwnershipTransferred': return a.previousOwner === ethers.ZeroAddress ? 'Vault created' : `Owner → ${short(a.newOwner)}`;
      default: return p.name; } };
    box.innerHTML = `<div class="list">${rows.map(r => `<a class="li" style="grid-template-columns:1fr auto" href="/explorer/#tx/${r.l.transactionHash}"><span style="font-size:13.5px">${esc(txt(r))}</span><span class="muted addr">#${r.l.blockNumber}</span></a>`).join('')}</div>`;
  } catch { box.innerHTML = `<p class="hint">Receipt history unavailable from this RPC right now.</p>`; }
}

/* ---------- router ---------- */
function route() {
  const h = location.hash.replace(/^#/, '') || 'registry'; routing++;
  if (h.startsWith('vault/')) return viewVault(h.slice(6));
  if (h === 'mine') return viewMine();
  if (h === 'create') return viewCreate();
  if (h === 'open') return viewOpen();
  return viewRegistry();
}
addEventListener('hashchange', route);
})();
