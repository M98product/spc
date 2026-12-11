/* Owlysium — terminal interface. */
(function () {
  var C = window.ICARUS_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  /* ——— formats ——— */
  function dec(x) { x = Math.abs(x); return x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 4 : 6; }
  function nf(x, a, b) { return x.toLocaleString('en-US', { minimumFractionDigits: a, maximumFractionDigits: b === undefined ? a : b }); }
  function fpx(x) { return x > 0 ? nf(x, dec(x)) : '—'; }
  function usd(x) { return nf(x, 2); }
  function sgn(x, s) { var t = (s || usd)(Math.abs(x)); return (!/[1-9]/.test(t) ? '' : x > 0 ? '+' : '−') + t; }
  function big(x) { return isFinite(x) && x > 0 ? x.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 }) + ' $' : '—'; }
  function qty(x) { return nf(x, 0, x >= 1000 ? 0 : x >= 10 ? 2 : x >= 1 ? 3 : 5); }
  function num(v) { var n = parseFloat(String(v).replace(/[\s\u202f\u00a0,]/g, '')); return isFinite(n) ? n : 0; }
  function when(t) { return new Date(t).toLocaleString('en-US', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function plain(x) { return String(+x.toFixed(dec(x))); }   // value to put in an input

  /* ——— screen state ——— */
  var coins = C.MARKETS.map(function (m) { return m.coin; });
  var coin = (location.hash || '').slice(1).toUpperCase();
  if (coins.indexOf(coin) < 0) coin = ls('icarus:coin');
  if (coins.indexOf(coin) < 0) coin = coins[0];
  var side = 'long', type = 'market', tab = 'pos', rowsSig = '';
  function market() { return C.MARKETS.filter(function (m) { return m.coin === coin; })[0]; }

  /* ——— notifications ——— */
  function toast(kind, text) {
    var t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text;
    $('toasts').appendChild(t);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    setTimeout(function () { t.remove(); }, 6000);
  }
  Engine.onNote(toast);

  /* ——— TradingView chart ——— */
  function loadChart() {
    var host = $('tv'); host.innerHTML = '';
    $('tvFallback').textContent = 'Loading the TradingView chart…';
    var box = document.createElement('div'); box.className = 'tradingview-widget-container';
    var w = document.createElement('div'); w.className = 'tradingview-widget-container__widget'; box.appendChild(w);
    var s = document.createElement('script');
    s.type = 'text/javascript'; s.async = true;
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    var tz = 'Etc/UTC'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) {}
    s.innerHTML = JSON.stringify({
      autosize: true, symbol: market().tv, interval: '60', timezone: tz, theme: 'dark', style: '1', locale: C.TV_LOCALE,
      backgroundColor: '#0F0F14', gridColor: 'rgba(241, 234, 219, 0.06)', allow_symbol_change: false, withdateranges: true,
      hide_side_toolbar: false, save_image: false, calendar: false, support_host: 'https://www.tradingview.com'
    });
    s.onerror = function () {
      host.innerHTML = '';
      $('tvFallback').textContent = 'The TradingView chart could not load. Check your connection or turn off the ad blocker for this page.';
    };
    box.appendChild(s); host.appendChild(box);
  }

  /* ——— market picker ——— */
  function setCoin(c) {
    coin = c; ls('icarus:coin', c);
    try { if (!document.getElementById('v-desk').hidden) history.replaceState(null, '', '#' + c); } catch (e) {}
    $('pickName').textContent = c;
    document.title = 'Owlysium — ' + c + ' perp';
    $('limitPx').value = ''; $('tp').value = ''; $('sl').value = ''; lastPx = 0; pxDir = '';
    Feed.setBook(c); loadChart(); syncLev(); closeMenu(); renderLive(); renderTicket();
  }
  function renderMenu() {
    $('menu').innerHTML = C.MARKETS.map(function (m) {
      var d = Feed.get(m.coin), chg = d && d.prev && d.mark ? (d.mark / d.prev - 1) * 100 : null;
      return '<button role="option" data-coin="' + m.coin + '" class="' + (m.coin === coin ? 'on' : '') + '"><span><b>' + m.coin + '</b><small>' + esc(m.name) + '</small></span>' +
        '<span class="num">' + (d && d.mark ? fpx(d.mark) : '—') + '</span>' +
        '<span class="num ' + (chg === null ? 'dim' : chg >= 0 ? 'up' : 'down') + '">' + (chg === null ? '—' : sgn(chg, function (x) { return nf(x, 2); }) + '%') + '</span></button>';
    }).join('');
  }
  function closeMenu() { $('menu').hidden = true; $('pick').setAttribute('aria-expanded', 'false'); }
  $('pick').onclick = function (e) {
    e.stopPropagation();
    var open = $('menu').hidden; $('menu').hidden = !open; $('pick').setAttribute('aria-expanded', String(open));
    if (open) renderMenu();
  };
  $('menu').onclick = function (e) { var b = e.target.closest('button[data-coin]'); if (b) setCoin(b.dataset.coin); };
  document.addEventListener('click', function (e) { if (!$('menu').hidden && !e.target.closest('#menu')) closeMenu(); });

  /* ——— market strip + order book ——— */
  var lastPx = 0, pxDir = '';
  function renderStats() {
    var d = Feed.get(coin) || {}, ok = Feed.fresh(coin);
    var el = $('px');
    el.textContent = d.mark ? fpx(d.mark) : '—';
    if (d.mark && lastPx && d.mark !== lastPx) pxDir = d.mark > lastPx ? 'up' : 'down';
    el.className = 'px ' + (ok ? pxDir : 'dim');
    if (d.mark) lastPx = d.mark;
    if (d.mark && ok) document.title = fpx(d.mark) + ' ' + coin + ' — Owlysium';
    var chg = d.prev && d.mark ? (d.mark / d.prev - 1) * 100 : null;
    $('sChg').textContent = chg === null ? '—' : sgn(chg, function (x) { return nf(x, 2); }) + '%';
    $('sChg').className = chg === null ? '' : chg >= 0 ? 'up' : 'down';
    $('sOracle').textContent = d.oracle ? fpx(d.oracle) : '—';
    $('sFund').textContent = isFinite(d.funding) ? sgn(d.funding * 100, function (x) { return nf(x, 4); }) + '%' : '—';
    $('sFund').className = isFinite(d.funding) ? (d.funding >= 0 ? 'up' : 'down') : '';
    $('sOi').textContent = big(d.oi * d.mark);
    $('sVol').textContent = big(d.vol);
    $('sLev').textContent = Feed.maxLev(coin) + 'x';
  }
  /* Order book: rows are created once, then updated in place at the screen's refresh rate. */
  var ROW_H = 21, rowsA = [], rowsB = [], bookDirty = false, bookTab = 'book', midWas = 0;
  function makeRows(ol, rows, n) {
    while (rows.length < n) {
      var li = document.createElement('li');
      li.innerHTML = '<span></span><span></span><span></span>';
      ol.appendChild(li); rows.push(li);
    }
    while (rows.length > n) rows.pop().remove();
  }
  function sizeBook() {
    var n = Math.max(4, Math.min(20, Math.floor($('asks').clientHeight / ROW_H)));
    makeRows($('asks'), rowsA, n); makeRows($('bids'), rowsB, n);
    drawBook();
  }
  function fillRows(rows, levels, mx) {
    var cum = 0;
    for (var i = 0; i < rows.length; i++) {
      var li = rows[i], x = levels[i], s = li.children;
      if (!x) { if (li.dataset.px) { li.dataset.px = ''; s[0].textContent = s[1].textContent = s[2].textContent = ''; li.style.setProperty('--d', 0); } continue; }
      cum += x.sz;
      var p = fpx(x.px), q = qty(x.sz), c = qty(cum);
      if (s[0].textContent !== p) s[0].textContent = p;
      if (s[1].textContent !== q) s[1].textContent = q;
      if (s[2].textContent !== c) s[2].textContent = c;
      li.dataset.px = x.px;
      li.style.setProperty('--d', mx ? (cum / mx * 100).toFixed(1) : 0);
    }
  }
  function drawBook() {
    bookDirty = false;
    var b = Feed.book(), n = rowsA.length;
    $('bkBook').classList.toggle('wait', !b);
    if (!b) {
      fillRows(rowsA, [], 0); fillRows(rowsB, [], 0);
      $('bookMid').textContent = '—'; $('bookSpread').textContent = 'Waiting for the feed…'; $('bookAge').textContent = '';
      $('imbL').textContent = 'Buyers —'; $('imbR').textContent = 'Sellers —'; $('imbBar').style.width = '50%';
      return;
    }
    var a = b.asks.slice(0, n), d = b.bids.slice(0, n);
    var sum = function (l) { return l.reduce(function (t, x) { return t + x.sz; }, 0); };
    var sa = sum(a), sb = sum(d), mx = Math.max(sa, sb) || 1;
    fillRows(rowsA, a, mx); fillRows(rowsB, d, mx);
    var mid = (a[0].px + d[0].px) / 2, sp = a[0].px - d[0].px, el = $('bookMid');
    el.textContent = fpx(mid);
    if (midWas && mid !== midWas) el.className = mid > midWas ? 'up' : 'down';
    midWas = mid;
    $('bookSpread').textContent = 'Spread ' + nf(sp, dec(mid)) + ' (' + nf(sp / mid * 100, 3) + '%)';
    var share = sb / (sa + sb || 1) * 100;
    $('imbBar').style.width = share.toFixed(1) + '%';
    $('imbL').textContent = 'Buyers ' + nf(share, 0) + '%'; $('imbR').textContent = 'Sellers ' + nf(100 - share, 0) + '%';
  }
  function drawTrades() {
    var t = Feed.trades(), n = Math.max(6, Math.floor($('trades').clientHeight / ROW_H));
    $('trades').innerHTML = t.length ? t.slice(0, n).map(function (x) {
      return '<li class="' + (x.buy ? 'b' : 's') + '"><span>' + fpx(x.px) + '</span><span>' + qty(x.sz) + '</span><span>' + new Date(x.t).toLocaleTimeString('en-US') + '</span></li>';
    }).join('') : '<li class="none">Waiting for trades…</li>';
  }
  function renderBook() { if (!bookDirty) { bookDirty = true; requestAnimationFrame(drawBook); } }
  var tradesDirty = false;
  function renderTrades() { if (bookTab === 'trades' && !tradesDirty) { tradesDirty = true; requestAnimationFrame(function () { tradesDirty = false; drawTrades(); }); } }
  document.querySelector('.book .bt').onclick = function (e) {
    var b = e.target.closest('button[data-bt]'); if (!b) return;
    bookTab = b.dataset.bt;
    document.querySelectorAll('.book .bt button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
    $('bkBook').hidden = bookTab !== 'book'; $('bkTrades').hidden = bookTab !== 'trades';
    if (bookTab === 'book') sizeBook(); else drawTrades();
  };
  document.querySelector('.book').addEventListener('mousedown', function (e) {
    var li = e.target.closest('#bkBook li'); if (!li || !li.dataset.px) return;
    setType('limit'); $('limitPx').value = li.dataset.px; renderTicket();
  });
  if (window.ResizeObserver) new ResizeObserver(function () { if (bookTab === 'book') sizeBook(); }).observe(document.querySelector('.book'));
  else window.addEventListener('resize', sizeBook);
  Feed.onBook(function () { midWas = Feed.book() ? midWas : 0; renderBook(); });
  Feed.onTrades(renderTrades);
  setInterval(function () {   // book freshness indicator
    var b = Feed.book(); if (!b) return;
    var age = Date.now() - b.ts;
    $('bookAge').textContent = age < 3000 ? 'live' : Math.round(age / 1000) + 's ago';
    $('bookAge').className = age < 3000 ? 'live' : 'late';
  }, 1000);

  /* ——— order ticket ——— */
  function syncLev() {
    var mx = Feed.maxLev(coin), v = Math.min(mx, Math.max(1, Math.round(num($('levN').value)) || 1));
    $('levR').max = mx; $('levR').value = v; $('levN').value = v;
    $('levMax').textContent = 'up to ' + mx + 'x';
  }
  function setSide(s) {
    side = s;
    document.querySelectorAll('.sides button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.side === s)); });
    renderTicket();
  }
  function setType(t) {
    type = t;
    document.querySelectorAll('.types button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.type === t)); });
    $('limitFld').hidden = t !== 'limit';
    if (t === 'limit' && !num($('limitPx').value) && Feed.mark(coin)) $('limitPx').value = plain(Feed.mark(coin));
    renderTicket();
  }
  var sending = false;
  function order() {
    var on = $('stopsOn').checked;
    return {
      coin: coin, side: side, type: type, margin: num($('margin').value), lev: num($('levN').value) || 1,
      limitPx: num($('limitPx').value), tp: on ? num($('tp').value) : 0, sl: on ? num($('sl').value) : 0
    };
  }
  function renderTicket() {
    var o = order(), q = Engine.quote(o), st = Engine.state(), w = Wallet.state();
    $('avail').textContent = st ? usd(st.balance) : '—';
    $('qPx').textContent = q.px ? fpx(q.px) : '—';
    $('qSize').textContent = q.size ? qty(q.size) + ' ' + coin + ' (' + usd(q.notional) + ' $)' : '—';
    $('qLiq').textContent = q.px && q.margin ? fpx(q.liq) : '—';
    $('qFee').textContent = q.margin ? usd(q.fee) + ' USDC' : '—';
    $('qClose').textContent = Engine.CLOSE ? nf(Engine.CLOSE * 100, 0, 3) + '% exchange fee' : 'None';
    $('qCost').textContent = q.margin ? usd(q.cost) + ' USDC' : '—';
    $('feePct').textContent = nf(Engine.OPEN * 100, 0, 3);
    var b = $('submit');
    if (!w.address) { b.className = 'go ink'; b.textContent = 'Connect wallet'; b.disabled = false; }
    else {
      b.className = 'go ' + side;
      b.textContent = (type === 'limit' ? 'Place limit ' : 'Open ') + side + ' ' + coin;
      b.disabled = !Feed.fresh(coin) || sending;
      if (sending) b.textContent = 'Sending to Hyperliquid…';
    }
  }
  document.querySelector('.sides').onclick = function (e) { var b = e.target.closest('button'); if (b) setSide(b.dataset.side); };
  document.querySelector('.types').onclick = function (e) { var b = e.target.closest('button'); if (b) setType(b.dataset.type); };
  $('limitNow').onclick = function () { if (Feed.mark(coin)) { $('limitPx').value = plain(Feed.mark(coin)); renderTicket(); } };
  $('quick').onclick = function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (!Engine.state()) return openWallet();
    var m = Engine.maxMargin(num($('levN').value) || 1) * +b.dataset.f;
    $('margin').value = String(Math.floor(m * 100) / 100); renderTicket();
  };
  $('levR').oninput = function () { $('levN').value = $('levR').value; renderTicket(); };
  $('levN').oninput = function () { var v = Math.round(num($('levN').value)); if (v >= 1) $('levR').value = Math.min(v, +$('levR').max); renderTicket(); };
  $('levN').onchange = function () { syncLev(); renderTicket(); };
  $('stopsOn').onchange = function () { $('stopsFld').hidden = !$('stopsOn').checked; renderTicket(); };
  ['margin', 'limitPx', 'tp', 'sl'].forEach(function (id) { $(id).oninput = function () { $('err').textContent = ''; renderTicket(); }; });
  $('submit').onclick = function () {
    if (!Wallet.state().address) return openWallet();
    if (sending) return;
    var r = Engine.place(order());
    if (r && r.then) { sending = true; $('err').textContent = ''; renderTicket(); }
    Promise.resolve(r).then(function (r) {
      sending = false;
      $('err').textContent = (r && r.error) || '';
      if (r && r.ok) setTab(r.resting ? 'ord' : 'pos');
      renderTicket();
    });
  };

  /* ——— positions, orders, history ——— */
  var REASON = { close: 'Closed', tp: 'Take-profit', sl: 'Stop-loss', liq: 'Liquidation', agent: 'Agent' };
  function tagOf(p) { return p.coin + '<span class="tag ' + p.side + '">' + (p.side === 'long' ? 'Long' : 'Short') + (p.lev ? ' ' + p.lev + 'x' : '') + (p.cross ? ' cross' : '') + '</span>'; }
  function empty(t, s) { return '<div class="empty"><b>' + t + '</b>' + s + '</div>'; }
  function setTab(t) {
    tab = t; rowsSig = '';
    document.querySelectorAll('.tabs .th button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === t)); });
    renderTables();
  }
  document.querySelector('.tabs .th').onclick = function (e) { var b = e.target.closest('button'); if (b) setTab(b.dataset.tab); };

  function renderTables() {
    var st = Engine.state(), body = $('tabBody');
    $('nPos').textContent = st ? st.positions.length : 0;
    $('nOrd').textContent = st ? st.orders.length : 0;
    if (!st) { rowsSig = ''; body.innerHTML = empty('No wallet connected', 'Connect a wallet, or open a demo account, to take a position.'); return; }
    var sig = tab + '|' + (tab === 'pos' ? st.positions.map(function (p) { return [p.id, p.tp, p.sl, p.size].join(':'); }) :
      tab === 'ord' ? st.orders.map(function (o) { return o.id; }) : st.history.length + ':' + (st.history[0] ? st.history[0].ts : 0));
    if (sig !== rowsSig) {
      rowsSig = sig;
      if (tab === 'pos') {
        body.innerHTML = !st.positions.length ? empty('No open positions', 'Choose a side, a stake and a leverage in the order ticket.') :
          '<table><thead><tr><th>Market</th><th>Size</th><th>Stake</th><th>Entry</th><th>Mark price</th><th>Liquidation</th><th>TP / SL</th><th>Funding</th><th>P&amp;L</th><th></th></tr></thead><tbody>' +
          st.positions.map(function (p) {
            return '<tr data-id="' + p.id + '"><td>' + tagOf(p) + '</td><td>' + qty(p.size) + '</td><td>' + usd(p.margin) + '</td><td>' + fpx(p.entry) + '</td><td data-k="mark">—</td><td>' + fpx(p.liq) +
              '</td><td>' + (p.tp ? fpx(p.tp) : '—') + ' / ' + (p.sl ? fpx(p.sl) : '—') + '</td><td data-k="fund">—</td><td data-k="pnl">—</td>' +
              '<td><button class="act" data-do="stops">TP / SL</button><button class="act" data-do="close">Close</button></td></tr>';
          }).join('') + '</tbody></table>';
      } else if (tab === 'ord') {
        body.innerHTML = !st.orders.length ? empty('No open orders', 'A limit order fills when the market reaches your price, while this tab is open or when you come back.') :
          '<table><thead><tr><th>Market</th><th>Limit price</th><th>Mark price</th><th>Stake</th><th>Size</th><th>Fee reserved</th><th>Placed</th><th></th></tr></thead><tbody>' +
          st.orders.map(function (o) {
            return '<tr data-id="' + o.id + '"><td>' + tagOf(o) + '</td><td>' + fpx(o.limitPx) + '</td><td data-k="mark">—</td><td>' + usd(o.margin) + '</td><td>' + qty(o.margin * o.lev / o.limitPx) +
              '</td><td>' + usd(o.fee) + '</td><td>' + when(o.ts) + '</td><td><button class="act" data-do="cancel">Cancel</button></td></tr>';
          }).join('') + '</tbody></table>';
      } else {
        body.innerHTML = !st.history.length ? empty('Nothing yet', 'Your closed positions will appear here.') :
          '<table><thead><tr><th>Market</th><th>Size</th><th>Entry</th><th>Exit</th><th>Result</th><th>Fees</th><th>Funding</th><th>Reason</th><th>Date</th></tr></thead><tbody>' +
          st.history.map(function (h) {
            return '<tr><td>' + tagOf(h) + '</td><td>' + qty(h.size) + '</td><td>' + fpx(h.entry) + '</td><td>' + fpx(h.exit) + '</td><td class="' + (h.pnl >= 0 ? 'up' : 'down') + '">' + sgn(h.pnl) +
              '</td><td>' + usd(h.fee) + '</td><td>' + sgn(h.funding || 0) + '</td><td>' + REASON[h.reason] + '</td><td>' + when(h.ts) + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
    }
    // live cells
    if (tab === 'his') return;
    var list = tab === 'pos' ? st.positions : st.orders;
    body.querySelectorAll('tr[data-id]').forEach(function (tr) {
      var x = list.filter(function (p) { return p.id === +tr.dataset.id; })[0]; if (!x) return;
      var m = Feed.mark(x.coin);
      tr.querySelector('[data-k=mark]').textContent = fpx(m);
      if (tab !== 'pos' || !m) return;
      var pnl = Engine.upnl(x, m), c = tr.querySelector('[data-k=pnl]');
      c.textContent = sgn(pnl) + ' (' + sgn(pnl / x.margin * 100, function (v) { return nf(v, 1); }) + '%)';
      c.className = pnl >= 0 ? 'up' : 'down';
      tr.querySelector('[data-k=fund]').textContent = sgn(x.funding);
    });
  }
  $('tabBody').onclick = function (e) {
    var b = e.target.closest('button[data-do]'); if (!b) return;
    var id = +b.closest('tr').dataset.id;
    if (b.dataset.do === 'cancel') { b.disabled = true; Promise.resolve(Engine.cancel(id)).then(function (r) { if (r && r.error) { toast('bad', r.error); b.disabled = false; } }); }
    if (b.dataset.do === 'close') openClose(id);
    if (b.dataset.do === 'stops') openStops(id);
  };

  function renderAccount() {
    var a = Engine.account();
    $('aEq').textContent = a ? usd(a.equity) : '—';
    $('aBal').textContent = a ? usd(a.balance) : '—';
    $('aUsed').textContent = a ? usd(a.used) : '—';
    $('aRes').textContent = a ? usd(a.reserved) : '—';
    $('aPnl').textContent = a ? sgn(a.pnl) : '—';
    $('aPnl').className = a && a.pnl ? (a.pnl > 0 ? 'up' : 'down') : '';
    $('aFees').textContent = a ? usd(a.fees) : '—';
  }
  $('faucet').onclick = function () {
    if (!Engine.state()) return openWallet();
    var r = Engine.faucet(); if (r.error) toast('bad', r.error);
  };
  $('resetAcct').onclick = function () {
    if (!Engine.state()) return openWallet();
    sheet('<h2>Reset account</h2><p>Every position, order and history entry on this demo account will be erased, and the balance will go back to ' + usd(C.START_BALANCE) + ' USDC.</p>' +
      '<button class="go short" data-ok>Erase everything</button>', function (el, done) {
        el.querySelector('[data-ok]').onclick = function () { Engine.reset(); done(); };
      });
  };

  /* ——— dialogs ——— */
  function sheet(html, wire) {
    var host = $('modal');
    host.innerHTML = '<div class="veil"><div class="sheet" role="dialog" aria-modal="true"><button class="x" aria-label="Close">×</button>' + html + '</div></div>';
    var done = function () { host.innerHTML = ''; document.removeEventListener('keydown', key); };
    var key = function (e) { if (e.key === 'Escape') done(); };
    document.addEventListener('keydown', key);
    host.querySelector('.x').onclick = done;
    host.querySelector('.veil').onmousedown = function (e) { if (e.target === e.currentTarget) done(); };
    if (wire) wire(host.querySelector('.sheet'), done);
    var f = host.querySelector('input,button:not(.x)'); if (f) f.focus();
    return done;
  }

  var walletOpen = false;
  function openWallet() {
    var w = Wallet.state();
    if (w.address) return openAccount();
    Wallet.discover(); walletOpen = true;
    var draw = function (el, done) {
      var l = Wallet.list();
      el.querySelector('.wl').innerHTML = l.map(function (x) {
        var src = String(x.info.icon || '').trim();
        var ic = /^(data:image\/|https:\/\/)/i.test(src) ? '<img src="' + esc(src) + '" alt="" onerror="this.outerHTML=\'<i>w</i>\'">' : '<i>w</i>';
        return '<button data-w="' + esc(x.info.uuid) + '">' + ic + '<span>' + esc(x.info.name) + '<small>Detected in this browser</small></span></button>';
      }).join('') + '<button data-w="demo"><i>O</i><span>Demo account<small>Play money, no wallet needed: practise on real prices</small></span></button>';
      el.querySelector('.fine').innerHTML = l.length ? 'A wallet trades live on Hyperliquid with the USDC in your account there. Connecting asks for one free signature to prove the address is yours.' :
        'No wallet detected. Install <a href="https://metamask.io/download/" target="_blank" rel="noopener">MetaMask</a> or <a href="https://rabby.io/" target="_blank" rel="noopener">Rabby</a>, then reload the page. Open it over http(s), not as a local file.';
    };
    var done = sheet('<h2>Connect a wallet</h2><p>Your address becomes your Owlysium account.</p><div class="wl"></div><p class="err" role="alert"></p><p class="fine"></p>', function (el, done) {
      draw(el, done);
      openWallet.redraw = function () { if (walletOpen && el.isConnected && !el.querySelector('button:disabled')) draw(el, done); };
      el.querySelector('.wl').onclick = function (e) {
        var b = e.target.closest('button[data-w]'); if (!b) return;
        if (b.dataset.w === 'demo') { Wallet.demo(); walletOpen = false; return done(); }
        el.querySelectorAll('.wl button').forEach(function (x) { x.disabled = true; });
        el.querySelector('.err').textContent = 'Approve the request in your wallet…';
        Wallet.connect(b.dataset.w).then(function () { walletOpen = false; done(); }, function (err) {
          el.querySelectorAll('.wl button').forEach(function (x) { x.disabled = false; });
          el.querySelector('.err').textContent = err && err.code === 4001 ? 'Request rejected in the wallet.' : 'Could not connect: ' + ((err && err.message) || 'unknown error');
        });
      };
    });
  }
  function openAccount() {
    var w = Wallet.state();
    sheet('<h2>' + esc(w.name || 'Wallet') + '</h2><p class="num" style="word-break:break-all">' + esc(w.address) + '</p>' +
      '<dl class="kv"><div><dt>Wallet network</dt><dd>' + esc(Wallet.chainName() || '—') + '</dd></div><div><dt>Mode</dt><dd>' + (w.demo ? 'Demo, play money' : 'Live on Hyperliquid') + '</dd></div></dl>' +
      '<button class="go ink" data-copy>Copy address</button><button class="go" data-out style="border:1px solid var(--ink)">Disconnect</button>', function (el, done) {
        el.querySelector('[data-copy]').onclick = function (e) {
          var b = e.currentTarget;
          (navigator.clipboard ? navigator.clipboard.writeText(w.address) : Promise.reject()).then(function () { b.textContent = 'Address copied'; }, function () { b.textContent = 'Could not copy'; });
        };
        el.querySelector('[data-out]').onclick = function () { Wallet.disconnect(); done(); };
      });
  }
  $('walletBtn').onclick = openWallet;

  function openClose(id) {
    var st = Engine.state(), p = st && st.positions.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var frac = 1;
    sheet('<h2>Close ' + p.side + ' ' + p.coin + '</h2><p>How much of the position?</p>' +
      '<div class="seg"><button data-f=".25">25%</button><button data-f=".5">50%</button><button data-f=".75">75%</button><button data-f="1" aria-pressed="true">100%</button></div>' +
      '<dl class="kv"><div><dt>Mark price</dt><dd data-k="px"></dd></div><div><dt>Size closed</dt><dd data-k="sz"></dd></div><div><dt>Closing fee</dt><dd data-k="fee"></dd></div><div><dt>Estimated result</dt><dd data-k="pnl"></dd></div><div><dt>Returned to balance</dt><dd data-k="back"></dd></div></dl>' +
      '<button class="go ink" data-ok>Close position</button><p class="err" role="alert"></p>', function (el, done) {
        var draw = function () {
          if (!el.isConnected) return clearInterval(iv);
          var m = Feed.mark(p.coin), pnl = Engine.upnl(p, m) * frac - m * p.size * frac * Engine.CLOSE;
          var k = function (n) { return el.querySelector('[data-k=' + n + ']'); };
          k('px').textContent = fpx(m); k('sz').textContent = qty(p.size * frac) + ' ' + p.coin;
          k('fee').textContent = Engine.CLOSE ? usd(m * p.size * frac * Engine.CLOSE) + ' USDC' : 'None';
          k('pnl').textContent = sgn(Math.max(-p.margin * frac, pnl)) + ' USDC'; k('pnl').className = pnl >= 0 ? 'up' : 'down';
          k('back').textContent = usd(Math.max(0, p.margin * frac + pnl)) + ' USDC';
        };
        var iv = setInterval(draw, 500); draw();
        el.querySelector('.seg').onclick = function (e) {
          var b = e.target.closest('button'); if (!b) return; frac = +b.dataset.f;
          el.querySelectorAll('.seg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); draw();
        };
        el.querySelector('[data-ok]').onclick = function () {
          var b = this; b.disabled = true; el.querySelector('.err').textContent = '';
          Promise.resolve(Engine.close(id, frac)).then(function (r) {
            b.disabled = false;
            if (r && r.error) el.querySelector('.err').textContent = r.error; else { clearInterval(iv); done(); }
          });
        };
      });
  }
  function openStops(id) {
    var st = Engine.state(), p = st && st.positions.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    sheet('<h2>TP and SL, ' + p.side + ' ' + p.coin + '</h2><p>Entry ' + fpx(p.entry) + ', liquidation ' + fpx(p.liq) + '. Leave a field empty to remove it.</p>' +
      '<div class="fld"><div class="lab"><span>Take-profit</span></div><div class="inp"><input data-tp inputmode="decimal" autocomplete="off" value="' + (p.tp ? plain(p.tp) : '') + '"><span>USD</span></div></div>' +
      '<div class="fld"><div class="lab"><span>Stop-loss</span></div><div class="inp"><input data-sl inputmode="decimal" autocomplete="off" value="' + (p.sl ? plain(p.sl) : '') + '"><span>USD</span></div></div>' +
      '<button class="go ink" data-ok>Save</button><p class="err" role="alert"></p>', function (el, done) {
        el.querySelector('[data-ok]').onclick = function () {
          var b = this; b.disabled = true; el.querySelector('.err').textContent = '';
          Promise.resolve(Engine.setStops(id, num(el.querySelector('[data-tp]').value), num(el.querySelector('[data-sl]').value))).then(function (r) {
            b.disabled = false;
            if (r && r.error) el.querySelector('.err').textContent = r.error; else done();
          });
        };
      });
  }

  /* ——— live or demo ——— */
  function renderMode() {
    var w = Wallet.state(), live = Engine.live();
    $('modeNote').innerHTML = live ? '<b>Live.</b> Orders are sent to Hyperliquid and use the real USDC in your account there.' :
      w.demo ? '<b>Demo account.</b> Prices are the real market’s; the USDC is play money and nothing is sent to the exchange.' :
      'Connect a wallet to trade live on Hyperliquid, or open a demo account to practise with play money.';
    document.querySelector('.testnote').classList.toggle('live', live);
    $('aUnit').textContent = live ? 'USDC on Hyperliquid' : 'play USDC';
    $('faucet').hidden = live; $('resetAcct').hidden = live; $('deposit').hidden = !live;
  }
  function liveNotice(a) {
    if (document.querySelector('.veil') || document.querySelector('.tourcard')) return;
    sheet('<h2>You are trading live</h2><p>This wallet trades on Hyperliquid with real USDC. Losses are real, and a liquidated position loses its whole stake.</p>' +
      '<dl class="kv"><div><dt>Where your funds are</dt><dd>Your Hyperliquid account</dd></div><div><dt>Owlysium fee</dt><dd>' + (Engine.OWL ? nf(Engine.OWL * 100, 0, 2) + '% on opening orders' : 'None') +
      '</dd></div><div><dt>Exchange fee</dt><dd>' + nf(Engine.TAKER * 100, 0, 3) + '% per fill</dd></div></dl>' +
      '<p class="fine" style="margin-bottom:14px">Your first order asks your wallet to approve a trading key kept in this browser' + (Engine.OWL ? ', and Owlysium’s fee' : '') + '. The key can place orders but can never withdraw. To practise first, disconnect and open a demo account.</p>' +
      '<button class="go ink" data-ok>I understand</button>', function (el, done) {
        el.querySelector('[data-ok]').onclick = function () { ls('icarus:liveack:' + a, '1'); done(); };
      });
  }

  /* ——— wallet ——— */
  function renderWallet() {
    var w = Wallet.state(), b = $('walletBtn');
    if (!w.address) { b.className = 'pill'; b.textContent = 'Connect wallet'; return; }
    b.className = 'pill ghost';
    b.textContent = (w.demo ? 'Demo ' : '') + Wallet.short();
  }
  Wallet.on(function (w) {
    Engine.attach(w.address, !w.demo);
    renderWallet(); renderMode(); renderTicket();
    if (w.address && !w.demo && !ls('icarus:liveack:' + w.address)) setTimeout(function () { liveNotice(w.address); }, 300);
    if (!w.address && openWallet.redraw) openWallet.redraw();
  });

  /* ——— loop ——— */
  function renderLive() { renderStats(); renderTables(); renderAccount(); if (!$('menu').hidden) renderMenu(); }
  function renderFeed() {
    var s = Feed.status(), el = $('feed');
    el.className = 'feed ' + s;
    el.lastElementChild.textContent = s === 'live' ? 'Live prices' : s === 'rest' ? 'Prices delayed by a few seconds' : 'Price feed interrupted';
  }
  var pending = false, last = 0;
  function pump() {
    if (pending) return; pending = true;
    setTimeout(function () { pending = false; last = Date.now(); Engine.tick(); renderLive(); renderTicket(); }, Math.max(0, 200 - (Date.now() - last)));
  }
  Feed.on(pump);
  Engine.on(function () { renderLive(); renderTicket(); });
  setInterval(function () { renderFeed(); pump(); }, 1000);

  window.OwlTerminal = {
    coins: coins, coin: function () { return coin; }, setCoin: setCoin, openWallet: openWallet, toast: toast, sheet: sheet,
    resize: function () { sizeBook(); },
    fmt: { fpx: fpx, usd: usd, sgn: sgn, nf: nf, qty: qty, big: big, when: when, dec: dec, num: num, esc: esc }
  };
  $('pickName').textContent = coin;
  syncLev(); renderWallet(); renderMode(); renderFeed(); renderLive(); renderTicket(); sizeBook();
  Feed.start(); Feed.setBook(coin); loadChart();
  Wallet.restore();
  Feed.on(function once() { if (once.done) return; once.done = true; syncLev(); });
})();
