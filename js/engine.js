/* Owlysium — trading engine: isolated margin, fees, liquidation, TP/SL, limit orders, funding.
   Prices come from Feed (the real market). Funds are test USDC, stored per address in this browser. */
(function () {
  var C = window.ICARUS_CONFIG;
  var st = null, addr = null, listeners = [], notifiers = [];
  var OPEN = C.FEE_OPEN_BPS / 1e4, CLOSE = C.FEE_CLOSE_BPS / 1e4;
  var MIN_MARGIN = 10;

  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function note(kind, text) { notifiers.forEach(function (f) { try { f(kind, text); } catch (e) { console.error(e); } }); }
  function key(a) { return 'icarus:acct:' + a; }
  function blank() { return { v: 1, balance: C.START_BALANCE, positions: [], orders: [], history: [], nid: 1, fees: 0, seen: Date.now(), faucetAt: 0 }; }
  function load(a) {
    try { var r = localStorage.getItem(key(a)); if (r) { var o = JSON.parse(r); if (o && o.v === 1) return o; } } catch (e) {}
    return null;
  }
  function save() {
    if (!addr || !st) return;
    st.seen = Date.now();
    try { localStorage.setItem(key(addr), JSON.stringify(st)); } catch (e) {}
  }
  function dir(side) { return side === 'long' ? 1 : -1; }
  function label(p) { return (p.side === 'long' ? 'Long ' : 'Short ') + p.coin; }
  function fp(x) { var d = x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 4 : 6; return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function usd(n) { return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' USDC'; }

  function mmr(coin) { return 1 / (2 * Feed.maxLev(coin)); }
  function liqPrice(coin, side, entry, lev) {
    var m = mmr(coin);
    return side === 'long' ? entry * (1 - 1 / lev + m) : entry * (1 + 1 / lev - m);
  }

  /* Market order fill price: best price in the book if it is fresh, otherwise the mid price. */
  function execPrice(coin, side) {
    var b = Feed.book();
    if (b && b.coin === coin && Date.now() - b.ts < 5000 && b.asks.length && b.bids.length)
      return side === 'long' ? b.asks[0].px : b.bids[0].px;
    return Feed.mark(coin);
  }

  /* Quote: everything the order ticket shows before you confirm. */
  function quote(o) {
    var px = o.type === 'limit' && o.limitPx > 0 ? o.limitPx : execPrice(o.coin, o.side);
    var margin = +o.margin || 0, lev = +o.lev || 1;
    var notional = margin * lev, fee = notional * OPEN;
    return {
      px: px, margin: margin, lev: lev, notional: notional, fee: fee, cost: margin + fee,
      size: px > 0 ? notional / px : 0,
      liq: px > 0 ? liqPrice(o.coin, o.side, px, lev) : 0
    };
  }
  function maxMargin(lev) { return st ? Math.max(0, Math.floor(st.balance / (1 + lev * OPEN) * 100) / 100) : 0; }

  function checkStops(side, entry, liq, tp, sl) {
    if (tp) {
      if (side === 'long' && tp <= entry) return 'A long’s take-profit must be above the entry price.';
      if (side === 'short' && tp >= entry) return 'A short’s take-profit must be below the entry price.';
    }
    if (sl) {
      if (side === 'long' && sl >= entry) return 'A long’s stop-loss must be below the entry price.';
      if (side === 'short' && sl <= entry) return 'A short’s stop-loss must be above the entry price.';
      if (side === 'long' && sl <= liq) return 'The stop-loss is beyond the liquidation price, so it would never trigger.';
      if (side === 'short' && sl >= liq) return 'The stop-loss is beyond the liquidation price, so it would never trigger.';
    }
    return null;
  }

  function fill(o, px, ts) {
    var p = {
      id: o.id, coin: o.coin, side: o.side, lev: o.lev, margin: o.margin,
      entry: px, size: o.margin * o.lev / px, fee: o.fee,
      liq: liqPrice(o.coin, o.side, px, o.lev), tp: o.tp || 0, sl: o.sl || 0,
      opened: ts || Date.now(), funding: 0, fts: Date.now()
    };
    st.positions.unshift(p);
    st.fees += o.fee;
    return p;
  }

  function place(o) {
    if (!st) return { error: 'Connect a wallet to trade.' };
    var lev = Math.round(+o.lev), margin = Math.round(+o.margin * 100) / 100;
    var tp = +o.tp || 0, sl = +o.sl || 0;
    if (!(margin >= MIN_MARGIN)) return { error: 'Minimum stake: ' + MIN_MARGIN + ' USDC.' };
    if (!(lev >= 1 && lev <= Feed.maxLev(o.coin))) return { error: 'Maximum leverage on ' + o.coin + ' is ' + Feed.maxLev(o.coin) + 'x.' };
    if (!Feed.fresh(o.coin)) return { error: 'No ' + o.coin + ' price right now. Trading is paused until the feed is back.' };
    var mark = execPrice(o.coin, o.side), limit = o.type === 'limit';
    if (limit && !(+o.limitPx > 0)) return { error: 'Enter a limit price.' };
    // a limit order the market has already crossed fills at once, at the market price
    var resting = limit && (o.side === 'long' ? +o.limitPx < mark : +o.limitPx > mark);
    var px = resting ? +o.limitPx : mark;
    var fee = margin * lev * OPEN, cost = margin + fee;
    if (cost > st.balance + 1e-9) return { error: 'Not enough balance: this needs ' + usd(cost) + ' (stake + fee) and you have ' + usd(st.balance) + '.' };
    var err = checkStops(o.side, px, liqPrice(o.coin, o.side, px, lev), tp, sl);
    if (err) return { error: err };

    st.balance -= cost;
    var ord = { id: st.nid++, coin: o.coin, side: o.side, lev: lev, margin: margin, fee: fee, tp: tp, sl: sl, limitPx: px, ts: Date.now() };
    if (resting) {
      st.orders.unshift(ord);
      note('ok', 'Limit order placed: ' + label(ord) + ' at ' + fp(px));
    } else {
      fill(ord, px);
      note('ok', label(ord) + ' opened at ' + fp(px) + ', fee ' + usd(fee));
    }
    save(); emit();
    return { ok: true, resting: resting };
  }

  function cancel(id) {
    if (!st) return;
    var i = st.orders.findIndex(function (o) { return o.id === id; });
    if (i < 0) return;
    var o = st.orders.splice(i, 1)[0];
    st.balance += o.margin + o.fee;
    note('ok', 'Order cancelled, ' + usd(o.margin + o.fee) + ' returned to your balance.');
    save(); emit();
  }

  function upnl(p, mark) { return dir(p.side) * p.size * (mark - p.entry) + p.funding; }

  /* Closes all or part of a position at price px. */
  function settle(p, frac, px, reason, ts, quiet) {
    frac = Math.min(1, Math.max(0, frac));
    var size = p.size * frac, m = p.margin * frac, fund = p.funding * frac, openFee = p.fee * frac;
    var gross = dir(p.side) * size * (px - p.entry);
    var closeFee = px * size * CLOSE;
    var payout = reason === 'liq' ? 0 : Math.max(0, m + gross + fund - closeFee);
    st.balance += payout; st.fees += closeFee;
    st.history.unshift({
      coin: p.coin, side: p.side, lev: p.lev, entry: p.entry, exit: px, size: size, margin: m,
      pnl: payout - m, fee: openFee + closeFee, funding: fund, reason: reason, opened: p.opened, ts: ts || Date.now()
    });
    if (st.history.length > 200) st.history.length = 200;
    if (frac >= 0.999999) st.positions = st.positions.filter(function (x) { return x !== p; });
    else { p.size -= size; p.margin -= m; p.funding -= fund; p.fee -= openFee; }
    if (!quiet) {
      var pnl = payout - m, s = (pnl >= 0 ? '+' : '−') + usd(Math.abs(pnl));
      if (reason === 'liq') note('bad', label(p) + ' liquidated at ' + fp(px) + ': stake of ' + usd(m) + ' lost.');
      else if (reason === 'tp') note('ok', 'Take-profit hit on ' + label(p) + ': ' + s);
      else if (reason === 'sl') note('bad', 'Stop-loss hit on ' + label(p) + ': ' + s);
      else note(pnl >= 0 ? 'ok' : 'bad', label(p) + ' closed at ' + fp(px) + ': ' + s);
    }
  }

  function close(id, frac) {
    if (!st) return { error: 'No account.' };
    var p = st.positions.filter(function (x) { return x.id === id; })[0];
    if (!p) return { error: 'Position not found.' };
    if (!Feed.fresh(p.coin)) return { error: 'No ' + p.coin + ' price right now, so the position cannot be closed yet.' };
    settle(p, frac || 1, execPrice(p.coin, p.side === 'long' ? 'short' : 'long'), 'close');
    save(); emit();
    return { ok: true };
  }

  function setStops(id, tp, sl) {
    if (!st) return { error: 'No account.' };
    var p = st.positions.filter(function (x) { return x.id === id; })[0];
    if (!p) return { error: 'Position not found.' };
    tp = +tp || 0; sl = +sl || 0;
    var mark = Feed.mark(p.coin);
    if (mark) {
      if (tp && (p.side === 'long' ? tp <= mark : tp >= mark)) return { error: 'The current price is already past this take-profit.' };
      if (sl && (p.side === 'long' ? sl >= mark : sl <= mark)) return { error: 'The current price is already past this stop-loss.' };
      if (sl && (p.side === 'long' ? sl <= p.liq : sl >= p.liq)) return { error: 'The stop-loss must sit before the liquidation price.' };
    }
    p.tp = tp; p.sl = sl;
    note('ok', 'TP/SL updated on ' + label(p) + '.');
    save(); emit();
    return { ok: true };
  }

  /* Called on every price update. */
  function tick() {
    if (!st) return;
    var now = Date.now(), changed = false;
    st.orders.slice().forEach(function (o) {
      if (!Feed.fresh(o.coin)) return;
      var m = Feed.mark(o.coin);
      if (o.side === 'long' ? m <= o.limitPx : m >= o.limitPx) {
        st.orders = st.orders.filter(function (x) { return x !== o; });
        fill(o, o.limitPx);
        note('ok', 'Limit order filled: ' + label(o) + ' at ' + fp(o.limitPx));
        changed = true;
      }
    });
    st.positions.slice().forEach(function (p) {
      if (!Feed.fresh(p.coin)) { p.fts = now; return; }
      var m = Feed.mark(p.coin), d = Feed.get(p.coin), L = p.side === 'long';
      // funding: the real market's hourly rate; longs pay when it is positive
      var dt = Math.min(now - p.fts, 60000); p.fts = now;
      if (d && isFinite(d.funding) && dt > 0) p.funding -= dir(p.side) * p.size * m * d.funding * dt / 3600000;
      if (L ? m <= p.liq : m >= p.liq) { settle(p, 1, p.liq, 'liq'); changed = true; }
      else if (p.sl && (L ? m <= p.sl : m >= p.sl)) { settle(p, 1, m, 'sl'); changed = true; }
      else if (p.tp && (L ? m >= p.tp : m <= p.tp)) { settle(p, 1, m, 'tp'); changed = true; }
    });
    if (changed || now - st.seen > 5000) save();
    if (changed) emit();
  }

  /* Catch-up: what happened while the tab was closed, replayed on real candles. */
  function catchUp(since) {
    var a = addr, now = Date.now(), gap = now - since;
    if (gap < 60000 || !st || (!st.positions.length && !st.orders.length)) return;
    var interval = gap < 4 * 3600e3 ? '1m' : gap < 3 * 86400e3 ? '15m' : gap < 60 * 86400e3 ? '4h' : '1d';
    var coins = {};
    st.positions.concat(st.orders).forEach(function (x) { coins[x.coin] = 1; });
    Object.keys(coins).forEach(function (coin) {
      fetch(C.HL_REST, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'candleSnapshot', req: { coin: coin, interval: interval, startTime: since, endTime: now } })
      }).then(function (r) { return r.json(); }).then(function (cs) {
        if (a !== addr || !st || !Array.isArray(cs)) return;
        var events = 0;
        cs.forEach(function (k) {
          var h = +k.h, l = +k.l, t = +k.T || +k.t;
          if (!(h > 0 && l > 0) || +k.t < since - 1) return;   // skip the candle that had already started before you left
          st.orders.slice().forEach(function (o) {
            if (o.coin !== coin) return;
            if (o.side === 'long' ? l <= o.limitPx : h >= o.limitPx) {
              st.orders = st.orders.filter(function (x) { return x !== o; });
              fill(o, o.limitPx, t).skip = t; events++;
            }
          });
          st.positions.slice().forEach(function (p) {
            if (p.coin !== coin || p.skip === t) return;
            var L = p.side === 'long';
            // when the order of events inside one candle is unknown, assume the worst case
            if (L ? l <= p.liq : h >= p.liq) { settle(p, 1, p.liq, 'liq', t, true); events++; }
            else if (p.sl && (L ? l <= p.sl : h >= p.sl)) { settle(p, 1, p.sl, 'sl', t, true); events++; }
            else if (p.tp && (L ? h >= p.tp : l <= p.tp)) { settle(p, 1, p.tp, 'tp', t, true); events++; }
          });
        });
        st.positions.forEach(function (p) { delete p.skip; });
        if (events) {
          note('info', 'While you were away, ' + events + ' event' + (events > 1 ? 's' : '') + ' happened on ' + coin + '. See History.');
          save(); emit();
        }
      }).catch(function () {});
    });
  }

  function attach(a) {
    if (a === addr) return;
    if (addr) save();
    addr = a || null; st = null;
    if (addr) {
      st = load(addr);
      var since = st ? st.seen : 0;
      if (!st) { st = blank(); note('ok', usd(C.START_BALANCE) + ' of test funds credited to this account.'); }
      st.positions.forEach(function (p) { p.fts = Date.now(); });
      save();
      if (since) catchUp(since);
    }
    emit();
  }

  function faucet() {
    if (!st) return { error: 'Connect a wallet.' };
    var wait = 3600e3 - (Date.now() - (st.faucetAt || 0));
    if (wait > 0) return { error: 'Faucet already used. Try again in ' + Math.ceil(wait / 60000) + ' min.' };
    st.balance += C.FAUCET_AMOUNT; st.faucetAt = Date.now();
    note('ok', usd(C.FAUCET_AMOUNT) + ' of test funds added.');
    save(); emit();
    return { ok: true };
  }
  function reset() {
    if (!addr) return;
    st = blank(); save(); emit();
    note('ok', 'Account reset: ' + usd(C.START_BALANCE) + ' of test funds.');
  }

  function account() {
    if (!st) return null;
    var used = 0, pnl = 0, reserved = 0;
    st.positions.forEach(function (p) {
      used += p.margin;
      var m = Feed.mark(p.coin);
      if (m) pnl += Math.max(-p.margin, upnl(p, m));
    });
    st.orders.forEach(function (o) { reserved += o.margin + o.fee; });
    return { balance: st.balance, used: used, reserved: reserved, pnl: pnl, equity: st.balance + used + reserved + pnl, fees: st.fees };
  }

  window.addEventListener('beforeunload', save);

  window.Engine = {
    on: function (f) { listeners.push(f); }, onNote: function (f) { notifiers.push(f); },
    attach: attach, tick: tick, quote: quote, maxMargin: maxMargin, place: place, cancel: cancel, close: close,
    setStops: setStops, faucet: faucet, reset: reset, account: account, upnl: upnl, liqPrice: liqPrice,
    state: function () { return st; }, MIN_MARGIN: MIN_MARGIN, OPEN: OPEN, CLOSE: CLOSE
  };
})();
