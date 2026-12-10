/* Owlysium — connexion wallet (EIP-6963 + window.ethereum) et compte démo. */
(function () {
  var CHAINS = { '0x1': 'Ethereum', '0xa4b1': 'Arbitrum', '0x2105': 'Base', '0xa': 'Optimism', '0x89': 'Polygon', '0x38': 'BNB Chain', '0x3e7': 'HyperEVM', '0xa86a': 'Avalanche' };
  var found = [];           // {info:{name,icon,rdns,uuid}, provider}
  var listeners = [];
  var cur = { address: null, provider: null, name: null, chainId: null, demo: false };

  function emit() { listeners.forEach(function (f) { try { f(cur); } catch (e) { console.error(e); } }); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function hex(s) { var b = new TextEncoder().encode(s), o = '0x'; for (var i = 0; i < b.length; i++) o += b[i].toString(16).padStart(2, '0'); return o; }

  window.addEventListener('eip6963:announceProvider', function (ev) {
    var d = ev.detail; if (!d || !d.info || !d.provider) return;
    if (found.some(function (w) { return w.info.uuid === d.info.uuid; })) return;
    found.push(d); emit();
  });
  function discover() { try { window.dispatchEvent(new Event('eip6963:requestProvider')); } catch (e) {} }

  function list() {
    var l = found.slice();
    if (!l.length && window.ethereum) {
      var e = window.ethereum;
      l.push({ info: { name: e.isRabby ? 'Rabby' : e.isMetaMask ? 'MetaMask' : e.isCoinbaseWallet ? 'Coinbase Wallet' : 'Wallet du navigateur', rdns: 'injected', uuid: 'injected', icon: '' }, provider: e });
    }
    return l;
  }

  function bind(p) {
    if (!p.on || p.__icarus) return; p.__icarus = true;
    p.on('accountsChanged', function (a) {
      if (cur.provider !== p) return;
      if (!a || !a.length) return disconnect();
      cur.address = a[0].toLowerCase(); emit();
    });
    p.on('chainChanged', function (id) { if (cur.provider === p) { cur.chainId = id; emit(); } });
  }

  function attach(w, addr) {
    cur = { address: addr.toLowerCase(), provider: w.provider, name: w.info.name, chainId: null, demo: false };
    bind(w.provider); ls('icarus:wallet', w.info.rdns);
    return w.provider.request({ method: 'eth_chainId' }).then(function (id) { cur.chainId = id; }, function () {}).then(function () { emit(); return cur; });
  }

  function connect(uuid) {
    var w = list().filter(function (x) { return x.info.uuid === uuid; })[0];
    if (!w) return Promise.reject(new Error('Wallet introuvable'));
    return w.provider.request({ method: 'eth_requestAccounts' }).then(function (a) {
      if (!a || !a.length) throw new Error('Aucun compte autorisé');
      var addr = a[0];
      if (ls('icarus:signed:' + addr.toLowerCase())) return attach(w, addr);
      var msg = 'Owlysium — connexion au terminal\n\nAdresse : ' + addr + '\nDate : ' + new Date().toISOString() +
        '\n\nCette signature prouve que le wallet vous appartient. Elle ne coûte aucun gaz et n’autorise aucune transaction.';
      return w.provider.request({ method: 'personal_sign', params: [hex(msg), addr] }).then(function (sig) {
        ls('icarus:signed:' + addr.toLowerCase(), sig.slice(0, 20)); return attach(w, addr);
      });
    });
  }

  function demo() {
    var a = ls('icarus:demo');
    if (!a) { var r = crypto.getRandomValues(new Uint8Array(20)); a = '0x'; for (var i = 0; i < 20; i++) a += r[i].toString(16).padStart(2, '0'); ls('icarus:demo', a); }
    cur = { address: a, provider: null, name: 'Compte démo', chainId: null, demo: true };
    ls('icarus:wallet', 'demo'); emit(); return cur;
  }

  function disconnect() {
    cur = { address: null, provider: null, name: null, chainId: null, demo: false };
    ls('icarus:wallet', null); emit();
  }

  function restore() {   // reconnexion silencieuse, sans pop-up
    var last = ls('icarus:wallet'); if (!last) return;
    if (last === 'demo') return demo();
    discover();
    setTimeout(function () {
      var w = list().filter(function (x) { return x.info.rdns === last; })[0]; if (!w) return;
      w.provider.request({ method: 'eth_accounts' }).then(function (a) {
        if (a && a.length && ls('icarus:signed:' + a[0].toLowerCase())) attach(w, a[0]);
      }).catch(function () {});
    }, 350);
  }

  window.Wallet = {
    on: function (f) { listeners.push(f); }, list: list, discover: discover, connect: connect, demo: demo,
    disconnect: disconnect, restore: restore, state: function () { return cur; },
    chainName: function () { return cur.demo ? 'Démo' : (CHAINS[cur.chainId] || (cur.chainId ? 'Chaîne ' + parseInt(cur.chainId, 16) : '')); },
    short: function (a) { a = a || cur.address; return a ? a.slice(0, 6) + '…' + a.slice(-4) : ''; }
  };
})();
