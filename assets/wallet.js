/* Spacexium — wallet connection on Elysium (ethers v6) */
(() => {
const { ELYSIUM, notify } = window.SPX;
const CHAIN_HEX = '0x' + ELYSIUM.id.toString(16);
const listeners = new Set();
const state = { account: null, chainId: null, provider: null, signer: null };

// read-only provider: public RPC, no batching
const read = new ethers.JsonRpcProvider(ELYSIUM.rpc, new ethers.Network('elysium', ELYSIUM.id), { staticNetwork: true, batchMaxCount: 1 });

function emit() { listeners.forEach(f => { try { f(state); } catch (e) { console.error(e); } }); }

async function addOrSwitch() {
  const eth = window.ethereum;
  try { await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_HEX }] }); }
  catch (e) {
    if (e && (e.code === 4902 || e.code === -32603 || /Unrecognized|not been added|Unknown chain/i.test(e.message || ''))) {
      await eth.request({ method: 'wallet_addEthereumChain', params: [{ chainId: CHAIN_HEX, chainName: 'Elysium', nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 }, rpcUrls: [ELYSIUM.rpc], blockExplorerUrls: [ELYSIUM.explorer] }] });
    } else throw e;
  }
}

async function sync() {
  const eth = window.ethereum; if (!eth) return;
  const [accs, cid] = await Promise.all([eth.request({ method: 'eth_accounts' }), eth.request({ method: 'eth_chainId' })]);
  state.account = accs[0] ? ethers.getAddress(accs[0]) : null;
  state.chainId = parseInt(cid, 16);
  state.provider = new ethers.BrowserProvider(eth, 'any');
  state.signer = state.account ? await state.provider.getSigner(state.account) : null;
  emit();
}

async function connect() {
  const eth = window.ethereum;
  if (!eth) { notify('No browser wallet found. Install MetaMask or Rabby.', 3000); return false; }
  try {
    await eth.request({ method: 'eth_requestAccounts' });
    if (parseInt(await eth.request({ method: 'eth_chainId' }), 16) !== ELYSIUM.id) await addOrSwitch();
    await sync(); return true;
  } catch (e) { notify(e && e.code === 4001 ? 'Request cancelled' : 'Could not connect the wallet', 2500); return false; }
}

/** returns a signer on Elysium, prompting connection / network switch if needed */
async function signer() {
  if (!state.account) { if (!(await connect())) throw new Error('Wallet not connected'); }
  if (state.chainId !== ELYSIUM.id) { await addOrSwitch(); await sync(); }
  if (state.chainId !== ELYSIUM.id) throw new Error('Switch your wallet to Elysium');
  return state.signer;
}

function errMsg(e) {
  if (!e) return 'Unknown error';
  if (e.code === 'ACTION_REJECTED' || e.code === 4001 || (e.info && e.info.error && e.info.error.code === 4001)) return 'Rejected in wallet';
  if (e.revert && e.revert.name) return 'Reverted: ' + e.revert.name;
  if (e.reason) return e.reason;
  if (e.shortMessage) return e.shortMessage;
  return (e.message || String(e)).slice(0, 160);
}

if (window.ethereum) {
  window.ethereum.on && window.ethereum.on('accountsChanged', sync);
  window.ethereum.on && window.ethereum.on('chainChanged', sync);
  sync().catch(() => {});
}

window.SPXW = { state, read, connect, signer, addOrSwitch, errMsg, onChange: f => { listeners.add(f); f(state); } };
})();
