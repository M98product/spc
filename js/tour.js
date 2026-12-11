/* Owlysium — guided tour of the terminal and the getting-started checklist. */
(function () {
  var T = window.OwlTerminal;
  var $ = function (id) { return document.getElementById(id); };
  var STEPS = [
    { v: 'desk', el: '#views', t: 'Eight rooms, one terminal', p: 'Desk is where you trade. The other tabs show every market, your portfolio, the leaderboard, the rules, your ledger, the agent and the docs.' },
    { v: 'desk', el: '#pick', t: 'Pick your market', p: 'Ten perpetual markets. Open this list to switch; the chart, the order book and the ticket follow.' },
    { v: 'desk', el: '.stats', t: 'The market at a glance', p: 'Live price, 24-hour change, hourly funding, open interest and volume, read from the real market.' },
    { v: 'desk', el: '.chart', t: 'The chart', p: 'A full TradingView chart: change the timeframe, add indicators, draw your levels.' },
    { v: 'desk', el: '.book', t: 'The order book', p: 'Live bids and asks with running totals. Click a price to send it to the ticket as a limit price. The Trades tab shows the latest prints.' },
    { v: 'desk', el: '.sides', t: 'Choose a side', p: 'Long if you expect the price to rise, short if you expect it to fall.' },
    { v: 'desk', el: '#margin', pad: 10, t: 'Set your stake', p: 'The amount of USDC you put behind the trade. The quick buttons use a share of your available balance.' },
    { v: 'desk', el: '.lev', t: 'Set your leverage', p: 'Leverage multiplies the size of the position, and brings the liquidation price closer.' },
    { v: 'desk', el: '.sum', t: 'Read before you sign', p: 'Entry price, size, estimated liquidation price and the fees, all shown before you confirm.' },
    { v: 'desk', el: '#submit', t: 'Open the position', p: 'One press. With a wallet the order goes live to Hyperliquid; with a demo account nothing leaves this browser.' },
    { v: 'desk', el: '.tabs', t: 'Manage what you hold', p: 'Open positions, pending limit orders and your history. Set a take-profit or stop-loss, or close part of a position.' },
    { v: 'desk', el: '.side', t: 'Your account', p: 'Equity, balance and fees paid, plus a checklist that ticks itself as you go. That is the tour.' }
  ];
  var i = 0, veil = null, hole = null, card = null;

  function place() {
    var s = STEPS[i], el = document.querySelector(s.el);
    if (!el) return;
    var r = el.getBoundingClientRect(), pad = s.pad || 6, vw = innerWidth, vh = innerHeight;
    var x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(vw - 8 - x, r.width + pad * 2), h = Math.min(vh - 8 - y, r.height + pad * 2);
    hole.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px';
    var cw = card.offsetWidth, ch = card.offsetHeight, cx, cy;
    if (vw - (x + w) > cw + 24) { cx = x + w + 16; cy = y; }                       // to the right
    else if (x > cw + 24) { cx = x - cw - 16; cy = y; }                             // to the left
    else if (vh - (y + h) > ch + 24) { cx = x; cy = y + h + 16; }                   // below
    else if (y > ch + 24) { cx = x; cy = y - ch - 16; }                             // above
    else { cx = vw - cw - 14; cy = vh - ch - 14; }                                  // over a corner
    card.style.left = Math.min(Math.max(14, cx), vw - cw - 14) + 'px';
    card.style.top = Math.min(Math.max(14, cy), vh - ch - 14) + 'px';
  }
  function step(n) {
    i = Math.max(0, Math.min(STEPS.length - 1, n));
    var s = STEPS[i];
    if (T.view() !== s.v) T.show(s.v);
    card.innerHTML = '<small>STEP ' + (i + 1) + ' OF ' + STEPS.length + '</small><h3>' + s.t + '</h3><p>' + s.p + '</p><div class="row"><button data-t="close">Close</button><button data-t="back"' +
      (i ? '' : ' disabled') + '>Back</button><button data-t="next">' + (i === STEPS.length - 1 ? 'Done' : 'Next') + '</button></div>';
    var el = document.querySelector(s.el);
    if (el) {
      var r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 20) { el.scrollIntoView({ block: r.height > innerHeight * .7 ? 'start' : 'center', behavior: 'auto' }); if (r.height > innerHeight * .7) window.scrollBy(0, -80); }
    }
    place();
    card.querySelector('[data-t=next]').focus({ preventScroll: true });
  }
  function end() {
    if (!veil) return;
    veil.remove(); hole.remove(); card.remove(); veil = hole = card = null;
    window.removeEventListener('resize', place); window.removeEventListener('scroll', place); document.removeEventListener('keydown', key);
    try { localStorage.setItem('icarus:tour', '1'); } catch (e) {}
    progress();
  }
  function key(e) { if (e.key === 'Escape') end(); else if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') step(i - 1); }
  function next() { if (i === STEPS.length - 1) end(); else step(i + 1); }
  function start() {
    if (veil) return;
    veil = document.createElement('div'); veil.className = 'tourveil';
    hole = document.createElement('div'); hole.className = 'tourhole';
    card = document.createElement('div'); card.className = 'tourcard'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Guided tour');
    document.body.appendChild(veil); document.body.appendChild(hole); document.body.appendChild(card);
    card.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t === 'close') end(); else if (b.dataset.t === 'back') step(i - 1); else next();
    });
    window.addEventListener('resize', place); window.addEventListener('scroll', place, { passive: true }); document.addEventListener('keydown', key);
    step(0);
  }
  window.OwlTour = { start: start };
  $('tourBtn').addEventListener('click', start);

  /* checklist: each line ticks itself from what the account has actually done */
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function progress() {
    var st = Engine.state(), f = st ? st.flags : {};
    var items = [
      ['Connect a wallet or demo account', !!st],
      ['Take the guided tour', !!ls('icarus:tour')],
      ['Open your first position', !!(st && (st.positions.length || st.history.length))],
      ['Protect a position with a stop-loss', !!f.sl],
      ['Place a limit order', !!f.limit],
      ['Close a position', !!(f.closed || (st && st.history.length))],
      ['Read the rules', !!ls('icarus:readRules')]
    ];
    var done = items.filter(function (x) { return x[1]; }).length;
    $('checklist').innerHTML = '<h3>Getting started <span>' + done + ' / ' + items.length + '</span></h3><div class="barp"><i style="width:' + (done / items.length * 100) + '%"></i></div><ul>' +
      items.map(function (x) { return '<li class="' + (x[1] ? 'ok' : '') + '">' + x[0] + '</li>'; }).join('') + '</ul>';
  }
  Engine.on(progress); window.addEventListener('owl:progress', progress); progress();

  // first visit: offer the tour once the page has settled
  if (!ls('icarus:tour') && !/[?&]notour/.test(location.search)) setTimeout(function () { if (!document.querySelector('.veil')) start(); }, 1400);
})();
