/* Token Launch Radar — dashboard. Reads window.RADAR from data.js next to
   this page. No network, no framework. Hash state: #p=<slug> opens a detail
   view, #q=<text> searches, #category=<name> filters. */
(function () {
  var DATA = window.RADAR;
  if (!DATA) { document.body.textContent = 'Radar data is missing.'; return; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + String(n);
  }
  function pct(n) {
    if (n == null) return '—';
    var s = (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    var cls = n > 0 ? 'chg-up' : n < 0 ? 'chg-dn' : '';
    return '<span class="' + cls + '">' + s + '</span>';
  }
  function ageText(d) { return d == null ? 'unknown' : d + 'd'; }

  var state = { q: '', category: 'all', sort: 'value', dir: -1, selected: null };

  function readHash() {
    var h = window.location.hash.replace(/^#/, '');
    var p = new URLSearchParams(h);
    state.q = p.get('q') || '';
    state.category = p.get('category') || 'all';
    state.selected = p.get('p') || null;
    var s = p.get('sort');
    if (s) state.sort = s;
  }
  function writeHash() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.category !== 'all') p.set('category', state.category);
    if (state.selected) p.set('p', state.selected);
    if (state.sort !== 'value') p.set('sort', state.sort);
    var next = p.toString();
    window.history.replaceState(null, '', next ? '#' + next : window.location.pathname);
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (!q) return true;
      return [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  function sorted(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d == null ? -Infinity : a.change_7d; bv = b.change_7d == null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days == null ? -1 : a.age_days; bv = b.age_days == null ? -1 : b.age_days; }
      else if (key === 'rank') { av = a.rank; bv = b.rank; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function rowHtml(r) {
    return '<tr data-slug="' + esc(r.slug) + '"' + (state.selected === r.slug ? ' class="sel"' : '') + '>' +
      '<td>' + r.rank + '</td>' +
      '<td><b>' + esc(r.name) + '</b> <span style="color:#5b6b82;font-size:12px">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td>' + esc((r.chains || []).slice(0, 3).join(', ')) + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num">' + pct(r.change_7d) + '</td>' +
      '<td class="num">' + ageText(r.age_days) + '</td>' +
      '<td class="num"><span class="val">' + money(r.implied_value_usd) + '</span></td></tr>';
  }

  function renderDetail() {
    var box = document.getElementById('detail');
    var r = null;
    if (state.selected) {
      for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === state.selected) { r = DATA.rows[i]; break; }
    }
    if (!r) { box.hidden = true; box.innerHTML = ''; return; }
    var steps = (r.farm_steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    box.innerHTML =
      '<button class="close" id="close-detail" type="button">Close</button>' +
      '<h2>#' + r.rank + ' — ' + esc(r.name) + '</h2>' +
      '<div class="meta"><span>Implied value <b>' + money(r.implied_value_usd) + '</b></span>' +
      '<span>TVL <b>' + money(r.tvl_usd) + '</b></span>' +
      '<span>7-day <b>' + (r.change_7d == null ? '—' : r.change_7d.toFixed(1) + '%') + '</b></span>' +
      '<span>Age <b>' + ageText(r.age_days) + '</b></span>' +
      '<span>Chains <b>' + esc((r.chains || []).join(', ')) + '</b></span>' +
      '<span>Growth multiplier <b>' + r.growth_multiplier + '</b></span>' +
      '<span>Maturity multiplier <b>' + r.maturity_multiplier + '</b></span></div>' +
      '<p>Records no token in the snapshot. The plan below is a farming checklist, not a promise of a token or an airdrop; costs and times are estimates.</p>' +
      '<h3>Farm plan — 7 steps</h3><ol>' + steps + '</ol>';
    box.hidden = false;
    document.getElementById('close-detail').addEventListener('click', function () {
      state.selected = null; writeHash(); render();
    });
  }

  function render() {
    var list = sorted(filtered());
    document.getElementById('rows').innerHTML = list.map(rowHtml).join('') ||
      '<tr><td colspan="8">No rows match this filter.</td></tr>';
    document.getElementById('count').textContent = list.length + ' of ' + DATA.rows.length + ' rows shown';
    document.getElementById('live').innerHTML = DATA.live.map(function (r) {
      return '<tr><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td><td class="num">' + money(r.mcap_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td></tr>';
    }).join('');
    renderDetail();
    var q = document.getElementById('q');
    if (q.value !== state.q) q.value = state.q;
    var cat = document.getElementById('category');
    if (cat.value !== state.category) cat.value = state.category;
    var sort = document.getElementById('sort');
    if (sort.value !== state.sort) sort.value = state.sort;
  }

  function init() {
    readHash();
    document.getElementById('asof').textContent = 'Snapshot ' + DATA.as_of;
    document.getElementById('modeltag').textContent = DATA.model_version + ' model';
    document.getElementById('facts').innerHTML =
      '<div class="fact"><span>Watchlist covered</span><b>' + DATA.watchlist_size + ' / ' + DATA.watchlist_size + '</b></div>' +
      '<div class="fact"><span>Pre-token rows scored</span><b>' + DATA.board_size + '</b></div>' +
      '<div class="fact"><span>Early rows below the floor</span><b>' + DATA.early_size + '</b></div>' +
      '<div class="fact"><span>Live-token set aside</span><b>' + DATA.live_size + '</b></div>';
    var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var sel = document.getElementById('category');
    sel.innerHTML = '<option value="all">All categories</option>' +
      cats.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
    document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; writeHash(); render(); });
    sel.addEventListener('change', function (e) { state.category = e.target.value; writeHash(); render(); });
    document.getElementById('sort').addEventListener('change', function (e) { state.sort = e.target.value; writeHash(); render(); });
    document.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.getAttribute('data-sort');
        var map = { rank: 'rank', name: 'name', category: 'name', chains: 'name', tvl: 'tvl', growth: 'growth', age: 'age', value: 'value' };
        var ns = map[k] || 'value';
        if (state.sort === ns) state.dir = -state.dir; else { state.sort = ns; state.dir = ns === 'name' ? 1 : -1; }
        writeHash(); render();
      });
    });
    document.getElementById('rows').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-slug]');
      if (!tr) return;
      state.selected = tr.getAttribute('data-slug');
      writeHash(); render();
      var box = document.getElementById('detail');
      if (box && !box.hidden) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    window.addEventListener('hashchange', function () { readHash(); render(); });
    render();
  }
  init();
})();
