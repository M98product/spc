/* Owlysium — shared chrome: contract-address chip, footer status, back to top. */
(function () {
  var C = window.ICARUS_CONFIG;
  var ca = String(C.CA || '').trim();
  var short = ca.length > 16 ? ca.slice(0, 6) + '…' + ca.slice(-4) : ca;

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {   // older browsers and non-https pages
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', '');
      t.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(t); t.select();
      var done = false; try { done = document.execCommand('copy'); } catch (e) {}
      t.remove(); done ? ok() : no();
    });
  }

  document.querySelectorAll('[data-ca]').forEach(function (el) {
    var txt = el.querySelector('code'), full = el.hasAttribute('data-full');
    if (!ca) {   // no address yet: the chip still answers a click, and says why there is nothing to copy
      txt.textContent = 'coming soon'; el.title = 'The contract address is not published yet';
      el.addEventListener('click', function () {
        el.classList.add('no'); txt.textContent = 'Not published yet';
        clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('no'); txt.textContent = 'coming soon'; }, 1600);
      });
      return;
    }
    txt.textContent = full ? ca : short;
    el.title = 'Copy contract address: ' + ca;
    el.addEventListener('click', function () {
      copy(ca).then(function () { flash(el, txt, 'Copied'); }, function () { flash(el, txt, 'Press Ctrl+C'); });
    });
  });
  function flash(el, txt, msg) {
    el.classList.add('ok'); txt.textContent = msg;
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('ok'); txt.textContent = el.hasAttribute('data-full') ? ca : short; }, 1600);
  }

  /* footer: live feed status, markets, year */
  var mk = document.getElementById('ftMarkets');
  if (mk) mk.innerHTML = C.MARKETS.map(function (m) { return '<a href="trade.html#' + m.coin + '">' + m.coin + '<span data-fp="' + m.coin + '"></span></a>'; }).join('');
  var st = document.getElementById('ftStatus');
  function tick() {
    if (!window.Feed) return;
    if (st) {
      var s = Feed.status();
      st.className = 'feed ' + s;
      st.lastElementChild.textContent = s === 'live' ? 'Market feed live' : s === 'rest' ? 'Market feed delayed a few seconds' : 'Market feed interrupted';
    }
    document.querySelectorAll('[data-fp]').forEach(function (el) {
      var d = Feed.get(el.dataset.fp); if (!d || !d.mark) return;
      var x = d.mark, n = x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 4 : 6;
      el.textContent = x.toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
    });
  }
  setInterval(tick, 1500); tick();
  var y = document.getElementById('ftYear'); if (y) y.textContent = new Date().getFullYear();
  var top = document.getElementById('ftTop');
  if (top) top.addEventListener('click', function () {
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  });
  // links that open the picked market must work from the terminal page itself too
  window.addEventListener('hashchange', function () { if (window.OwlTerminal && OwlTerminal.fromHash) OwlTerminal.fromHash(); });
})();
