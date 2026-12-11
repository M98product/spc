/* Owlysium — terminal sections: Desk, Markets, Portfolio, Leaderboard, Rules, Ledger, Agent, Docs. */
(function () {
  var C = window.ICARUS_CONFIG, T = window.OwlTerminal, F = T.fmt;
  var $ = function (id) { return document.getElementById(id); };
  var NAMES = ['desk', 'markets', 'portfolio', 'leaderboard', 'rules', 'ledger', 'agent', 'docs'];
  var cur = 'desk';
  var pct = function (x, d) { return F.sgn(x, function (v) { return F.nf(v, d === undefined ? 2 : d); }) + '%'; };
  var cls = function (x) { return x > 0 ? 'up' : x < 0 ? 'down' : ''; };
  var head = function (t, p) { return '<header><h1>' + t + '</h1><p>' + p + '</p></header>'; };
  var needWallet = function (what) {
    return '<div class="in"><div class="empty" style="background:var(--cloud);border:1px solid var(--rule)"><b>No wallet connected</b>Connect a wallet, or open a demo account, to see ' + what +
      '.<br><br><button class="pill" data-connect>Connect wallet</button></div></div>';
  };

  /* ——— Markets ——— */
  function markets() {
    var rows = C.MARKETS.map(function (m) {
      var d = Feed.get(m.coin) || {}, chg = d.prev && d.mark ? (d.mark / d.prev - 1) * 100 : null;
      return '<tr class="go2" data-coin="' + m.coin + '"><td>' + m.coin + '<span class="dim">' + F.esc(m.name) + '</span></td><td>' + (d.mark ? F.fpx(d.mark) : '—') +
        '</td><td class="' + (chg === null ? '' : cls(chg)) + '">' + (chg === null ? '—' : pct(chg)) + '</td><td class="' + (isFinite(d.funding) ? cls(d.funding) : '') + '">' +
        (isFinite(d.funding) ? pct(d.funding * 100, 4) : '—') + '</td><td>' + F.big(d.oi * d.mark) + '</td><td>' + F.big(d.vol) + '</td><td>' + Feed.maxLev(m.coin) +
        'x</td><td><button class="act" data-coin="' + m.coin + '">Trade</button></td></tr>';
    }).join('');
    return head('Markets, <em>all ten.</em>', 'Live perpetual prices, funding and depth of interest. Pick a row to open it on the desk.') +
      '<div class="in"><div class="scroll"><table><thead><tr><th>Market</th><th>Price</th><th>24h change</th><th>Funding / h</th><th>Open interest</th><th>24h volume</th><th>Max leverage</th><th></th></tr></thead><tbody>' +
      rows + '</tbody></table></div><p class="note">Prices, funding and open interest are read live from the public Hyperliquid API.</p></div>';
  }

  /* ——— Portfolio ——— */
  function portfolio() {
    var st = Engine.state(), a = Engine.account();
    var h = head('Portfolio, <em>at a glance.</em>', 'What you hold, what it is worth now, and how your closed trades went.');
    if (!st) return h + needWallet('your portfolio');
    var real = 0, wins = 0, best = null, worst = null;
    st.history.forEach(function (x) { real += x.pnl; if (x.pnl > 0) wins++; if (!best || x.pnl > best.pnl) best = x; if (!worst || x.pnl < worst.pnl) worst = x; });
    var n = st.history.length;
    var card = function (l, v, c) { return '<div><span>' + l + '</span><b class="' + (c || '') + '">' + v + '</b></div>'; };
    var out = h + '<div class="in"><div class="cards">' +
      card('Equity', F.usd(a.equity) + '<small>' + (Engine.live() ? 'USDC' : 'play USDC') + '</small>') + card('Available balance', F.usd(a.balance)) + card('Margin in use', F.usd(a.used + a.reserved)) +
      card('Unrealized P&amp;L', F.sgn(a.pnl), cls(a.pnl)) + card('Realized P&amp;L', F.sgn(real), cls(real)) + card('Fees paid', F.usd(a.fees)) +
      card('Closed trades', n) + card('Win rate', n ? F.nf(wins / n * 100, 0) + '%' : '—') + '</div>';
    // exposure per market
    var ex = {}, mx = 0;
    st.positions.forEach(function (p) { var m = Feed.mark(p.coin) || p.entry, v = p.size * m; ex[p.coin] = ex[p.coin] || { l: 0, s: 0 }; ex[p.coin][p.side === 'long' ? 'l' : 's'] += v; });
    for (var k in ex) mx = Math.max(mx, ex[k].l, ex[k].s);
    out += '<h2>Exposure by market</h2>';
    if (!st.positions.length) out += '<div class="empty" style="background:var(--cloud);border:1px solid var(--rule)"><b>No open positions</b>Open one from the desk and it will show here.</div>';
    else {
      out += '<div class="expo">';
      for (k in ex) ['l', 's'].forEach(function (s) {
        if (ex[k][s]) out += '<div><b>' + k + '</b><i class="' + (s === 's' ? 's' : '') + '" style="width:' + (ex[k][s] / mx * 100).toFixed(1) + '%"></i><span>' + (s === 'l' ? 'Long ' : 'Short ') + F.usd(ex[k][s]) + '</span></div>';
      });
      out += '</div><h2>Open positions</h2><div class="scroll"><table><thead><tr><th>Market</th><th>Size</th><th>Stake</th><th>Entry</th><th>Mark price</th><th>Liquidation</th><th>P&amp;L</th></tr></thead><tbody>' +
        st.positions.map(function (p) {
          var m = Feed.mark(p.coin), u = m ? Engine.upnl(p, m) : 0;
          return '<tr class="go2" data-coin="' + p.coin + '"><td>' + p.coin + '<span class="tag ' + p.side + '">' + (p.side === 'long' ? 'Long' : 'Short') + ' ' + p.lev + 'x</span></td><td>' + F.qty(p.size) + '</td><td>' + F.usd(p.margin) +
            '</td><td>' + F.fpx(p.entry) + '</td><td>' + F.fpx(m) + '</td><td>' + F.fpx(p.liq) + '</td><td class="' + cls(u) + '">' + F.sgn(u) + ' (' + pct(u / p.margin * 100, 1) + ')</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (best) out += '<h2>Best and worst closed trade</h2><div class="cards" style="grid-template-columns:1fr 1fr">' +
      card('Best: ' + best.coin + ' ' + best.side + ' ' + best.lev + 'x', F.sgn(best.pnl), cls(best.pnl)) + card('Worst: ' + worst.coin + ' ' + worst.side + ' ' + worst.lev + 'x', F.sgn(worst.pnl), cls(worst.pnl)) + '</div>';
    return out + '</div>';
  }

  /* ——— Leaderboard ——— */
  function leaderboard() {
    var l = Engine.accounts();
    var h = head('Leaderboard, <em>demo accounts.</em>', 'Demo accounts that have traded in this browser, ranked by equity.');
    if (!l.length) return h + '<div class="in"><div class="empty" style="background:var(--cloud);border:1px solid var(--rule)"><b>No demo accounts yet</b>Open a demo account from the Connect wallet button and it will be ranked here.</div></div>';
    return h + '<div class="in"><div class="scroll"><table><thead><tr><th>Rank</th><th>Account</th><th>Equity</th><th>Return</th><th>Realized P&amp;L</th><th>Closed trades</th><th>Win rate</th><th>Open</th></tr></thead><tbody>' +
      l.map(function (a, i) {
        var ret = (a.equity / C.START_BALANCE - 1) * 100, rank = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][i] || String(i + 1);
        return '<tr class="' + (a.me ? 'me' : '') + '"><td>' + rank + '</td><td style="text-align:left;font-family:var(--mono)">' + a.address.slice(0, 6) + '…' + a.address.slice(-4) + (a.me ? '<span class="dim">you</span>' : '') +
          '</td><td>' + F.usd(a.equity) + '</td><td class="' + cls(ret) + '">' + pct(ret) + '</td><td class="' + cls(a.realized) + '">' + F.sgn(a.realized) + '</td><td>' + a.trades + '</td><td>' +
          (a.trades ? F.nf(a.wins / a.trades * 100, 0) + '%' : '—') + '</td><td>' + a.open + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="note">Demo accounts are stored in this browser, so this board ranks the ones used on this device. Live accounts are not ranked: a board shared between all traders needs a server, which Owlysium does not run. Return is measured against the ' + F.usd(C.START_BALANCE) + ' starting credit; faucet top-ups count as equity.</p></div>';
  }

  /* ——— Rules ——— */
  function rules() {
    var owl = F.nf(C.OWL_FEE_BPS / 100, 0, 2), ex = F.nf(C.EXCH_FEE_BPS / 100, 0, 3);
    var art = function (n, t, body) { return '<article><h3><i>' + n + '</i>' + t + '</h3>' + body + '</article>'; };
    return head('Rules, <em>cut in stone.</em>', 'How a position is priced, charged and closed. Live orders are executed on Hyperliquid; demo accounts follow the same rules in this browser.') +
      '<div class="in"><div class="prose">' +
      art('I', 'Fees', '<p>Owlysium takes <code>' + owl + '%</code> of the position size when you open, and nothing when you close. The position size is your stake multiplied by your leverage.</p><p>Hyperliquid charges its own fee on every fill, <code>' + ex + '%</code> at its base tier. The order ticket shows both before you confirm.</p>') +
      art('II', 'Margin', '<p>Margin is isolated. Each position carries its own stake, and a loss on one can never draw on another or on your free balance.</p><p>The smallest order is worth <code>10 USDC</code>. Leverage runs from 1x to the maximum of each market, listed below.</p>') +
      art('III', 'Liquidation', '<p>A long is liquidated when the price falls to <code>entry × (1 − 1/leverage + m)</code>, a short when it rises to <code>entry × (1 + 1/leverage − m)</code>, where <code>m = 1 / (2 × max leverage)</code>.</p><p>On liquidation the stake of that position is lost in full. A stop-loss placed before that price closes the position first.</p>') +
      art('IV', 'Orders', '<p>Market orders are sent as immediate-or-cancel orders up to 1% through the book, so they fill at once or not at all. Limit orders rest until the market reaches your price.</p><p>Take-profit and stop-loss close the whole position at the market price when it is crossed.</p>') +
      art('V', 'Funding', '<p>Funding follows the hourly rate of the market. Longs pay shorts when the rate is positive, and the reverse when it is negative.</p><p>On a live account Hyperliquid settles it every hour; on a demo account it accrues while this tab is open.</p>') +
      art('VI', 'While you are away', '<p>Live positions, orders, stops and liquidations are handled by Hyperliquid whether this page is open or not.</p><p>Demo positions live in this browser: on your return, the engine replays the real candles since your last visit and applies what would have happened.</p>') +
      '</div><h2>Maximum leverage by market</h2><div class="scroll"><table><thead><tr><th>Market</th><th>Max leverage</th><th>Liquidation distance at max</th><th>Fees to open at max, share of stake</th></tr></thead><tbody>' +
      C.MARKETS.map(function (m) { var l = Feed.maxLev(m.coin); return '<tr><td>' + m.coin + '<span class="dim">' + F.esc(m.name) + '</span></td><td>' + l + 'x</td><td>' + F.nf(1 / (2 * l) * 100, 2) + '%</td><td>' + F.nf(l * (C.OWL_FEE_BPS + C.EXCH_FEE_BPS) / 100, 0, 2) + '%</td></tr>'; }).join('') +
      '</tbody></table></div><p class="note">Live orders follow Hyperliquid’s own margin and liquidation engine, which is the final word; the formulas above are how this terminal estimates them and how demo accounts behave.</p></div>';
  }

  /* ——— Ledger ——— */
  var KIND = { credit: 'Credit', open: 'Open', order: 'Order', cancel: 'Cancel', fill: 'Fill', close: 'Close', tp: 'Take-profit', sl: 'Stop-loss', liq: 'Liquidation', agent: 'Agent' };
  function ledger() {
    var st = Engine.state(), h = head('Ledger, <em>line by line.</em>', 'Every movement of your balance, newest first, with the balance after each one.');
    if (!st) return h + needWallet('your ledger');
    if (!st.ledger.length) return h + '<div class="in"><div class="empty" style="background:var(--cloud);border:1px solid var(--rule)"><b>Nothing written yet</b>Movements recorded from now on will appear here.</div></div>';
    return h + '<div class="in"><div class="scroll"><table><thead><tr><th>Date</th><th>Type</th><th>Market</th><th style="text-align:left">Detail</th><th>Amount</th><th>Balance after</th></tr></thead><tbody>' +
      st.ledger.map(function (e) {
        return '<tr><td style="font-family:var(--mono);font-weight:400">' + F.when(e.ts) + '</td><td style="font-family:var(--sans)">' + (KIND[e.type] || e.type) + '</td><td style="font-family:var(--sans)">' + (e.coin || '—') +
          '</td><td style="text-align:left;font-family:var(--sans);white-space:normal;min-width:260px">' + F.esc(e.note) + '</td><td class="' + cls(e.amt) + '">' + (e.amt ? F.sgn(e.amt) : '—') + '</td><td>' + (e.bal === undefined ? '—' : F.usd(e.bal)) + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="note">' + (Engine.live() ? 'Read from your fills on Hyperliquid: each line shows realized profit or loss minus the fee of that fill.' : 'Amounts are in play USDC. Opening a position debits stake and fee; closing credits what the position returns.') + '</p></div>';
  }

  /* ——— Agent ——— */
  function agentLog() {
    var st = Engine.state(); if (!st) return '';
    return st.agent.log.length ? st.agent.log.map(function (e) { return '<li><time>' + F.when(e.ts) + '</time><span>' + F.esc(e.text) + '</span></li>'; }).join('') :
      '<li><time>—</time><span>Nothing yet. Argus writes here each time he acts.</span></li>';
  }
  function agent() {
    var st = Engine.state(), h = head('Argus, <em>the watchman.</em>', 'A hundred eyes on your positions. Switch him on and he applies three plain rules for you, while this tab stays open.');
    if (!st) return h + needWallet('the agent');
    if (Engine.live()) return h + '<div class="in"><div class="empty" style="background:var(--cloud);border:1px solid var(--rule)"><b>Argus watches demo accounts only</b>On a live account, protect a position with a take-profit and a stop-loss: they rest on Hyperliquid and work even when this page is closed.</div></div>';
    var a = st.agent;
    var sw = function (k, on) { return '<button class="sw" role="switch" aria-checked="' + !!on + '" data-sw="' + k + '" aria-label="' + k + '"></button>'; };
    var rule = function (k, on, t, p, val, unit, f) {
      return '<div class="rule">' + sw(k, on) + '<h3>' + t + '</h3><p>' + p + '</p><div class="inp"><input data-in="' + k + '" data-f="' + f + '" inputmode="decimal" value="' + val + '"><span>' + unit + '</span></div></div>';
    };
    return h + '<div class="in agentbox"><div>' +
      '<div class="master"><div><h3>' + (a.on ? 'Argus is on watch' : 'Argus is asleep') + '</h3><p>' + (a.on ? 'The rules switched on below are applied on every price update.' : 'Switch him on to apply the rules below.') + '</p></div>' + sw('on', a.on) + '</div>' +
      rule('sl', a.sl.on, 'Guard every position with a stop-loss', 'When a position has no stop-loss, set one this far along the way from entry to liquidation.', a.sl.pct, '% of the way', 'pct') +
      rule('tp', a.tp.on, 'Take profit at a target return', 'Close a position at the market price once its return on stake reaches this level.', a.tp.roe, '% return', 'roe') +
      rule('guard', a.guard.on, 'Close everything under an equity floor', 'If account equity falls below this amount, close every position. The rule switches itself off after firing.', a.guard.equity, 'USDC', 'equity') +
      '<p class="note">Argus runs in this browser tab. He does not act while the tab is closed; on your return, stops he already set are still replayed against the real candles.</p></div>' +
      '<div><h2 style="margin-top:0">Activity</h2><ul class="alog" id="alog">' + agentLog() + '</ul></div></div>';
  }

  /* ——— Docs ——— */
  function docs() {
    var art = function (t, body) { return '<article><h3>' + t + '</h3>' + body + '</article>'; };
    return head('Docs, <em>the short version.</em>', 'Everything you need to place a first trade, in the order you will need it.') +
      '<div class="in"><p style="margin-bottom:22px"><button class="pill sun" data-tour style="border-radius:4px">Take the guided tour</button></p><div class="prose">' +
      art('Connect', '<p>Press <b>Connect wallet</b> and pick MetaMask, Rabby or any EVM wallet your browser detects. You sign one free message to prove the address is yours.</p><p>A wallet trades live. To practise with play money, choose the demo account instead.</p>') +
      art('Fund', '<p>Live trading uses the USDC in your Hyperliquid account. Deposit and withdraw on <a href="' + C.HL_APP + '" target="_blank" rel="noopener">Hyperliquid</a>; Owlysium never holds your funds.</p><p>A demo account starts with ' + F.usd(C.START_BALANCE) + ' play USDC.</p>') +
      art('Open a position', '<ul><li>Pick a market at the top left of the desk.</li><li>Choose <b>Long</b> if you expect the price to rise, <b>Short</b> if you expect it to fall.</li><li>Enter a stake and a leverage. The ticket shows size, liquidation price and fee.</li><li>Press the button. Your first live order asks your wallet to approve a trading key, which can trade but never withdraw.</li></ul>') +
      art('Limit orders', '<p>Switch the ticket to <b>Limit</b> and type a price, or click a price in the order book. Stake and fee are reserved until the order fills or you cancel it.</p>') +
      art('Protect and close', '<p>Tick <b>Take-profit and stop-loss</b> before opening, or press <b>TP / SL</b> on an open position. <b>Close</b> lets you exit 25, 50, 75 or 100% at the market price.</p>') +
      art('The other sections', '<ul><li><b>Markets</b>: all ten markets side by side.</li><li><b>Portfolio</b>: equity, exposure and closed-trade results.</li><li><b>Leaderboard</b>: demo accounts on this device, by equity.</li><li><b>Rules</b>: fees, margin and the liquidation formula.</li><li><b>Ledger</b>: every movement of your balance.</li><li><b>Agent</b>: Argus, three automatic rules for demo accounts.</li></ul>') +
      art('Is this real money?', '<p>With a wallet, yes: orders are executed on Hyperliquid with your own USDC, and losses are real.</p><p>With a demo account, no: balances are play money and nothing is sent to the exchange.</p>') +
      art('Where is my data?', '<p>Live positions and history are on Hyperliquid and follow your wallet to any device. Demo accounts and the trading key are stored in this browser.</p>') +
      '</div></div>';
  }

  var RENDER = { markets: markets, portfolio: portfolio, leaderboard: leaderboard, rules: rules, ledger: ledger, agent: agent, docs: docs };
  var LIVE = { markets: 1, portfolio: 1, leaderboard: 1 };   // views redrawn on price updates

  function draw() {
    if (cur === 'desk') return;
    var el = $('v-' + cur), y = el.querySelector('.scroll'), sx = y ? y.scrollLeft : 0;
    el.innerHTML = RENDER[cur]();
    y = el.querySelector('.scroll'); if (y && sx) y.scrollLeft = sx;
  }
  function show(v, quiet) {
    if (NAMES.indexOf(v) < 0) v = 'desk';
    cur = v;
    NAMES.forEach(function (n) { $('v-' + n).hidden = n !== v; });
    document.querySelectorAll('#views a').forEach(function (a) { a.classList.toggle('on', a.dataset.v === v); if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (v === 'desk') T.resize(); else draw();
    if (v === 'rules') { try { localStorage.setItem('icarus:readRules', '1'); } catch (e) {} window.dispatchEvent(new Event('owl:progress')); }
    if (!quiet) window.scrollTo(0, 0);
  }
  function route() {
    var h = (location.hash || '').slice(1);
    if (NAMES.indexOf(h.toLowerCase()) >= 0 && h === h.toLowerCase()) return show(h);
    var c = h.toUpperCase();
    if (T.coins.indexOf(c) >= 0) { show('desk'); if (c !== T.coin()) T.setCoin(c); return; }
    show('desk', true);
  }
  function go(v) { if (location.hash.slice(1) === v) show(v); else location.hash = v; }
  T.show = go; T.view = function () { return cur; };

  window.addEventListener('hashchange', route);
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('[data-connect]')) return T.openWallet();
    if (t.closest('[data-tour]')) return window.OwlTour && OwlTour.start();
    var row = t.closest('.page [data-coin]');
    if (row) { T.setCoin(row.dataset.coin); location.hash = row.dataset.coin; return; }
    var sw = t.closest('[data-sw]');
    if (sw) {
      var k = sw.dataset.sw, on = sw.getAttribute('aria-checked') !== 'true', p = {};
      if (k === 'on') p.on = on; else p[k] = { on: on };
      Engine.setAgent(p); draw();
    }
  });
  document.addEventListener('change', function (e) {
    var i = e.target.closest('[data-in]'); if (!i) return;
    var v = F.num(i.value), p = {}; if (!(v > 0)) { draw(); return; }
    p[i.dataset.in] = {}; p[i.dataset.in][i.dataset.f] = v;
    Engine.setAgent(p);
  });

  var last = 0, pending = false;
  function live() {
    if (cur === 'agent') { var l = $('alog'); if (l) l.innerHTML = agentLog(); return; }
    if (!LIVE[cur] || pending) return;
    pending = true;
    setTimeout(function () { pending = false; last = Date.now(); if (LIVE[cur]) draw(); }, Math.max(0, 700 - (Date.now() - last)));
  }
  Feed.on(live);
  Engine.on(function () { if (cur !== 'desk' && cur !== 'agent' && cur !== 'docs' && cur !== 'rules') draw(); else if (cur === 'agent' && !document.activeElement.closest('[data-in]')) draw(); });
  route();
})();
