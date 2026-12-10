/* Spacexium — developers page */
(() => {
const { rpc, notify, copy, ELYSIUM, CFG } = window.SPX;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const R = ELYSIUM.rpc;
const examples = {
  cast: `<span class="c"># Latest block on Elysium</span>\ncast block-number --rpc-url ${R}\n\n<span class="c"># Balance of any address, in HYPE</span>\ncast balance 0xYourAddress --ether --rpc-url ${R}`,
  js: `const res = await fetch('${R}', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({\n    jsonrpc: '2.0', id: 1,\n    method: 'eth_blockNumber', params: []\n  })\n});\nconst { result } = await res.json();\nconsole.log(BigInt(result).toString());`,
  viem: `import { createPublicClient, http, defineChain } from 'viem';\n\nconst elysium = defineChain({\n  id: 99901, name: 'Elysium',\n  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },\n  rpcUrls: { default: { http: ['${R}'] } }\n});\n\nconst client = createPublicClient({ chain: elysium, transport: http() });\nconsole.log(await client.getBlockNumber());`
};
const code = $('#code');
const setLang = l => { code.innerHTML = examples[l]; $$('.tab[data-lang]').forEach(t => t.setAttribute('aria-pressed', String(t.dataset.lang === l))); };
$$('.tab[data-lang]').forEach(t => t.onclick = () => setLang(t.dataset.lang)); setLang('cast');
$('#copyCode').onclick = () => copy(code.textContent, 'Code copied');
const run = $('#runReq'), out = $('#runOut');
run.onclick = async () => { run.disabled = true; out.textContent = 'Reading Elysium…'; const t0 = performance.now();
  try { const r = await rpc('eth_blockNumber'); out.innerHTML = `Latest block <b>${Number(BigInt(r)).toLocaleString('en-US')}</b> · ${Math.round(performance.now() - t0)} ms`; }
  catch { out.textContent = 'RPC unavailable. Try again shortly.'; } finally { run.disabled = false; } };
$('#addNet').onclick = async () => {
  if (!window.ethereum) return notify('No browser wallet found');
  try { await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [{ chainId: '0x' + ELYSIUM.id.toString(16), chainName: 'Elysium', nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 }, rpcUrls: [R], blockExplorerUrls: [ELYSIUM.explorer] }] }); notify('Elysium added to your wallet'); }
  catch (e) { notify(e && e.code === 4001 ? 'Request cancelled' : 'Could not add the network'); }
};

// contracts
let fac = CFG.factory; try { fac = fac || JSON.parse(localStorage.getItem('spx.factory') || '""'); } catch {}
$('#facAddr').innerHTML = fac ? `<span data-copy="${fac}" style="cursor:pointer">${fac}</span>` : 'not deployed yet · <a class="link" href="/app/">deploy it from the app</a>';
$('#compiler').textContent = window.SPX_CONTRACTS.compiler;
$$('[data-abi]').forEach(b => b.onclick = () => { const n = b.dataset.abi; const blob = new Blob([JSON.stringify(window.SPX_CONTRACTS[n].abi, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n + '.abi.json'; a.click(); URL.revokeObjectURL(a.href); });
const F = fac || '0xFACTORY';
const ex = {
  create: `import { ethers } from 'ethers';\nimport factoryAbi from './SpacexiumFactory.abi.json';\nimport vaultAbi from './AgentVault.abi.json';\n\nconst provider = new ethers.JsonRpcProvider('${R}');\nconst owner = new ethers.Wallet(process.env.OWNER_KEY, provider);\nconst factory = new ethers.Contract('${F}', factoryAbi, owner);\n\n<span class="c">// 1. create the vault</span>\nconst rc = await (await factory.createVault('Atlas', 'ATLAS', '{"desc":"dip buyer"}')).wait();\nconst vault = new ethers.Contract(rc.logs.map(l => factory.interface.parseLog(l))\n  .find(e => e?.name === 'VaultCreated').args.vault, vaultAbi, owner);\n\n<span class="c">// 2. give the agent a key: 2 HYPE a day, valid 7 days</span>\nconst agent = ethers.Wallet.createRandom();\nawait vault.setAgent(agent.address, ethers.parseEther('2'),\n  Math.floor(Date.now() / 1000) + 7 * 86400);\nawait vault.setTarget('0xTargetContract', true);`,
  agent: `<span class="c">// the agent only ever holds its session key</span>\nconst agent = new ethers.Wallet(process.env.AGENT_KEY, provider);\nconst vault = new ethers.Contract(VAULT, vaultAbi, agent);\n\nwhile (true) {\n  const left = await vault.remainingToday();\n  if (left >= ethers.parseEther('0.1')) {\n    <span class="c">// pay a service, call a contract… the vault enforces the cap</span>\n    await (await vault.execute('0xTargetContract', ethers.parseEther('0.1'), '0x')).wait();\n  }\n  await new Promise(r => setTimeout(r, 60_000));\n}`,
  read: `const vault = new ethers.Contract(VAULT, vaultAbi, provider);\n\nconst [assets, price, supply, left] = await Promise.all([\n  vault.totalAssets(), vault.sharePrice(),\n  vault.totalSupply(), vault.remainingToday()\n]);\nconsole.log({\n  treasury: ethers.formatEther(assets) + ' HYPE',\n  sharePrice: ethers.formatEther(price),\n  shares: ethers.formatEther(supply),\n  leftToday: ethers.formatEther(left)\n});`
};
const exEl = $('#ex');
const setEx = k => { exEl.innerHTML = ex[k]; $$('.tab[data-ex]').forEach(t => t.setAttribute('aria-pressed', String(t.dataset.ex === k))); };
$$('.tab[data-ex]').forEach(t => t.onclick = () => setEx(t.dataset.ex)); setEx('create');
$('#copyEx').onclick = () => copy(exEl.textContent, 'Code copied');
})();
