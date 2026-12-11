/* Owlysium — landing page: depth, scroll motion, live market preview, fee calculator. */
(function () {
  var C = window.ICARUS_CONFIG, $ = function (id) { return document.getElementById(id); };
  var nf = function (x, a, b) { return x.toLocaleString('en-US', { minimumFractionDigits: a, maximumFractionDigits: b === undefined ? a : b }); };
  var dec = function (x) { return x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 4 : 6; };
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var ease = function (x) { return 1 - Math.pow(1 - x, 1.6); };
  document.documentElement.classList.add('js');

  /* ——— scroll: one loop that only writes CSS variables ——— */
  var hero = $('hero'), show = $('show'), root = document.documentElement, ticking = false;
  var drift = document.querySelectorAll('[data-px]');
  function progress(el, from, to) {   // 0 when the top of el sits at `from` viewport heights, 1 at `to`
    var r = el.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((from * vh - r.top) / ((from - to) * vh));
  }
  function frame() {
    ticking = false;
    if (calm) return;
    var vh = window.innerHeight;
    root.style.setProperty('--s', clamp(window.scrollY / hero.offsetHeight).toFixed(4));
    show.style.setProperty('--p', ease(progress($('plate'), 1.02, .18)).toFixed(4));
    drift.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      el.style.setProperty('--p', clamp((vh - r.top) / (vh + r.height)).toFixed(4));
    });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  frame();

  /* pointer: cards lean toward the cursor */
  if (!calm && window.matchMedia('(pointer:fine)').matches) {
    document.querySelectorAll('.tilt').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--tx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
        el.style.setProperty('--ty', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
      });
      el.addEventListener('pointerleave', function () { el.style.setProperty('--tx', 0); el.style.setProperty('--ty', 0); });
    });
  }

  /* reveals */
  var rv = document.querySelectorAll('[data-rv]');
  if ('IntersectionObserver' in window && !calm) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px', threshold: .08 });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  /* ——— price tape ——— */
  $('tape').innerHTML = C.MARKETS.map(function (m) { return '<li><a href="trade.html#' + m.coin + '"><b>' + m.coin + '</b><small data-c="' + m.coin + '"></small><span data-p="' + m.coin + '">—</span></a></li>'; }).join('');
  function status(el) {
    var s = Feed.status(); el.className = 'feed ' + s;
    el.lastElementChild.textContent = s === 'live' ? 'Live prices' : s === 'rest' ? 'Prices delayed by a few seconds' : 'Price feed interrupted';
  }
  function tape() {
    C.MARKETS.forEach(function (m) {
      var d = Feed.get(m.coin); if (!d || !d.mark) return;
      document.querySelector('[data-p=' + m.coin + ']').textContent = nf(d.mark, dec(d.mark));
      if (d.prev) { var c = (d.mark / d.prev - 1) * 100, el = document.querySelector('[data-c=' + m.coin + ']'); el.textContent = (c >= 0 ? '+' : '−') + nf(Math.abs(c), 2) + '%'; el.className = c >= 0 ? 'up' : 'down'; }
    });
    document.querySelectorAll('[data-h]').forEach(function (el) { var d = Feed.get(el.dataset.h); if (d && d.mark) el.textContent = '$' + nf(d.mark, dec(d.mark)); });
    status($('pvFeed'));
  }

  /* ——— live preview: BTC line + order book ——— */
  var COIN = 'BTC', pts = [], cv = $('pvC'), ctx = cv.getContext('2d'), lastPt = 0;
  fetch(C.HL_REST, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'candleSnapshot', req: { coin: COIN, interval: '1m', startTime: Date.now() - 2 * 3600e3, endTime: Date.now() } })
  }).then(function (r) { return r.json(); }).then(function (cs) {
    if (!Array.isArray(cs)) return;
    var hist = cs.map(function (k) { return +k.c; }).filter(function (x) { return x > 0; });
    pts = hist.concat(pts); draw();
  }).catch(function () { $('pvCap').textContent = 'Price since you opened this page'; });

  function draw() {
    var W = cv.width, H = cv.height, n = pts.length;
    ctx.clearRect(0, 0, W, H);
    if (n < 2) return;
    var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), pad = (hi - lo) * .18 || 1;
    lo -= pad; hi += pad;
    var X = function (k) { return 30 + k / (n - 1) * (W - 150); }, Y = function (v) { return H - 40 - (v - lo) / (hi - lo) * (H - 130); };
    ctx.strokeStyle = 'rgba(241,234,219,.08)'; ctx.lineWidth = 1; ctx.font = '500 20px "IBM Plex Mono", monospace'; ctx.fillStyle = 'rgba(241,234,219,.5)';
    for (var k = 0; k <= 3; k++) {
      var v = lo + (hi - lo) * (k + .5) / 4, y = Y(v);
      ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(W - 120, y); ctx.stroke();
      ctx.fillText(nf(v, 0), W - 108, y + 7);
    }
    var up = pts[n - 1] >= pts[0], col = up ? '98,195,154' : '228,111,91';
    var gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(' + col + ',.22)'); gr.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.beginPath(); ctx.moveTo(X(0), Y(pts[0]));
    for (k = 1; k < n; k++) ctx.lineTo(X(k), Y(pts[k]));
    ctx.strokeStyle = 'rgb(' + col + ')'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.lineTo(X(n - 1), H); ctx.lineTo(X(0), H); ctx.closePath(); ctx.fillStyle = gr; ctx.fill();
    var ex = X(n - 1), ey = Y(pts[n - 1]);
    ctx.beginPath(); ctx.arc(ex, ey, 16, 0, 7); ctx.fillStyle = 'rgba(216,178,110,.3)'; ctx.fill();
    ctx.beginPath(); ctx.arc(ex, ey, 7, 0, 7); ctx.fillStyle = '#EBD09A'; ctx.fill();
  }
  function preview() {
    var d = Feed.get(COIN); if (!d || !d.mark) return;
    $('pvPx').textContent = nf(d.mark, dec(d.mark));
    if (d.prev) { var c = (d.mark / d.prev - 1) * 100; $('pvChg').textContent = (c >= 0 ? '+' : '−') + nf(Math.abs(c), 2) + '% in 24h'; $('pvChg').className = c >= 0 ? 'up' : 'down'; }
    var now = Date.now();
    if (now - lastPt > 5000) { lastPt = now; pts.push(d.mark); if (pts.length > 400) pts.shift(); }
    else if (pts.length) pts[pts.length - 1] = d.mark;
    draw();
  }
  var N = 7;
  function rows(ol) { var h = ''; for (var k = 0; k < N; k++) h += '<li><span></span><span></span></li>'; ol.innerHTML = h; }
  rows($('pvA')); rows($('pvB'));
  function miniBook() {
    var b = Feed.book(); if (!b) return;
    var fill = function (ol, lv, rev) {
      var cum = 0, tot = lv.slice(0, N).reduce(function (t, x) { return t + x.sz; }, 0) || 1;
      for (var k = 0; k < N; k++) {
        var li = ol.children[rev ? N - 1 - k : k], x = lv[k]; if (!x) continue;
        cum += x.sz;
        li.children[0].textContent = nf(x.px, dec(x.px)); li.children[1].textContent = nf(x.sz, 0, 4);
        li.style.setProperty('--d', (cum / tot * 100).toFixed(1));
      }
    };
    fill($('pvA'), b.asks, true); fill($('pvB'), b.bids, false);
    var mid = (b.asks[0].px + b.bids[0].px) / 2;
    $('pvM').textContent = nf(mid, dec(mid));
  }
  var bd = false; Feed.onBook(function () { if (!bd) { bd = true; requestAnimationFrame(function () { bd = false; miniBook(); }); } });

  var t = 0; Feed.on(function () { var n = Date.now(); if (n - t > 300) { t = n; tape(); preview(); } });
  setInterval(tape, 2000);
  Feed.start(); Feed.setBook(COIN);

  /* ——— risk table: same formula as the engine ——— */
  (function () {
    var max = C.MARKETS[0].lev, mmr = 1 / (2 * max), rows = '';
    [2, 5, 10, 20, max].filter(function (l, i, a) { return l <= max && a.indexOf(l) === i; }).forEach(function (l) {
      rows += '<tr><td>' + l + 'x</td><td>' + nf((1 / l - mmr) * 100, 2) + '%</td><td>' + nf(l * (C.OWL_FEE_BPS + C.EXCH_FEE_BPS) / 100, 0, 2) + '%</td></tr>';
    });
    $('riskT').tBodies[0].innerHTML = rows;
  })();

  /* ——— fee calculator ——— */
  var owl = C.OWL_FEE_BPS / 1e4, ex = C.EXCH_FEE_BPS / 1e4;
  function calc() {
    var m = +$('cMr').value, l = +$('cLr').value, p = +$('cPr').value / 100;
    var n = m * l, fo = n * owl, fx = n * ex + n * (1 + p) * ex, fee = fo + fx, gross = n * p, net = Math.max(-m, gross) - fee;
    $('cO').textContent = nf(fo, 2) + ' USDC'; $('cX').textContent = nf(fx, 2) + ' USDC'; $('cB').textContent = nf((owl + 2 * ex) * 100, 2) + '%';
    $('cM').textContent = nf(m, 0) + ' USDC'; $('cL').textContent = l + 'x';
    $('cP').textContent = (p >= 0 ? '+' : '−') + nf(Math.abs(p * 100), 1) + '%';
    $('cFee').textContent = nf(fee, 2);
    $('cN').textContent = nf(n, 0) + ' USDC';
    $('cR').textContent = nf(fee / m * 100, 0, 1) + '% of your stake';
    $('cNet').textContent = (net >= 0 ? '+' : '−') + nf(Math.abs(net), 2) + ' USDC';
    $('cSay').textContent = p * l <= -1 + 1 / (2 * 40) ? 'At this leverage, a move that far against you liquidates the position: the stake is lost, on top of the fees.' :
      net >= 0 ? 'Once the fees are covered, the rest of the move is yours.' :
      'Until the market has moved far enough to cover the fees, the position is under water by their amount.';
  }
  ['cMr', 'cLr', 'cPr'].forEach(function (id) { $(id).oninput = calc; }); calc();
})();
