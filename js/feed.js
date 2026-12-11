/* Owlysium — live market feed (public Hyperliquid API: WebSocket with REST fallback).
   Prices, order book and trades. If the WebSocket goes quiet, fall back to REST and reconnect. */
(function () {
  var C = window.ICARUS_CONFIG;
  var wanted = {}; C.MARKETS.forEach(function (m) { wanted[m.coin] = m; });
  var px = {};            // coin -> {mark, prev, funding, oi, vol, oracle, maxLev, ts}
  var listeners = [], bookListeners = [], tradeListeners = [];
  var ws = null, wsUp = false, retry = 0, lastMsg = 0;
  var bookCoin = null, book = null, trades = [], lastSub = 0;

  function emit(list) { list.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function slot(c) { return px[c] || (px[c] = { maxLev: wanted[c].lev }); }
  function bookFresh(ms) { return !!(book && book.coin === bookCoin && Date.now() - book.ts < (ms || 4000)); }

  function post(body) {
    return fetch(C.HL_REST, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }

  function pollCtx() {
    return post({ type: 'metaAndAssetCtxs' }).then(function (res) {
      var uni = res[0].universe, ctxs = res[1], now = Date.now();
      uni.forEach(function (u, i) {
        if (!wanted[u.name] || !ctxs[i]) return;
        var c = ctxs[i], o = slot(u.name);
        if (u.maxLeverage) o.maxLev = +u.maxLeverage;
        o.idx = i; o.szDecimals = +u.szDecimals || 0;
        o.funding = +c.funding; o.oi = +c.openInterest; o.prev = +c.prevDayPx;
        o.vol = +c.dayNtlVlm; o.oracle = +c.oraclePx;
        var p = +(c.midPx || c.markPx);
        if (p > 0 && (!wsUp || !o.mark || now - o.ts > 5000)) { o.mark = p; o.ts = now; }
      });
      emit(listeners);
    }).catch(function (e) { console.warn('[Owlysium] REST unavailable:', e.message); });
  }

  function applyBook(d) {
    if (!d || d.coin !== bookCoin || !d.levels || !d.levels[0] || !d.levels[1]) return;
    var f = function (l) { return { px: +l.px, sz: +l.sz }; };
    var bids = d.levels[0].map(f), asks = d.levels[1].map(f);
    if (!bids.length || !asks.length) return;
    book = { coin: d.coin, bids: bids, asks: asks, ts: Date.now() };
    // the displayed market price follows the book mid: one price everywhere on screen
    var o = slot(d.coin); o.mark = (bids[0].px + asks[0].px) / 2; o.ts = book.ts;
    emit(bookListeners); emit(listeners);
  }
  function applyTrades(list) {
    if (!Array.isArray(list)) return;
    var add = [];
    list.forEach(function (t) { if (t && t.coin === bookCoin && +t.px > 0) add.push({ px: +t.px, sz: +t.sz, buy: t.side === 'B', t: +t.time || Date.now() }); });
    if (!add.length) return;
    add.sort(function (a, b) { return b.t - a.t; });
    trades = add.concat(trades).slice(0, 60);
    emit(tradeListeners);
  }
  function pollBook() {
    if (!bookCoin || (wsUp && bookFresh(6000))) return;
    var c = bookCoin;
    post({ type: 'l2Book', coin: c }).then(function (d) { if (c === bookCoin) applyBook(d); }).catch(function () {});
    if (wsUp && Date.now() - lastSub > 10000) subBook();   // the socket is open but the book stopped coming: resubscribe
  }

  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  function subBook() {
    if (!bookCoin) return; lastSub = Date.now();
    send({ method: 'subscribe', subscription: { type: 'l2Book', coin: bookCoin } });
    send({ method: 'subscribe', subscription: { type: 'trades', coin: bookCoin } });
  }
  function connect() {
    try { ws = new WebSocket(C.HL_WS); } catch (e) { return schedule(); }
    var me = ws;
    me.onopen = function () {
      if (ws !== me) return;
      wsUp = true; retry = 0; lastMsg = Date.now();
      send({ method: 'subscribe', subscription: { type: 'allMids' } });
      subBook();
    };
    me.onmessage = function (ev) {
      if (ws !== me) return;
      lastMsg = Date.now();
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.channel === 'allMids' && m.data && m.data.mids) {
        var now = Date.now(), mids = m.data.mids;
        for (var c in wanted) {
          if (c === bookCoin && bookFresh(3000)) continue;   // this market is already fed by its book
          var p = +mids[c]; if (p > 0) { var o = slot(c); o.mark = p; o.ts = now; }
        }
        emit(listeners);
      } else if (m.channel === 'l2Book') applyBook(m.data);
      else if (m.channel === 'trades') applyTrades(m.data);
    };
    me.onclose = function () { if (ws !== me) return; wsUp = false; ws = null; schedule(); };
    me.onerror = function () { try { me.close(); } catch (e) {} };
  }
  function schedule() { retry++; setTimeout(connect, Math.min(15000, 800 * retry)); }
  function watchdog() {
    if (wsUp) send({ method: 'ping' });
    // socket open but silent for 12s: close it, onclose reconnects
    if (wsUp && Date.now() - lastMsg > 12000 && ws) { try { ws.close(); } catch (e) {} }
  }

  var started = false;
  window.Feed = {
    start: function () {
      if (started) return; started = true;
      pollCtx(); connect();
      setInterval(pollCtx, 4000);
      setInterval(watchdog, 5000);
      setInterval(pollBook, 2000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) { pollCtx(); pollBook(); if (!wsUp && !ws) connect(); } });
    },
    on: function (f) { listeners.push(f); },
    onBook: function (f) { bookListeners.push(f); },
    onTrades: function (f) { tradeListeners.push(f); },
    get: function (c) { return px[c] || null; },
    mark: function (c) { var o = px[c]; return o && o.mark ? o.mark : 0; },
    fresh: function (c) { var o = px[c]; return !!(o && o.mark && Date.now() - o.ts < C.STALE_MS); },
    maxLev: function (c) { var o = px[c]; return (o && o.maxLev) || wanted[c].lev; },
    status: function () {
      var any = false; for (var c in px) if (px[c].ts && Date.now() - px[c].ts < C.STALE_MS) any = true;
      return any ? (wsUp ? 'live' : 'rest') : 'down';
    },
    setBook: function (c) {
      if (c === bookCoin) return;
      if (bookCoin) {
        send({ method: 'unsubscribe', subscription: { type: 'l2Book', coin: bookCoin } });
        send({ method: 'unsubscribe', subscription: { type: 'trades', coin: bookCoin } });
      }
      bookCoin = c; book = null; trades = [];
      emit(bookListeners); emit(tradeListeners);
      subBook(); pollBook();
    },
    book: function () { return book && book.coin === bookCoin ? book : null; },
    trades: function () { return trades; },
    _inject: function (c, p) { var o = slot(c); o.mark = p; o.ts = Date.now(); emit(listeners); } // tests
  };
})();
