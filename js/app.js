/* Owlysium — interface du terminal. */
(function () {
  var C = window.ICARUS_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  /* ——— formats ——— */
  function dec(x) { x = Math.abs(x); return x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 4 : 6; }
  function nf(x, a, b) { return x.toLocaleString('fr-FR', { minimumFractionDigits: a, maximumFractionDigits: b === undefined ? a : b }); }
  function fpx(x) { return x > 0 ? nf(x, dec(x)) : '—'; }
  function usd(x) { return nf(x, 2); }
  function sgn(x, s) { var t = (s || usd)(Math.abs(x)); return (!/[1-9]/.test(t) ? '' : x > 0 ? '+' : '−') + t; }
  function big(x) { return isFinite(x) && x > 0 ? x.toLocaleString('fr-FR', { notation: 'compact', maximumFractionDigits: 2 }) + ' $' : '—'; }
  function qty(x) { return nf(x, 0, x >= 1000 ? 0 : x >= 10 ? 2 : x >= 1 ? 3 : 5); }
  function num(v) { var n = parseFloat(String(v).replace(/[\s  ]/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function when(t) { return new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function plain(x) { return String(+x.toFixed(dec(x))); }   // valeur à mettre dans un champ

  /* ——— état de l'écran ——— */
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

  /* ——— graphique TradingView ——— */
  function loadChart() {
    var host = $('tv'); host.innerHTML = '';
    $('tvFallback').textContent = 'Chargement du graphique TradingView…';
    var box = document.createElement('div'); box.className = 'tradingview-widget-container';
    var w = document.createElement('div'); w.className = 'tradingview-widget-container__widget'; box.appendChild(w);
    var s = document.createElement('script');
    s.type = 'text/javascript'; s.async = true;
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    var tz = 'Etc/UTC'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) {}
    s.innerHTML = JSON.stringify({
      autosize: true, symbol: market().tv, interval: '60', timezone: tz, theme: 'light', style: '1', locale: C.TV_LOCALE,
      backgroundColor: '#F3F6F5', gridColor: 'rgba(23, 32, 46, 0.06)', allow_symbol_change: false, withdateranges: true,
      hide_side_toolbar: false, save_image: false, calendar: false, support_host: 'https://www.tradingview.com'
    });
    s.onerror = function () {
      host.innerHTML = '';
      $('tvFallback').textContent = 'Le graphique TradingView n’a pas pu se charger. Vérifiez la connexion ou désactivez le bloqueur de publicité pour cette page.';
    };
    box.appendChild(s); host.appendChild(box);
  }

  /* ——— choix du marché ——— */
  function setCoin(c) {
    coin = c; ls('icarus:coin', c);
    try { history.replaceState(null, '', '#' + c); } catch (e) {}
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
        '<span class="num ' + (chg === null ? 'dim' : chg >= 0 ? 'up' : 'down') + '">' + (chg === null ? '—' : sgn(chg, function (x) { return nf(x, 2); }) + ' %') + '</span></button>';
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

  /* ——— bandeau du marché + carnet ——— */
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
    $('sChg').textContent = chg === null ? '—' : sgn(chg, function (x) { return nf(x, 2); }) + ' %';
    $('sChg').className = chg === null ? '' : chg >= 0 ? 'up' : 'down';
    $('sOracle').textContent = d.oracle ? fpx(d.oracle) : '—';
    $('sFund').textContent = isFinite(d.funding) ? sgn(d.funding * 100, function (x) { return nf(x, 4); }) + ' %' : '—';
    $('sFund').className = isFinite(d.funding) ? (d.funding >= 0 ? 'up' : 'down') : '';
    $('sOi').textContent = big(d.oi * d.mark);
    $('sVol').textContent = big(d.vol);
    $('sLev').textContent = Feed.maxLev(coin) + 'x';
  }
  /* Carnet : les lignes sont créées une fois puis mises à jour sur place, au rythme de l'écran. */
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
      $('bookMid').textContent = '—'; $('bookSpread').textContent = 'En attente du flux…'; $('bookAge').textContent = '';
      $('imbL').textContent = 'Acheteurs —'; $('imbR').textContent = 'Vendeurs —'; $('imbBar').style.width = '50%';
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
    $('bookSpread').textContent = 'Écart ' + nf(sp, dec(mid)) + ' (' + nf(sp / mid * 100, 3) + ' %)';
    var share = sb / (sa + sb || 1) * 100;
    $('imbBar').style.width = share.toFixed(1) + '%';
    $('imbL').textContent = 'Acheteurs ' + nf(share, 0) + ' %'; $('imbR').textContent = 'Vendeurs ' + nf(100 - share, 0) + ' %';
  }
  function drawTrades() {
    var t = Feed.trades(), n = Math.max(6, Math.floor($('trades').clientHeight / ROW_H));
    $('trades').innerHTML = t.length ? t.slice(0, n).map(function (x) {
      return '<li class="' + (x.buy ? 'b' : 's') + '"><span>' + fpx(x.px) + '</span><span>' + qty(x.sz) + '</span><span>' + new Date(x.t).toLocaleTimeString('fr-FR') + '</span></li>';
    }).join('') : '<li class="none">En attente des transactions…</li>';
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
  setInterval(function () {   // témoin de fraîcheur du carnet
    var b = Feed.book(); if (!b) return;
    var age = Date.now() - b.ts;
    $('bookAge').textContent = age < 3000 ? 'en direct' : 'il y a ' + Math.round(age / 1000) + ' s';
    $('bookAge').className = age < 3000 ? 'live' : 'late';
  }, 1000);

  /* ——— ticket d'ordre ——— */
  function syncLev() {
    var mx = Feed.maxLev(coin), v = Math.min(mx, Math.max(1, Math.round(num($('levN').value)) || 1));
    $('levR').max = mx; $('levR').value = v; $('levN').value = v;
    $('levMax').textContent = 'jusqu’à ' + mx + 'x';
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
    $('qClose').textContent = Engine.CLOSE ? nf(Engine.CLOSE * 100, 0, 2) + ' % à la sortie' : 'Aucun';
    $('qCost').textContent = q.margin ? usd(q.cost) + ' USDC' : '—';
    $('feePct').textContent = nf(Engine.OPEN * 100, 0, 2);
    var b = $('submit');
    if (!w.address) { b.className = 'go ink'; b.textContent = 'Connecter un wallet'; b.disabled = false; }
    else {
      b.className = 'go ' + side;
      b.textContent = (type === 'limit' ? 'Placer un ' : 'Ouvrir un ') + side + ' ' + coin + (type === 'limit' ? ' en limite' : '');
      b.disabled = !Feed.fresh(coin);
    }
  }
  document.querySelector('.sides').onclick = function (e) { var b = e.target.closest('button'); if (b) setSide(b.dataset.side); };
  document.querySelector('.types').onclick = function (e) { var b = e.target.closest('button'); if (b) setType(b.dataset.type); };
  $('limitNow').onclick = function () { if (Feed.mark(coin)) { $('limitPx').value = plain(Feed.mark(coin)); renderTicket(); } };
  $('quick').onclick = function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (!Engine.state()) return openWallet();
    var m = Engine.maxMargin(num($('levN').value) || 1) * +b.dataset.f;
    $('margin').value = String(Math.floor(m * 100) / 100).replace('.', ','); renderTicket();
  };
  $('levR').oninput = function () { $('levN').value = $('levR').value; renderTicket(); };
  $('levN').oninput = function () { var v = Math.round(num($('levN').value)); if (v >= 1) $('levR').value = Math.min(v, +$('levR').max); renderTicket(); };
  $('levN').onchange = function () { syncLev(); renderTicket(); };
  $('stopsOn').onchange = function () { $('stopsFld').hidden = !$('stopsOn').checked; renderTicket(); };
  ['margin', 'limitPx', 'tp', 'sl'].forEach(function (id) { $(id).oninput = function () { $('err').textContent = ''; renderTicket(); }; });
  $('submit').onclick = function () {
    if (!Wallet.state().address) return openWallet();
    var r = Engine.place(order());
    $('err').textContent = r.error || '';
    if (r.ok) { setTab(r.resting ? 'ord' : 'pos'); renderTicket(); }
  };

  /* ——— positions, ordres, historique ——— */
  var REASON = { close: 'Clôture', tp: 'Take-profit', sl: 'Stop-loss', liq: 'Liquidation' };
  function tagOf(p) { return p.coin + '<span class="tag ' + p.side + '">' + (p.side === 'long' ? 'Long' : 'Short') + ' ' + p.lev + 'x</span>'; }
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
    if (!st) { rowsSig = ''; body.innerHTML = empty('Aucun wallet connecté', 'Connectez un wallet, ou ouvrez un compte démo, pour prendre une position.'); return; }
    var sig = tab + '|' + (tab === 'pos' ? st.positions.map(function (p) { return [p.id, p.tp, p.sl, p.size].join(':'); }) :
      tab === 'ord' ? st.orders.map(function (o) { return o.id; }) : st.history.length + ':' + (st.history[0] ? st.history[0].ts : 0));
    if (sig !== rowsSig) {
      rowsSig = sig;
      if (tab === 'pos') {
        body.innerHTML = !st.positions.length ? empty('Aucune position ouverte', 'Choisissez un sens, une mise et un levier dans le ticket d’ordre.') :
          '<table><thead><tr><th>Marché</th><th>Taille</th><th>Mise</th><th>Entrée</th><th>Prix actuel</th><th>Liquidation</th><th>TP / SL</th><th>Financement</th><th>Gain ou perte</th><th></th></tr></thead><tbody>' +
          st.positions.map(function (p) {
            return '<tr data-id="' + p.id + '"><td>' + tagOf(p) + '</td><td>' + qty(p.size) + '</td><td>' + usd(p.margin) + '</td><td>' + fpx(p.entry) + '</td><td data-k="mark">—</td><td>' + fpx(p.liq) +
              '</td><td>' + (p.tp ? fpx(p.tp) : '—') + ' / ' + (p.sl ? fpx(p.sl) : '—') + '</td><td data-k="fund">—</td><td data-k="pnl">—</td>' +
              '<td><button class="act" data-do="stops">TP / SL</button><button class="act" data-do="close">Clôturer</button></td></tr>';
          }).join('') + '</tbody></table>';
      } else if (tab === 'ord') {
        body.innerHTML = !st.orders.length ? empty('Aucun ordre en attente', 'Un ordre limite s’exécute quand le marché atteint votre prix, tant que cet onglet reste ouvert ou à votre retour.') :
          '<table><thead><tr><th>Marché</th><th>Prix limite</th><th>Prix actuel</th><th>Mise</th><th>Taille</th><th>Frais réservés</th><th>Placé le</th><th></th></tr></thead><tbody>' +
          st.orders.map(function (o) {
            return '<tr data-id="' + o.id + '"><td>' + tagOf(o) + '</td><td>' + fpx(o.limitPx) + '</td><td data-k="mark">—</td><td>' + usd(o.margin) + '</td><td>' + qty(o.margin * o.lev / o.limitPx) +
              '</td><td>' + usd(o.fee) + '</td><td>' + when(o.ts) + '</td><td><button class="act" data-do="cancel">Annuler</button></td></tr>';
          }).join('') + '</tbody></table>';
      } else {
        body.innerHTML = !st.history.length ? empty('Rien pour l’instant', 'Vos positions clôturées apparaîtront ici.') :
          '<table><thead><tr><th>Marché</th><th>Taille</th><th>Entrée</th><th>Sortie</th><th>Résultat</th><th>Frais</th><th>Financement</th><th>Motif</th><th>Date</th></tr></thead><tbody>' +
          st.history.map(function (h) {
            return '<tr><td>' + tagOf(h) + '</td><td>' + qty(h.size) + '</td><td>' + fpx(h.entry) + '</td><td>' + fpx(h.exit) + '</td><td class="' + (h.pnl >= 0 ? 'up' : 'down') + '">' + sgn(h.pnl) +
              '</td><td>' + usd(h.fee) + '</td><td>' + sgn(h.funding || 0) + '</td><td>' + REASON[h.reason] + '</td><td>' + when(h.ts) + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
    }
    // cellules vivantes
    if (tab === 'his') return;
    var list = tab === 'pos' ? st.positions : st.orders;
    body.querySelectorAll('tr[data-id]').forEach(function (tr) {
      var x = list.filter(function (p) { return p.id === +tr.dataset.id; })[0]; if (!x) return;
      var m = Feed.mark(x.coin);
      tr.querySelector('[data-k=mark]').textContent = fpx(m);
      if (tab !== 'pos' || !m) return;
      var pnl = Engine.upnl(x, m), c = tr.querySelector('[data-k=pnl]');
      c.textContent = sgn(pnl) + ' (' + sgn(pnl / x.margin * 100, function (v) { return nf(v, 1); }) + ' %)';
      c.className = pnl >= 0 ? 'up' : 'down';
      tr.querySelector('[data-k=fund]').textContent = sgn(x.funding);
    });
  }
  $('tabBody').onclick = function (e) {
    var b = e.target.closest('button[data-do]'); if (!b) return;
    var id = +b.closest('tr').dataset.id;
    if (b.dataset.do === 'cancel') Engine.cancel(id);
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
    sheet('<h2>Remettre le compte à zéro</h2><p>Toutes les positions, les ordres et l’historique de ce compte de test seront effacés, et le solde reviendra à ' + usd(C.START_BALANCE) + ' USDC.</p>' +
      '<button class="go short" data-ok>Tout effacer</button>', function (el, done) {
        el.querySelector('[data-ok]').onclick = function () { Engine.reset(); done(); };
      });
  };

  /* ——— fenêtres ——— */
  function sheet(html, wire) {
    var host = $('modal');
    host.innerHTML = '<div class="veil"><div class="sheet" role="dialog" aria-modal="true"><button class="x" aria-label="Fermer">×</button>' + html + '</div></div>';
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
        return '<button data-w="' + esc(x.info.uuid) + '">' + ic + '<span>' + esc(x.info.name) + '<small>Détecté dans ce navigateur</small></span></button>';
      }).join('') + '<button data-w="demo"><i>O</i><span>Compte démo<small>Sans wallet : une adresse de test est créée dans ce navigateur</small></span></button>';
      el.querySelector('.fine').innerHTML = l.length ? 'La connexion demande une signature gratuite pour prouver que l’adresse est la vôtre. Aucune transaction, aucun gaz.' :
        'Aucun wallet détecté. Installez <a href="https://metamask.io/download/" target="_blank" rel="noopener">MetaMask</a> ou <a href="https://rabby.io/" target="_blank" rel="noopener">Rabby</a>, puis rechargez la page ; ouvrez-la en http(s), pas en fichier local.';
    };
    var done = sheet('<h2>Connecter un wallet</h2><p>Votre adresse devient votre compte Owlysium.</p><div class="wl"></div><p class="err" role="alert"></p><p class="fine"></p>', function (el, done) {
      draw(el, done);
      openWallet.redraw = function () { if (walletOpen && el.isConnected && !el.querySelector('button:disabled')) draw(el, done); };
      el.querySelector('.wl').onclick = function (e) {
        var b = e.target.closest('button[data-w]'); if (!b) return;
        if (b.dataset.w === 'demo') { Wallet.demo(); walletOpen = false; return done(); }
        el.querySelectorAll('.wl button').forEach(function (x) { x.disabled = true; });
        el.querySelector('.err').textContent = 'Validez la demande dans votre wallet…';
        Wallet.connect(b.dataset.w).then(function () { walletOpen = false; done(); }, function (err) {
          el.querySelectorAll('.wl button').forEach(function (x) { x.disabled = false; });
          el.querySelector('.err').textContent = err && err.code === 4001 ? 'Demande refusée dans le wallet.' : 'Connexion impossible : ' + ((err && err.message) || 'erreur inconnue');
        });
      };
    });
  }
  function openAccount() {
    var w = Wallet.state();
    sheet('<h2>' + esc(w.name || 'Wallet') + '</h2><p class="num" style="word-break:break-all">' + esc(w.address) + '</p>' +
      '<dl class="kv"><div><dt>Réseau du wallet</dt><dd>' + esc(Wallet.chainName() || '—') + '</dd></div><div><dt>Compte Owlysium</dt><dd>USDC de test</dd></div></dl>' +
      '<button class="go ink" data-copy>Copier l’adresse</button><button class="go" data-out style="border:1px solid var(--ink)">Déconnecter</button>', function (el, done) {
        el.querySelector('[data-copy]').onclick = function (e) {
          var b = e.currentTarget;
          (navigator.clipboard ? navigator.clipboard.writeText(w.address) : Promise.reject()).then(function () { b.textContent = 'Adresse copiée'; }, function () { b.textContent = 'Copie impossible'; });
        };
        el.querySelector('[data-out]').onclick = function () { Wallet.disconnect(); done(); };
      });
  }
  $('walletBtn').onclick = openWallet;

  function openClose(id) {
    var st = Engine.state(), p = st && st.positions.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var frac = 1;
    sheet('<h2>Clôturer ' + (p.side === 'long' ? 'le long ' : 'le short ') + p.coin + '</h2><p>Quelle part de la position ?</p>' +
      '<div class="seg"><button data-f=".25">25 %</button><button data-f=".5">50 %</button><button data-f=".75">75 %</button><button data-f="1" aria-pressed="true">100 %</button></div>' +
      '<dl class="kv"><div><dt>Prix actuel</dt><dd data-k="px"></dd></div><div><dt>Taille clôturée</dt><dd data-k="sz"></dd></div><div><dt>Frais de clôture</dt><dd data-k="fee"></dd></div><div><dt>Résultat estimé</dt><dd data-k="pnl"></dd></div><div><dt>Rendu au solde</dt><dd data-k="back"></dd></div></dl>' +
      '<button class="go ink" data-ok>Clôturer</button><p class="err" role="alert"></p>', function (el, done) {
        var draw = function () {
          if (!el.isConnected) return clearInterval(iv);
          var m = Feed.mark(p.coin), pnl = Engine.upnl(p, m) * frac - m * p.size * frac * Engine.CLOSE;
          var k = function (n) { return el.querySelector('[data-k=' + n + ']'); };
          k('px').textContent = fpx(m); k('sz').textContent = qty(p.size * frac) + ' ' + p.coin;
          k('fee').textContent = Engine.CLOSE ? usd(m * p.size * frac * Engine.CLOSE) + ' USDC' : 'Aucun';
          k('pnl').textContent = sgn(Math.max(-p.margin * frac, pnl)) + ' USDC'; k('pnl').className = pnl >= 0 ? 'up' : 'down';
          k('back').textContent = usd(Math.max(0, p.margin * frac + pnl)) + ' USDC';
        };
        var iv = setInterval(draw, 500); draw();
        el.querySelector('.seg').onclick = function (e) {
          var b = e.target.closest('button'); if (!b) return; frac = +b.dataset.f;
          el.querySelectorAll('.seg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); draw();
        };
        el.querySelector('[data-ok]').onclick = function () {
          var r = Engine.close(id, frac);
          if (r.error) el.querySelector('.err').textContent = r.error; else { clearInterval(iv); done(); }
        };
      });
  }
  function openStops(id) {
    var st = Engine.state(), p = st && st.positions.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    sheet('<h2>TP et SL du ' + p.side + ' ' + p.coin + '</h2><p>Entrée ' + fpx(p.entry) + ', liquidation ' + fpx(p.liq) + '. Laissez un champ vide pour le retirer.</p>' +
      '<div class="fld"><div class="lab"><span>Take-profit</span></div><div class="inp"><input data-tp inputmode="decimal" autocomplete="off" value="' + (p.tp ? plain(p.tp) : '') + '"><span>USD</span></div></div>' +
      '<div class="fld"><div class="lab"><span>Stop-loss</span></div><div class="inp"><input data-sl inputmode="decimal" autocomplete="off" value="' + (p.sl ? plain(p.sl) : '') + '"><span>USD</span></div></div>' +
      '<button class="go ink" data-ok>Enregistrer</button><p class="err" role="alert"></p>', function (el, done) {
        el.querySelector('[data-ok]').onclick = function () {
          var r = Engine.setStops(id, num(el.querySelector('[data-tp]').value), num(el.querySelector('[data-sl]').value));
          if (r.error) el.querySelector('.err').textContent = r.error; else done();
        };
      });
  }

  /* ——— wallet ——— */
  function renderWallet() {
    var w = Wallet.state(), b = $('walletBtn');
    if (!w.address) { b.className = 'pill'; b.textContent = 'Connecter un wallet'; return; }
    b.className = 'pill ghost';
    b.textContent = (w.demo ? 'Démo ' : '') + Wallet.short();
  }
  Wallet.on(function (w) {
    Engine.attach(w.address);
    renderWallet(); renderTicket();
    if (!w.address && openWallet.redraw) openWallet.redraw();
  });

  /* ——— boucle ——— */
  function renderLive() { renderStats(); renderTables(); renderAccount(); if (!$('menu').hidden) renderMenu(); }
  function renderFeed() {
    var s = Feed.status(), el = $('feed');
    el.className = 'feed ' + s;
    el.lastElementChild.textContent = s === 'live' ? 'Prix en direct' : s === 'rest' ? 'Prix différés de quelques secondes' : 'Flux de prix interrompu';
  }
  var pending = false, last = 0;
  function pump() {
    if (pending) return; pending = true;
    setTimeout(function () { pending = false; last = Date.now(); Engine.tick(); renderLive(); renderTicket(); }, Math.max(0, 200 - (Date.now() - last)));
  }
  Feed.on(pump);
  Engine.on(function () { renderLive(); renderTicket(); });
  setInterval(function () { renderFeed(); pump(); }, 1000);

  $('pickName').textContent = coin;
  syncLev(); renderWallet(); renderFeed(); renderLive(); renderTicket(); sizeBook();
  Feed.start(); Feed.setBook(coin); loadChart();
  Wallet.restore();
  Feed.on(function once() { if (once.done) return; once.done = true; syncLev(); });
})();
