/* Owlysium — live engine: real orders on Hyperliquid, signed in the browser.
   The user's wallet signs two approvals once (a trading key held in this browser, and Owlysium's fee);
   after that, orders are signed by the trading key. That key can trade but can never withdraw funds.
   Same interface as the demo engine, so the screens do not care which one is active. */
(function () {
  var C = window.ICARUS_CONFIG, H = window.OwlHL;
  var listeners = [], notifiers = [];
  var addr = null, st = null, acct = null, timer = null, gen = 0, lastFills = 0, taker = C.EXCH_FEE_BPS / 1e4;
  var transport = null, info = null, agentEx = null;
  var builder = H && H.isAddress(String(C.BUILDER || '').trim()) ? String(C.BUILDER).trim().toLowerCase() : null;
  var OWL = builder ? C.OWL_FEE_BPS / 1e4 : 0;

  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function note(kind, text) { notifiers.forEach(function (f) { try { f(kind, text); } catch (e) { console.error(e); } }); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function fp(x) { var d = x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 4 : 6; return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function usd(n) { return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' USDC'; }
  function meta(coin) { var d = Feed.get(coin); return d && d.idx !== undefined ? d : null; }
  function wanted(coin) { return C.MARKETS.some(function (m) { return m.coin === coin; }); }
  function why(e) {   // turn an SDK or wallet error into one plain sentence
    if (e && (e.code === 4001 || /reject|denied/i.test(e.message || ''))) return 'You rejected the request in your wallet.';
    var m = (e && (e.shortMessage || e.message)) || String(e);
    if (/does not exist|must deposit|insufficient/i.test(m)) return 'Hyperliquid refused: ' + m.replace(/\s+/g, ' ').slice(0, 180) + ' Deposit USDC on Hyperliquid first.';
    return 'Hyperliquid refused: ' + m.replace(/\s+/g, ' ').slice(0, 220);
  }

  function clients() {
    if (!transport) { transport = new H.HttpTransport(); info = new H.InfoClient({ transport: transport }); }
  }
  function userEx() {   // signs with the user's own wallet: approvals only
    var w = Wallet.state();
    var wc = H.createWalletClient({ account: w.address, transport: H.custom(w.provider) });
    return new H.ExchangeClient({ transport: transport, wallet: wc });
  }
  /* The trading key: created here, approved once by the wallet, kept in this browser. */
  function ensureAgent() {
    var a = addr, k = ls('icarus:agent:' + a), account = k ? H.privateKeyToAccount(k) : null;
    var check = account ? info.extraAgents({ user: a }).then(function (l) {
      return (l || []).some(function (x) { return x.address.toLowerCase() === account.address.toLowerCase() && (!x.validUntil || x.validUntil > Date.now() + 60000); });
    }, function () { return false; }) : Promise.resolve(false);
    return check.then(function (ok) {
      if (ok) return account;
      var key = H.generatePrivateKey(); account = H.privateKeyToAccount(key);
      note('info', 'Approve the Owlysium trading key in your wallet. It can place orders but can never withdraw.');
      return userEx().approveAgent({ agentAddress: account.address, agentName: 'Owlysium' }).then(function () { ls('icarus:agent:' + a, key); return account; });
    }).then(function (acc) {
      agentEx = new H.ExchangeClient({ transport: transport, wallet: acc });
      return acc;
    });
  }
  function ensureBuilder() {
    if (!builder) return Promise.resolve();
    var need = C.OWL_FEE_BPS * 10;   // tenths of a basis point
    return info.maxBuilderFee({ user: addr, builder: builder }).then(function (v) {
      if (+v >= need) return;
      note('info', 'Approve Owlysium’s fee of ' + C.OWL_FEE_BPS / 100 + '% on opening orders in your wallet.');
      return userEx().approveBuilderFee({ builder: builder, maxFeeRate: (C.OWL_FEE_BPS / 100) + '%' });
    });
  }

  /* ——— reading the account ——— */
  function refresh(withFills) {
    if (!addr) return Promise.resolve();
    var a = addr, g = gen, jobs = [info.clearinghouseState({ user: a }), info.frontendOpenOrders({ user: a })];
    if (withFills || Date.now() - lastFills > 20000) { jobs.push(info.userFills({ user: a })); lastFills = Date.now(); }
    return Promise.all(jobs).then(function (r) {
      if (a !== addr || g !== gen) return;
      var cs = r[0], oo = r[1] || [], stops = {}, levs = {};
      oo.forEach(function (o) {
        if (!o.isTrigger || !o.reduceOnly) return;
        var s = stops[o.coin] || (stops[o.coin] = { tp: 0, sl: 0, oids: [] });
        s.oids.push(o.oid);
        if (/take profit/i.test(o.orderType)) s.tp = +o.triggerPx; else if (/stop/i.test(o.orderType)) s.sl = +o.triggerPx;
      });
      var positions = [];
      (cs.assetPositions || []).forEach(function (x) {
        var p = x.position, szi = +p.szi; if (!szi || !wanted(p.coin) || !meta(p.coin)) return;
        var s = stops[p.coin] || {};
        levs[p.coin] = p.leverage.value;
        positions.push({
          id: meta(p.coin).idx, coin: p.coin, side: szi > 0 ? 'long' : 'short', lev: p.leverage.value, cross: p.leverage.type === 'cross',
          margin: +p.marginUsed, entry: +p.entryPx, size: Math.abs(szi), szi: p.szi, fee: 0, liq: +p.liquidationPx || 0, tp: s.tp || 0, sl: s.sl || 0,
          funding: -(+((p.cumFunding || {}).sinceOpen) || 0), upnl: +p.unrealizedPnl, stopOids: s.oids || []
        });
      });
      var orders = oo.filter(function (o) { return !o.isTrigger && wanted(o.coin) && meta(o.coin); }).map(function (o) {
        var lev = levs[o.coin] || +ls('icarus:lev:' + a + ':' + o.coin) || 0, px = +o.limitPx, sz = +o.sz;
        return { id: o.oid, coin: o.coin, side: o.side === 'B' ? 'long' : 'short', lev: lev, margin: lev ? px * sz / lev : px * sz, fee: 0, limitPx: px, size: sz, ts: o.timestamp, reduce: !!o.reduceOnly };
      });
      var ms = cs.marginSummary || {};
      st.balance = +cs.withdrawable || 0; st.positions = positions; st.orders = orders;
      acct = { balance: st.balance, used: +ms.totalMarginUsed || 0, reserved: 0, pnl: positions.reduce(function (t, p) { return t + p.upnl; }, 0), equity: +ms.accountValue || 0, fees: st.fees };
      if (r[2]) fills(r[2]);
      if (positions.some(function (p) { return p.sl; })) flag('sl');
      if (orders.length) flag('limit');
      st.ready = true;
      emit();
    }).catch(function (e) { console.warn('[Owlysium] account read failed:', e && e.message); });
  }
  function fills(list) {
    var hist = [], led = [], fees = 0;
    (list || []).slice(0, 400).forEach(function (f) {
      var fee = +f.fee + (+f.builderFee || 0), pnl = +f.closedPnl || 0, sz = +f.sz, px = +f.px, closing = /^close/i.test(f.dir || '') || pnl !== 0;
      var side = /short/i.test(f.dir || '') ? 'short' : 'long';
      fees += fee;
      led.push({ ts: f.time, type: f.liquidation ? 'liq' : closing ? 'close' : 'open', coin: f.coin, amt: pnl - fee,
        note: (f.dir || (f.side === 'B' ? 'Buy' : 'Sell')) + ' ' + sz + ' at ' + fp(px) + ', fee ' + usd(fee) });
      if (!closing) return;
      var d = side === 'long' ? 1 : -1;
      hist.push({ coin: f.coin, side: side, lev: '', entry: sz ? px - pnl / (sz * d) : px, exit: px, size: sz, margin: 0, pnl: pnl - fee, fee: fee, funding: 0, reason: f.liquidation ? 'liq' : 'close', ts: f.time });
    });
    st.history = hist; st.ledger = led; st.fees = fees;
    if (hist.length) flag('closed');
  }
  function flag(k) { if (!st.flags[k]) { st.flags[k] = 1; ls('icarus:liveflags:' + addr, JSON.stringify(st.flags)); } }

  function attach(a) {
    a = a || null;
    if (a === addr) return;
    addr = a; gen++; st = null; acct = null; agentEx = null; clearInterval(timer);
    if (addr) {
      clients();
      var fl = {}; try { fl = JSON.parse(ls('icarus:liveflags:' + addr) || '{}'); } catch (e) {}
      st = { live: true, ready: false, balance: 0, positions: [], orders: [], history: [], ledger: [], flags: fl, fees: 0,
        agent: { on: false, sl: { on: false, pct: 50 }, tp: { on: false, roe: 50 }, guard: { on: false, equity: 0 }, log: [] } };
      info.userFees({ user: addr }).then(function (f) { if (+f.userCrossRate > 0) taker = +f.userCrossRate; }, function () {});
      refresh(true);
      timer = setInterval(function () { if (!document.hidden) refresh(); }, 3000);
    }
    emit();
  }

  /* ——— quoting ——— */
  function execPrice(coin, side) {
    var b = Feed.book();
    if (b && b.coin === coin && Date.now() - b.ts < 5000 && b.asks.length && b.bids.length) return side === 'long' ? b.asks[0].px : b.bids[0].px;
    return Feed.mark(coin);
  }
  function quote(o) {
    var px = o.type === 'limit' && o.limitPx > 0 ? o.limitPx : execPrice(o.coin, o.side), margin = +o.margin || 0, lev = +o.lev || 1;
    var notional = margin * lev, fee = notional * (OWL + taker);
    return { px: px, margin: margin, lev: lev, notional: notional, fee: fee, cost: margin + fee, size: px > 0 ? notional / px : 0, liq: px > 0 ? PaperEngine.liqPrice(o.coin, o.side, px, lev) : 0 };
  }
  function maxMargin(lev) { return st ? Math.max(0, Math.floor(st.balance / (1 + lev * (OWL + taker)) * 100) / 100) : 0; }

  /* ——— orders ——— */
  var busy = false;
  function guard(fn) {   // one signed action at a time
    if (busy) return Promise.resolve({ error: 'Another order is still being sent.' });
    busy = true;
    return fn().then(function (r) { busy = false; refresh(true); setTimeout(function () { refresh(true); }, 1500); return r; }, function (e) { busy = false; refresh(true); return { error: why(e) }; });
  }
  function statusOf(res) { var s = res && res.response && res.response.data && res.response.data.statuses; return (s && s[0]) || {}; }

  function place(o) {
    if (!st) return { error: 'Connect a wallet to trade.' };
    var m = meta(o.coin); if (!m) return { error: 'Market data for ' + o.coin + ' has not loaded yet.' };
    if (!Feed.fresh(o.coin)) return { error: 'No ' + o.coin + ' price right now. Trading is paused until the feed is back.' };
    var lev = Math.round(+o.lev), margin = +o.margin, long = o.side === 'long', limit = o.type === 'limit';
    if (!(lev >= 1 && lev <= Feed.maxLev(o.coin))) return { error: 'Maximum leverage on ' + o.coin + ' is ' + Feed.maxLev(o.coin) + 'x.' };
    if (limit && !(+o.limitPx > 0)) return { error: 'Enter a limit price.' };
    var mark = execPrice(o.coin, o.side), q = quote(o);
    if (q.notional < 10) return { error: 'Hyperliquid’s minimum order value is 10 USDC. Raise the stake or the leverage.' };
    if (q.cost > st.balance + 1e-9) return { error: 'Not enough balance: this needs about ' + usd(q.cost) + ' and you have ' + usd(st.balance) + ' available on Hyperliquid.' };
    var resting = limit && (long ? +o.limitPx < mark : +o.limitPx > mark);
    if (resting && (o.tp || o.sl)) return { error: 'On a live limit order, add the take-profit and stop-loss once it has filled.' };
    var ref = resting ? +o.limitPx : mark, tp = +o.tp || 0, sl = +o.sl || 0;
    if (tp && (long ? tp <= ref : tp >= ref)) return { error: 'The take-profit must be ' + (long ? 'above' : 'below') + ' the entry price.' };
    if (sl && (long ? sl >= ref : sl <= ref)) return { error: 'The stop-loss must be ' + (long ? 'below' : 'above') + ' the entry price.' };
    var px, sz;
    try {
      px = H.formatPrice(resting ? +o.limitPx : mark * (long ? 1 + C.SLIPPAGE : 1 - C.SLIPPAGE), m.szDecimals);
      sz = H.formatSize(q.notional / ref, m.szDecimals);
    } catch (e) { return { error: 'This order is too small for ' + o.coin + ' on Hyperliquid. Raise the stake or the leverage.' }; }
    var label = (long ? 'Long ' : 'Short ') + o.coin;
    return guard(function () {
      return ensureAgent().then(ensureBuilder).then(function () {
        return agentEx.updateLeverage({ asset: m.idx, isCross: false, leverage: lev });
      }).then(function () {
        ls('icarus:lev:' + addr + ':' + o.coin, String(lev));
        var act = { orders: [{ a: m.idx, b: long, p: px, s: sz, r: false, t: { limit: { tif: resting ? 'Gtc' : 'Ioc' } } }], grouping: 'na' };
        if (builder) act.builder = { b: builder, f: C.OWL_FEE_BPS * 10 };
        return agentEx.order(act);
      }).then(function (res) {
        var s = statusOf(res);
        if (s.error) return { error: 'Hyperliquid refused: ' + s.error };
        if (s.resting) { flag('limit'); note('ok', 'Limit order placed on Hyperliquid: ' + label + ' at ' + fp(+px)); return { ok: true, resting: true }; }
        var filled = s.filled || {};
        note('ok', label + ' opened on Hyperliquid at ' + fp(+filled.avgPx || ref) + ', size ' + (filled.totalSz || sz));
        if (!tp && !sl) return { ok: true };
        return stops(m, o.coin, long, filled.totalSz || sz, tp, sl).then(function () { return { ok: true }; }, function (e) {
          note('bad', 'The position is open, but the take-profit or stop-loss was not placed. ' + why(e)); return { ok: true };
        });
      });
    });
  }
  /* Take-profit and stop-loss as reduce-only trigger orders tied to the position. No Owlysium fee on these. */
  function stops(m, coin, long, size, tp, sl) {
    var orders = [], mk = function (px, kind) {
      return { a: m.idx, b: !long, p: H.formatPrice(px, m.szDecimals), s: String(size), r: true, t: { trigger: { isMarket: true, triggerPx: H.formatPrice(px, m.szDecimals), tpsl: kind } } };
    };
    if (tp) orders.push(mk(tp, 'tp')); if (sl) orders.push(mk(sl, 'sl'));
    if (!orders.length) return Promise.resolve();
    return agentEx.order({ orders: orders, grouping: 'positionTpsl' }).then(function (res) {
      var bad = ((res.response || {}).data || {}).statuses || []; bad = bad.filter(function (s) { return s && s.error; })[0];
      if (bad) throw new Error(bad.error);
      if (sl) flag('sl');
    });
  }
  function pos(id) { return st && st.positions.filter(function (p) { return p.id === id; })[0]; }

  function close(id, frac) {
    var p = pos(id); if (!p) return { error: 'Position not found.' };
    var m = meta(p.coin), long = p.side === 'long';
    if (!Feed.fresh(p.coin)) return { error: 'No ' + p.coin + ' price right now, so the position cannot be closed yet.' };
    frac = Math.min(1, Math.max(0, frac || 1));
    var px, sz, mark = execPrice(p.coin, long ? 'short' : 'long');
    try {
      px = H.formatPrice(mark * (long ? 1 - C.SLIPPAGE : 1 + C.SLIPPAGE), m.szDecimals);
      sz = frac >= 0.999 ? String(p.size) : H.formatSize(p.size * frac, m.szDecimals);
    } catch (e) { return { error: 'That share of the position is too small to close on its own. Close a larger share.' }; }
    return guard(function () {
      return ensureAgent().then(function () {
        return agentEx.order({ orders: [{ a: m.idx, b: !long, p: px, s: sz, r: true, t: { limit: { tif: 'Ioc' } } }], grouping: 'na' });
      }).then(function (res) {
        var s = statusOf(res);
        if (s.error) return { error: 'Hyperliquid refused: ' + s.error };
        flag('closed');
        note('ok', (long ? 'Long ' : 'Short ') + p.coin + ' closed on Hyperliquid at ' + fp(+(s.filled || {}).avgPx || mark));
        return { ok: true };
      });
    });
  }
  function cancel(id) {
    var o = st && st.orders.filter(function (x) { return x.id === id; })[0]; if (!o) return { error: 'Order not found.' };
    var m = meta(o.coin);
    return guard(function () {
      return ensureAgent().then(function () { return agentEx.cancel({ cancels: [{ a: m.idx, o: o.id }] }); }).then(function () { note('ok', 'Order cancelled on Hyperliquid.'); return { ok: true }; });
    });
  }
  function setStops(id, tp, sl) {
    var p = pos(id); if (!p) return { error: 'Position not found.' };
    tp = +tp || 0; sl = +sl || 0;
    var m = meta(p.coin), long = p.side === 'long', mark = Feed.mark(p.coin);
    if (mark) {
      if (tp && (long ? tp <= mark : tp >= mark)) return { error: 'The current price is already past this take-profit.' };
      if (sl && (long ? sl >= mark : sl <= mark)) return { error: 'The current price is already past this stop-loss.' };
      if (sl && p.liq && (long ? sl <= p.liq : sl >= p.liq)) return { error: 'The stop-loss must sit before the liquidation price.' };
    }
    return guard(function () {
      return ensureAgent().then(function () {
        return p.stopOids.length ? agentEx.cancel({ cancels: p.stopOids.map(function (o) { return { a: m.idx, o: o }; }) }) : null;
      }).then(function () { return stops(m, p.coin, long, p.size, tp, sl); }).then(function () {
        note('ok', 'TP/SL updated on ' + (long ? 'Long ' : 'Short ') + p.coin + '.'); return { ok: true };
      });
    });
  }

  window.LiveEngine = {
    on: function (f) { listeners.push(f); }, onNote: function (f) { notifiers.push(f); },
    attach: attach, tick: function () {}, quote: quote, maxMargin: maxMargin, place: place, cancel: cancel, close: close, setStops: setStops,
    setAgent: function () {}, faucet: function () { return { error: 'Deposit USDC on Hyperliquid to fund a live account.' }; }, reset: function () {},
    account: function () { return st && st.ready ? acct : st ? { balance: 0, used: 0, reserved: 0, pnl: 0, equity: 0, fees: 0 } : null; },
    upnl: function (p, mark) { return (p.side === 'long' ? 1 : -1) * p.size * (mark - p.entry); },
    state: function () { return st; }, builder: function () { return builder; },
    get OPEN() { return OWL + taker; }, get CLOSE() { return taker; }, get OWL() { return OWL; }, get TAKER() { return taker; }, MIN_MARGIN: 0
  };

  /* ——— one Engine for the screens: live for wallets, simulated for demo accounts ——— */
  var live = false, P = window.PaperEngine, L = window.LiveEngine;
  function A() { return live ? L : P; }
  window.Engine = {
    on: function (f) { P.on(f); L.on(f); }, onNote: function (f) { P.onNote(f); L.onNote(f); },
    attach: function (a, isLive) { live = !!(a && isLive); if (live) { P.attach(null); L.attach(a); } else { L.attach(null); P.attach(a || null); } },
    live: function () { return live; },
    tick: function () { A().tick(); }, quote: function (o) { return A().quote(o); }, maxMargin: function (l) { return A().maxMargin(l); },
    place: function (o) { return A().place(o); }, cancel: function (i) { return A().cancel(i); }, close: function (i, f) { return A().close(i, f); },
    setStops: function (i, t, s) { return A().setStops(i, t, s); }, setAgent: function (p) { return A().setAgent(p); },
    accounts: function () { return P.accounts(); }, faucet: function () { return A().faucet(); }, reset: function () { return A().reset(); },
    account: function () { return A().account(); }, upnl: function (p, m) { return A().upnl(p, m); }, liqPrice: P.liqPrice, state: function () { return A().state(); },
    get OPEN() { return A().OPEN; }, get CLOSE() { return A().CLOSE; }, get MIN_MARGIN() { return A().MIN_MARGIN; },
    get OWL() { return live ? L.OWL : C.OWL_FEE_BPS / 1e4; }, get TAKER() { return live ? L.TAKER : C.EXCH_FEE_BPS / 1e4; }
  };
})();
