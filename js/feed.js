/* Icarus — flux de prix en direct (API publique Hyperliquid : WebSocket + repli REST). */
(function () {
  var C = window.ICARUS_CONFIG;
  var wanted = {}; C.MARKETS.forEach(function (m) { wanted[m.coin] = m; });
  var px = {};            // coin -> {mark, prev, funding, oi, vol, oracle, maxLev, ts}
  var listeners = [], bookListeners = [];
  var ws = null, wsUp = false, retry = 0;
  var bookCoin = null, book = null, bookTimer = null;

  function emit(list) { list.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function slot(c) { return px[c] || (px[c] = { maxLev: wanted[c].lev }); }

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
        o.funding = +c.funding; o.oi = +c.openInterest; o.prev = +c.prevDayPx;
        o.vol = +c.dayNtlVlm; o.oracle = +c.oraclePx;
        var p = +(c.midPx || c.markPx);
        if (p > 0 && (!wsUp || !o.mark)) { o.mark = p; o.ts = now; }
      });
      emit(listeners);
    }).catch(function (e) { console.warn('[Icarus] REST indisponible :', e.message); });
  }

  function applyBook(d) {
    if (!d || d.coin !== bookCoin || !d.levels) return;
    var f = function (l) { return { px: +l.px, sz: +l.sz }; };
    book = { coin: d.coin, bids: d.levels[0].map(f), asks: d.levels[1].map(f), ts: Date.now() };
    emit(bookListeners);
  }
  function pollBook() {
    if (!bookCoin || wsUp) return;
    var c = bookCoin;
    post({ type: 'l2Book', coin: c }).then(function (d) { if (c === bookCoin) applyBook(d); }).catch(function () {});
  }

  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  function connect() {
    try { ws = new WebSocket(C.HL_WS); } catch (e) { return schedule(); }
    ws.onopen = function () {
      wsUp = true; retry = 0;
      send({ method: 'subscribe', subscription: { type: 'allMids' } });
      if (bookCoin) send({ method: 'subscribe', subscription: { type: 'l2Book', coin: bookCoin } });
    };
    ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.channel === 'allMids' && m.data && m.data.mids) {
        var now = Date.now(), mids = m.data.mids;
        for (var c in wanted) { var p = +mids[c]; if (p > 0) { var o = slot(c); o.mark = p; o.ts = now; } }
        emit(listeners);
      } else if (m.channel === 'l2Book') applyBook(m.data);
    };
    ws.onclose = function () { wsUp = false; ws = null; schedule(); };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }
  function schedule() { retry++; setTimeout(connect, Math.min(15000, 800 * retry)); }

  window.Feed = {
    start: function () {
      pollCtx(); connect();
      setInterval(pollCtx, 4000);
      setInterval(function () { if (wsUp) send({ method: 'ping' }); }, 30000);
      bookTimer = setInterval(pollBook, 2500);
    },
    on: function (f) { listeners.push(f); },
    onBook: function (f) { bookListeners.push(f); },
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
      if (bookCoin) send({ method: 'unsubscribe', subscription: { type: 'l2Book', coin: bookCoin } });
      bookCoin = c; book = null; emit(bookListeners);
      send({ method: 'subscribe', subscription: { type: 'l2Book', coin: c } });
      pollBook();
    },
    book: function () { return book; },
    _inject: function (c, p) { var o = slot(c); o.mark = p; o.ts = Date.now(); emit(listeners); } // tests
  };
})();
