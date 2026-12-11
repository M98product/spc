/* Owlysium — trading engine: isolated margin, fees, liquidation, TP/SL, limit orders, funding.
   Prices come from Feed (the real market). This is the demo engine: funds are play USDC, stored per address in this browser. Live accounts use live.js. */
(function () {
  var C = window.ICARUS_CONFIG;
  var st = null, addr = null, listeners = [], notifiers = [];
  var OPEN = C.FEE_OPEN_BPS / 1e4, CLOSE = C.FEE_CLOSE_BPS / 1e4;
  var MIN_MARGIN = 10;

  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function note(kind, text) { notifiers.forEach(function (f) { try { f(kind, text); } catch (e) { console.error(e); } }); }
  function key(a) { return 'icarus:acct:' + a; }
  function agentDefaults() { return { on: false, sl: { on: true, pct: 50 }, tp: { on: false, roe: 50 }, guard: { on: false, equity: 5000 }, log: [] }; }
  function blank() { return { v: 1, balance: C.START_BALANCE, positions: [], orders: [], history: [], ledger: [], flags: {}, agent: agentDefaults(), nid: 1, fees: 0, seen: Date.now(), faucetAt: 0 }; }
  function shape(o) {   // accounts saved by an earlier version gain the newer fields
    if (!o.ledger) o.ledger = []; if (!o.flags) o.flags = {};
    if (!o.agent) o.agent = agentDefaults();
    return o;
  }
  /* Ledger: every movement of the balance, newest first. */
  function led(type, coin, amt, note, ts) {
    st.ledger.unshift({ ts: ts || Date.now(), type: type, coin: coin || '', amt: amt, bal: st.balance, note: note });
    if (st.ledger.length > 500) st.ledger.length = 500;
  }
  function load(a) {
    try { var r = localStorage.getItem(key(a)); if (r) { var o = JSON.parse(r); if (o && o.v === 1) return shape(o); } } catch (e) {}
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
    if (sl) st.flags.sl = 1;
    if (resting) {
      st.flags.limit = 1;
      led('order', o.coin, -cost, 'Limit ' + o.side + ' ' + lev + 'x at ' + fp(px) + ': stake and fee reserved');
      st.orders.unshift(ord);
      note('ok', 'Limit order placed: ' + label(ord) + ' at ' + fp(px));
    } else {
      fill(ord, px);
      led('open', o.coin, -cost, (o.side === 'long' ? 'Long ' : 'Short ') + lev + 'x opened at ' + fp(px) + ', fee ' + usd(fee));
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
    led('cancel', o.coin, o.margin + o.fee, 'Limit order cancelled: stake and fee returned');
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
    st.flags.closed = 1;
    led(reason, p.coin, payout, (p.side === 'long' ? 'Long ' : 'Short ') + p.lev + 'x ' + ({ close: 'closed', tp: 'take-profit', sl: 'stop-loss', liq: 'liquidated', agent: 'closed by the agent' })[reason] + ' at ' + fp(px) + ', result ' + (payout - m >= 0 ? '+' : '−') + usd(Math.abs(payout - m)), ts);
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
    p.tp = tp; p.sl = sl; if (sl) st.flags.sl = 1;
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
        led('fill', o.coin, 0, 'Limit ' + o.side + ' ' + o.lev + 'x filled at ' + fp(o.limitPx));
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
    if (runAgent()) changed = true;
    if (changed || now - st.seen > 5000) save();
    if (changed) emit();
  }

  /* Argus, the watchman: three plain rules that act on your positions while this tab is open. */
  function alog(text) { st.agent.log.unshift({ ts: Date.now(), text: text }); if (st.agent.log.length > 60) st.agent.log.length = 60; note('info', 'Argus: ' + text); }
  function runAgent() {
    var a = st.agent, did = false;
    if (!a || !a.on) return false;
    st.positions.slice().forEach(function (p) {
      if (!Feed.fresh(p.coin)) return;
      var m = Feed.mark(p.coin), L = p.side === 'long';
      if (a.sl.on && !p.sl) {
        var sl = p.entry + (p.liq - p.entry) * Math.min(95, Math.max(5, a.sl.pct)) / 100;
        if (L ? sl < m : sl > m) { p.sl = sl; st.flags.sl = 1; alog('stop-loss set at ' + fp(sl) + ' on ' + label(p)); did = true; }
      }
      if (a.tp.on && upnl(p, m) / p.margin * 100 >= a.tp.roe) {
        alog('took profit on ' + label(p) + ' at +' + Math.round(upnl(p, m) / p.margin * 100) + '% return');
        settle(p, 1, m, 'agent'); did = true;
      }
    });
    if (a.guard.on && st.positions.length) {
      var acc = account();
      if (acc.equity < a.guard.equity) {
        alog('equity fell under ' + usd(a.guard.equity) + ': closing every position');
        st.positions.slice().forEach(function (p) { if (Feed.fresh(p.coin)) settle(p, 1, Feed.mark(p.coin), 'agent', 0, true); });
        a.guard.on = false; alog('equity guard switched itself off after firing'); did = true;
      }
    }
    return did;
  }
  function setAgent(patch) {
    if (!st) return;
    var a = st.agent;
    if ('on' in patch) { a.on = !!patch.on; alog(a.on ? 'on watch' : 'standing down'); }
    ['sl', 'tp', 'guard'].forEach(function (k) { if (patch[k]) for (var f in patch[k]) a[k][f] = patch[k][f]; });
    save(); emit();
  }

  /* Every account stored in this browser, ranked by equity. */
  function accounts() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i); if (k.indexOf('icarus:acct:') !== 0) continue;
        var a = k.slice(12), o = a === addr ? st : shape(JSON.parse(localStorage.getItem(k)));
        var eq = o.balance, real = 0, wins = 0;
        o.positions.forEach(function (p) { var m = Feed.mark(p.coin); eq += p.margin + (m ? Math.max(-p.margin, upnl(p, m)) : 0); });
        o.orders.forEach(function (x) { eq += x.margin + x.fee; });
        o.history.forEach(function (h) { real += h.pnl; if (h.pnl > 0) wins++; });
        out.push({ address: a, me: a === addr, equity: eq, realized: real, trades: o.history.length, wins: wins, fees: o.fees, open: o.positions.length });
      }
    } catch (e) {}
    return out.sort(function (x, y) { return y.equity - x.equity; });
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
              led('fill', o.coin, 0, 'Limit ' + o.side + ' ' + o.lev + 'x filled at ' + fp(o.limitPx) + ' while you were away', t);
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
      if (!st) { st = blank(); led('credit', '', C.START_BALANCE, 'Play funds credited to the new demo account'); note('ok', usd(C.START_BALANCE) + ' of play money credited to this demo account.'); }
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
    led('credit', '', C.FAUCET_AMOUNT, 'Play funds from the faucet');
    note('ok', usd(C.FAUCET_AMOUNT) + ' of play money added.');
    save(); emit();
    return { ok: true };
  }
  function reset() {
    if (!addr) return;
    st = blank(); led('credit', '', C.START_BALANCE, 'Account reset: play funds credited'); save(); emit();
    note('ok', 'Account reset: ' + usd(C.START_BALANCE) + ' of play money.');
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

  window.PaperEngine = {
    on: function (f) { listeners.push(f); }, onNote: function (f) { notifiers.push(f); },
    attach: attach, tick: tick, quote: quote, maxMargin: maxMargin, place: place, cancel: cancel, close: close,
    setStops: setStops, setAgent: setAgent, accounts: accounts, faucet: faucet, reset: reset, account: account, upnl: upnl, liqPrice: liqPrice,
    state: function () { return st; }, MIN_MARGIN: MIN_MARGIN, OPEN: OPEN, CLOSE: CLOSE
  };
})();
