// Token Radar dashboard. Reads window.RADAR (written beside dashboard/ by main.ts) and renders
// the ranked board, a filterable table, and a per-protocol detail view with the model's own inputs
// and the protocol's farm plan. No network: every byte it shows is in data.js.
//
// Deep links, read from the URL hash so a screenshot can open a state directly:
//   #detail=<slug>        open one protocol's detail view
//   #cat=<category>       filter by category
//   #tvl=big|mid|small|tiny   filter by TVL band
//   #tab=live             show the Already-trading tab
//   #q=<text>             search text
(function () {
  'use strict';

  var DATA = window.RADAR;
  var app = document.getElementById('rows');
  if (!DATA || !app) return;

  var state = { q: '', category: 'all', tvl: 'all', tab: 'pre', sort: 'rank', dir: 1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function pctClass(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'flat';
    return n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // The model in one function: the page recomputes a row from the snapshot figures and checks the
  // number board.json carries, so the page's code and the board's data are visibly the same arithmetic.
  function impliedValueUsd(row) {
    var m = DATA.model;
    var growthPct = Math.min(m.growth_max, Math.max(m.growth_min, row.change_7d === null ? 0 : row.change_7d));
    var growthMult = 1 + (growthPct / 100) * m.growth_weight;
    var age = row.age_days === null ? m.unknown_age_days : row.age_days;
    var maturityMult = m.maturity_floor + (Math.min(Math.max(age, 0), m.maturity_days) / m.maturity_days) * m.maturity_span;
    var extraChains = Math.max(0, Math.min(row.chains.length - 1, m.chain_bonus_max));
    var chainMult = 1 + extraChains * m.chain_bonus;
    return Math.max(1, Math.round(Math.pow(Math.max(row.tvl_usd, 1), m.tvl_exponent) * m.value_scale * growthMult * maturityMult * chainMult));
  }

  function tvlBand(row) {
    if (row.tvl_usd >= 1e9) return 'big';
    if (row.tvl_usd >= 1e8) return 'mid';
    if (row.tvl_usd >= 1e7) return 'small';
    return 'tiny';
  }

  function matches(row) {
    if (state.category !== 'all' && (row.category || 'Uncategorised') !== state.category) return false;
    if (state.tvl !== 'all' && tvlBand(row) !== state.tvl) return false;
    if (state.q) {
      var q = state.q.toLowerCase();
      if (row.name.toLowerCase().indexOf(q) < 0 && row.slug.toLowerCase().indexOf(q) < 0) return false;
    }
    return true;
  }

  function sorted(rows) {
    var key = state.sort;
    var dir = state.dir;
    var val = function (r) {
      if (key === 'rank') return r.rank;
      if (key === 'name') return r.name.toLowerCase();
      if (key === 'category') return (r.category || '').toLowerCase();
      if (key === 'tvl') return r.tvl_usd;
      if (key === 'change') return r.change_7d === null ? -Infinity : r.change_7d;
      if (key === 'age') return r.age_days === null ? -1 : r.age_days;
      return r.implied_value_usd;
    };
    return rows.slice().sort(function (a, b) {
      var va = val(a), vb = val(b);
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return a.rank - b.rank;
    });
  }

  function renderBoard() {
    var rows = state.tab === 'live' ? DATA.live : DATA.rows;
    var shown = sorted(rows.filter(matches));
    var html = '';
    for (var i = 0; i < shown.length; i++) {
      var r = shown[i];
      var valueCell = state.tab === 'live'
        ? '<td class="num">' + fmtUsd(r.mcap_usd) + '</td>'
        : '<td class="num"><strong>' + fmtUsd(r.implied_value_usd) + '</strong></td>';
      var cls = [];
      if (state.tab !== 'live' && r.rank <= 3) cls.push('top');
      if (state.selected === r.slug) cls.push('selected');
      html += '<tr data-slug="' + esc(r.slug) + '"' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + '>' +
        '<td class="num rank">' + (state.tab === 'live' ? '—' : r.rank) + '</td>' +
        '<td><span class="name">' + esc(r.name) + '</span><span class="slug">' + esc(r.slug) + '</span></td>' +
        '<td><span class="tag">' + esc(r.category || 'Uncategorised') + '</span></td>' +
        '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td class="num ' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</td>' +
        '<td class="num">' + (state.tab === 'live' ? '—' : fmtAge(r.age_days)) + '</td>' +
        valueCell + '</tr>';
    }
    app.innerHTML = html;
    document.getElementById('empty').hidden = shown.length !== 0;
    document.getElementById('count').textContent =
      shown.length + ' of ' + rows.length + ' ' + (state.tab === 'live' ? 'live-token protocols' : 'pre-token protocols') + ' shown';
    var ths = document.querySelectorAll('#board thead th');
    for (var j = 0; j < ths.length; j++) {
      var th = ths[j];
      th.classList.remove('sorted-asc', 'sorted-desc');
      if (th.getAttribute('data-sort') === state.sort) th.classList.add(state.dir === 1 ? 'sorted-asc' : 'sorted-desc');
    }
    document.querySelector('#board thead tr').lastElementChild.textContent = state.tab === 'live' ? 'Market cap' : 'Implied value';
  }

  function renderDetail() {
    var panel = document.getElementById('detail');
    var row = null;
    if (state.selected) {
      for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === state.selected) row = DATA.rows[i];
      if (!row) for (var k = 0; k < DATA.live.length; k++) if (DATA.live[k].slug === state.selected) row = DATA.live[k];
    }
    if (!row) {
      panel.innerHTML = '<p class="detail-hint">Select a protocol to see its record, its model breakdown and how to farm it.</p>';
      return;
    }
    var isLive = row.mcap_usd !== undefined && row.mcap_usd !== null;
    var recomputed = !isLive && row.implied_value_usd === impliedValueUsd(row);
    var farm = row.farm_steps || [];
    var steps = '';
    for (var s = 0; s < farm.length; s++) steps += '<li>' + esc(farm[s]) + '</li>';
    panel.innerHTML =
      '<h2>' + esc(row.name) + '</h2>' +
      '<p class="slug-line">' + esc(row.slug) + ' · ' + esc(row.category || 'Uncategorised') + ' · ' + esc(row.chains.join(', ') || 'no chain listed') + '</p>' +
      (isLive
        ? '<p class="big-label">Market cap (live token)</p><p class="big">' + fmtUsd(row.mcap_usd) + '</p>'
        : '<p class="big-label">Implied value (pre-token)</p><p class="big">' + fmtUsd(row.implied_value_usd) + '</p>' +
          '<p class="detail-note">Rank #' + row.rank + ' of ' + DATA.rows.length + ' on the board. Recomputed from the snapshot figures: ' +
          (recomputed ? 'matches board.json.' : 'differs from board.json — check the model.') + '</p>') +
      '<dl class="kv">' +
      '<dt>TVL</dt><dd>' + fmtUsd(row.tvl_usd) + '</dd>' +
      '<dt>7-day change</dt><dd class="' + pctClass(row.change_7d) + '">' + fmtPct(row.change_7d) + '</dd>' +
      (isLive ? '' : '<dt>Age with no token</dt><dd>' + fmtAge(row.age_days) + '</dd>') +
      (isLive ? '' : '<dt>Growth multiplier</dt><dd>×' + row.growth_multiplier.toFixed(2) + '</dd>') +
      (isLive ? '' : '<dt>Maturity multiplier</dt><dd>×' + row.maturity_multiplier.toFixed(2) + '</dd>') +
      (isLive ? '' : '<dt>Chain multiplier</dt><dd>×' + row.chain_multiplier.toFixed(2) + '</dd>') +
      '</dl>' +
      (isLive
        ? '<p class="detail-note">This protocol already has a token that trades, so it is shown at the market&rsquo;s own value and never ranked on the pre-token board.</p>'
        : '<div class="model-break"><code>implied = round(TVL^0.85 × ' + DATA.model.value_scale.toFixed(2) + ' × ' + row.growth_multiplier.toFixed(2) + ' × ' + row.maturity_multiplier.toFixed(2) + ' × ' + row.chain_multiplier.toFixed(2) + ')</code></div>' +
          '<h3>How to farm it</h3><ol class="farm">' + steps + '</ol>' +
          '<p class="detail-note">This protocol records no token in the snapshot — that is the record, never proof it has none. Nothing here predicts whether or when a token is issued.</p>');
  }

  function syncHash() {
    var parts = [];
    if (state.selected) parts.push('detail=' + encodeURIComponent(state.selected));
    if (state.category !== 'all') parts.push('cat=' + encodeURIComponent(state.category));
    if (state.tvl !== 'all') parts.push('tvl=' + state.tvl);
    if (state.tab === 'live') parts.push('tab=live');
    if (state.q) parts.push('q=' + encodeURIComponent(state.q));
    var hash = parts.length ? '#' + parts.join('&') : '';
    if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
  }

  function readHash() {
    var raw = location.hash.replace(/^#/, '');
    if (!raw) return;
    var pairs = raw.split('&');
    for (var i = 0; i < pairs.length; i++) {
      var kv = pairs[i].split('=');
      var key = kv[0], val = kv[1] ? decodeURIComponent(kv[1]) : '';
      if (key === 'detail') state.selected = val;
      if (key === 'cat') state.category = val;
      if (key === 'tvl') state.tvl = val;
      if (key === 'tab' && val === 'live') state.tab = 'live';
      if (key === 'q') state.q = val;
    }
  }

  function renderAll() {
    renderBoard();
    renderDetail();
    syncHash();
  }

  // Wire up the controls.
  var catSel = document.getElementById('cat');
  var cats = [];
  for (var c = 0; c < DATA.rows.length; c++) {
    var cat = DATA.rows[c].category || 'Uncategorised';
    if (cats.indexOf(cat) < 0) cats.push(cat);
  }
  cats.sort();
  for (var ci = 0; ci < cats.length; ci++) {
    var opt = document.createElement('option');
    opt.value = cats[ci];
    opt.textContent = cats[ci];
    catSel.appendChild(opt);
  }

  readHash();
  document.getElementById('q').value = state.q;
  catSel.value = state.category;
  document.getElementById('tvl').value = state.tvl;

  document.getElementById('stat-rows').textContent = String(DATA.rows.length);
  document.getElementById('stat-watch').textContent = DATA.watchlist_size + ' / ' + DATA.watchlist_size;
  document.getElementById('stat-top').textContent = fmtUsd(DATA.rows.length ? DATA.rows[0].implied_value_usd : null);
  document.getElementById('stat-live').textContent = String(DATA.live.length);

  function setTab(tab) {
    state.tab = tab;
    state.selected = null;
    document.getElementById('tab-pre').classList.toggle('active', tab === 'pre');
    document.getElementById('tab-live').classList.toggle('active', tab === 'live');
    document.getElementById('tab-pre').setAttribute('aria-selected', tab === 'pre' ? 'true' : 'false');
    document.getElementById('tab-live').setAttribute('aria-selected', tab === 'live' ? 'true' : 'false');
    renderAll();
  }
  document.getElementById('tab-pre').addEventListener('click', function () { setTab('pre'); });
  document.getElementById('tab-live').addEventListener('click', function () { setTab('live'); });
  if (state.tab === 'live') setTab('live');

  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; renderAll(); });
  catSel.addEventListener('change', function (e) { state.category = e.target.value; renderAll(); });
  document.getElementById('tvl').addEventListener('change', function (e) { state.tvl = e.target.value; renderAll(); });
  document.getElementById('reset').addEventListener('click', function () {
    state.q = ''; state.category = 'all'; state.tvl = 'all'; state.selected = null;
    document.getElementById('q').value = '';
    catSel.value = 'all';
    document.getElementById('tvl').value = 'all';
    renderAll();
  });

  document.querySelectorAll('#board thead th').forEach(function (th) {
    th.addEventListener('click', function () {
      var key = th.getAttribute('data-sort');
      if (state.sort === key) state.dir = -state.dir;
      else { state.sort = key; state.dir = key === 'name' || key === 'category' ? 1 : -1; }
      renderBoard();
    });
  });

  app.addEventListener('click', function (e) {
    var tr = e.target.closest('tr');
    if (!tr) return;
    var slug = tr.getAttribute('data-slug');
    state.selected = state.selected === slug ? null : slug;
    renderAll();
    if (state.selected) document.getElementById('detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  renderAll();
})();
