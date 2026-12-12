/* Token Launch Radar — dashboard. Reads window.RADAR from data.js next to
   this page. No network, no framework. Hash state: #p=<slug> opens a detail
   view, #q=<text> searches, #category=<name> and #verdict=<v> filter. */
(function () {
  var DATA = window.RADAR;
  if (!DATA) { document.body.textContent = 'Radar data is missing.'; return; }
  var EV = DATA.evidence, AC = DATA.accounting;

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
    var cls = n > 0 ? 'chg-up' : n < 0 ? 'chg-dn' : '';
    return '<span class="' + cls + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  }
  function oddsText(o) { return Math.round(o * 100) + '%'; }
  function ageText(d) { return d == null ? 'unknown' : d + 'd'; }

  var state = { q: '', category: 'all', verdict: 'all', sort: 'value', dir: -1, selected: null };

  function readHash() {
    var p = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    state.q = p.get('q') || '';
    state.category = p.get('category') || 'all';
    state.verdict = p.get('verdict') || 'all';
    state.selected = p.get('p') || null;
    if (p.get('sort')) state.sort = p.get('sort');
  }
  function writeHash() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.category !== 'all') p.set('category', state.category);
    if (state.verdict !== 'all') p.set('verdict', state.verdict);
    if (state.selected) p.set('p', state.selected);
    if (state.sort !== 'value') p.set('sort', state.sort);
    var next = p.toString();
    window.history.replaceState(null, '', next ? '#' + next : window.location.pathname);
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.verdict !== 'all' && r.verdict !== state.verdict) return false;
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
      else if (key === 'launch') { av = a.launch_value_usd; bv = b.launch_value_usd; }
      else if (key === 'odds') { av = a.token_odds; bv = b.token_odds; }
      else if (key === 'growth') { av = a.change_7d == null ? -Infinity : a.change_7d; bv = b.change_7d == null ? -Infinity : b.change_7d; }
      else if (key === 'rank') { av = a.rank; bv = b.rank; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function verdictChip(v) {
    return '<span class="chip chip-' + v.toLowerCase() + '">' + v + '</span>';
  }
  function rowHtml(r) {
    var w = Math.round(r.token_odds * 100);
    return '<tr data-slug="' + esc(r.slug) + '"' + (state.selected === r.slug ? ' class="sel"' : '') + '>' +
      '<td class="rank">' + r.rank + ' <span class="range">' + r.rank_low + '–' + r.rank_high + '</span></td>' +
      '<td><b>' + esc(r.name) + '</b> <span class="slug">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num">' + pct(r.change_7d) + '</td>' +
      '<td class="num">' + money(r.launch_value_usd) + '</td>' +
      '<td class="num"><span class="oddsbar"><span style="width:' + w + '%"></span></span>' + oddsText(r.token_odds) + '</td>' +
      '<td class="num"><span class="val">' + money(r.implied_value_usd) + '</span></td>' +
      '<td>' + verdictChip(r.verdict) + '</td></tr>';
  }

  function renderDetail() {
    var box = document.getElementById('detail');
    var r = null;
    if (state.selected) {
      for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === state.selected) { r = DATA.rows[i]; break; }
    }
    if (!r) { box.hidden = true; box.innerHTML = ''; return; }
    var steps = (r.farm_steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var total = (r.farm.gas_usd + r.farm.hurdle_usd).toFixed(2);
    box.innerHTML =
      '<button class="close" id="close-detail" type="button">Close</button>' +
      '<h2>#' + r.rank + ' — ' + esc(r.name) + ' ' + verdictChip(r.verdict) + '</h2>' +
      '<div class="receipt"><span>Launch value <b>' + money(r.launch_value_usd) + '</b></span><span class="op">×</span>' +
      '<span>Token odds <b>' + oddsText(r.token_odds) + '</b></span><span class="op">=</span>' +
      '<span>Expected value <b class="val">' + money(r.implied_value_usd) + '</b></span>' +
      '<span class="range">rank range ' + r.rank_low + '–' + r.rank_high + ' over ' + EV.bootstrap_refits + ' bootstrap refits</span></div>' +
      '<div class="meta"><span>TVL <b>' + money(r.tvl_usd) + '</b></span>' +
      '<span>7-day <b>' + (r.change_7d == null ? '—' : r.change_7d.toFixed(1) + '%') + '</b></span>' +
      '<span>Age <b>' + ageText(r.age_days) + '</b></span>' +
      '<span>Category <b>' + esc(r.category || '—') + '</b> (category token rate ' + oddsText(r.category_token_rate) + ')</span>' +
      '<span>Chains <b>' + esc((r.chains || []).join(', ')) + '</b></span></div>' +
      '<div class="econ"><span>Farm capital <b>$' + r.farm.capital_usd + '</b></span>' +
      '<span>Gas (est.) <b>$' + r.farm.gas_usd + '</b></span>' +
      '<span>Hands-on (est.) <b>' + r.farm.hours + ' h</b></span>' +
      '<span>Hold <b>' + r.farm.hold_days + ' days</b></span>' +
      '<span>Capital hurdle at 4%/yr <b>$' + r.farm.hurdle_usd.toFixed(2) + '</b></span>' +
      '<span>All-in cost before any reward <b>$' + total + '</b></span></div>' +
      '<p>Records no token in the snapshot. The plan below is a farming checklist, not a promise of a token or an airdrop; costs and times are estimates. Verdict rule: FARM = odds at least 50% and expected-value rank in the top 60; MARGINAL = odds at least 35%; WAIT otherwise.</p>' +
      '<h3>Farm plan — 7 steps, costed</h3><ol>' + steps + '</ol>';
    box.hidden = false;
    document.getElementById('close-detail').addEventListener('click', function () {
      state.selected = null; writeHash(); render();
    });
  }

  function renderCover() {
    document.getElementById('facts').innerHTML =
      '<div class="fact"><span>Accounted for</span><b>' + AC.total + ' / ' + AC.total + '</b><small>' + AC.ranked + ' ranked + ' + AC.live + ' live + ' + AC.set_aside + ' set aside</small></div>' +
      '<div class="fact"><span>Watchlist covered</span><b>' + AC.watchlist_ranked + ' / ' + AC.watchlist + '</b><small>inside the ' + AC.ranked + ' ranked</small></div>' +
      '<div class="fact"><span>Value model, held-out</span><b>×' + EV.value_median_miss.toFixed(2) + ' miss</b><small>flat 0.20×TVL starter: ×' + EV.starter_median_miss.toFixed(2) + ' · ' + EV.value_fit_n + ' live peers</small></div>' +
      '<div class="fact"><span>Odds model, held-out</span><b>AUC ' + EV.odds_auc.toFixed(3) + '</b><small>Brier ' + EV.odds_brier.toFixed(3) + ' vs base ' + EV.base_brier.toFixed(3) + ' · ' + EV.peers + ' peers</small></div>' +
      '<div class="fact"><span>Farm verdicts</span><b>' + DATA.verdict_counts.FARM + ' FARM</b><small>' + DATA.verdict_counts.MARGINAL + ' marginal · ' + DATA.verdict_counts.WAIT + ' wait</small></div>';
    var total = AC.total;
    function seg(n, cls, label) {
      return '<div class="lane ' + cls + '" style="width:' + (100 * n / total).toFixed(1) + '%"><b>' + n + '</b> ' + label + '</div>';
    }
    document.getElementById('lanes').innerHTML =
      seg(AC.ranked, 'lane-ranked', 'ranked pre-token') +
      seg(AC.live, 'lane-live', 'already trading (' + AC.live_with_cap + ' with a recorded cap)') +
      seg(AC.set_aside, 'lane-aside', 'set aside, reasons below');
  }

  function scatter() {
    var rows = DATA.rows;
    var W = 520, H = 240, pad = 34;
    var xs = rows.map(function (r) { return Math.log10(Math.max(r.tvl_usd, 1)); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var maxV = Math.max.apply(null, rows.map(function (r) { return r.implied_value_usd; }));
    var dots = rows.map(function (r, i) {
      var cx = pad + (xs[i] - x0) / (x1 - x0) * (W - pad - 8);
      var cy = H - 24 - r.token_odds * (H - 44);
      var rad = 2 + 5 * Math.sqrt(r.implied_value_usd / maxV);
      var cls = r.verdict === 'FARM' ? 'dot-farm' : r.verdict === 'WAIT' ? 'dot-wait' : 'dot-marg';
      return '<circle class="' + cls + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + rad.toFixed(1) + '"><title>' + esc(r.name) + '</title></circle>';
    }).join('');
    var labels = rows.slice(0, 3).map(function (r) {
      var cx = pad + (Math.log10(r.tvl_usd) - x0) / (x1 - x0) * (W - pad - 8);
      var cy = H - 24 - r.token_odds * (H - 44);
      return '<text x="' + (cx - 6).toFixed(1) + '" y="' + (cy - 9).toFixed(1) + '" text-anchor="end">' + esc(r.name) + '</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="TVL against token odds, dot size by expected value">' +
      '<line x1="' + pad + '" y1="' + (H - 24) + '" x2="' + (W - 8) + '" y2="' + (H - 24) + '" class="axis"/>' +
      '<line x1="' + pad + '" y1="8" x2="' + pad + '" y2="' + (H - 24) + '" class="axis"/>' +
      '<text x="' + (W - 8) + '" y="' + (H - 8) + '" text-anchor="end">log TVL →</text>' +
      '<text x="4" y="16">odds ↑</text>' + dots + labels + '</svg>';
  }

  function renderEvidence() {
    var vc = EV.value_coefficients, oc = EV.odds_coefficients;
    document.getElementById('evidence').innerHTML =
      '<h2>Evidence — how the two models were fitted and tested</h2>' +
      '<div class="evgrid"><div>' +
      '<p class="formula">expected value = launch value × token odds</p>' +
      '<ul>' +
      '<li><b>Launch value</b> — Huber regression of log<sub>10</sub>(market cap) on log<sub>10</sub>(TVL) and log<sub>10</sub>(age + 30), fitted at run time on the ' + EV.value_fit_n + ' peers whose token trades with a recorded cap: log<sub>10</sub>(value) = ' + vc[0] + ' + ' + vc[1] + '·log<sub>10</sub>(TVL) ' + (vc[2] < 0 ? '− ' + Math.abs(vc[2]) : '+ ' + vc[2]) + '·log<sub>10</sub>(age + 30). A size curve: the exponent under 1 prices big TVL at a smaller share of itself, as the peers&rsquo; own record shows.</li>' +
      '<li><b>Token odds</b> — logistic regression of “a token is recorded” over all ' + EV.peers + ' peers (outside the excluded categories) on size, age, missing listing date, 7-day change, chain count and the category&rsquo;s own token rate. Coefficients: [' + oc.join(', ') + '].</li>' +
      '<li><b>Held-out, five slug-hash folds</b> — no protocol is scored by a model that trained on it. Value: median miss ×' + EV.value_median_miss.toFixed(2) + ', against ×' + EV.starter_median_miss.toFixed(2) + ' for the flat 0.20×TVL starter on the same held-out rows. Odds: AUC ' + EV.odds_auc.toFixed(3) + ', Brier ' + EV.odds_brier.toFixed(3) + ' against ' + EV.base_brier.toFixed(3) + ' for predicting the base rate for everyone. Terms that did not help held-out (a growth term in the value model) were dropped, not kept for decoration.</li>' +
      '<li><b>Rank ranges</b> — ' + EV.bootstrap_refits + ' seeded bootstrap refits of both models; the range on each row is its 10th–90th percentile rank. Seeded, so re-running the program reproduces this board byte for byte.</li>' +
      '<li><b>Accounting</b> — ' + AC.total + ' = ' + AC.ranked + ' ranked + ' + AC.live + ' already trading + ' + AC.set_aside + ' set aside (' + AC.set_aside_category + ' in an excluded category — bridge, liquid staking/restaking, restaked BTC, CEX — and ' + AC.set_aside_name + ' whose name marks a wrapped, staked, exchange or versioned product). The ' + AC.watchlist + '-row watchlist sits inside the ranked lane: ' + AC.watchlist_ranked + ' / ' + AC.watchlist + ' covered, and ' + (AC.ranked - AC.watchlist) + ' more rankable protocols the watchlist floor would have hidden are ranked too.</li>' +
      '<li><b>Integrity</b> — one sealed snapshot in, no network, no invented funding or launch dates, the same functions for every row. Farm verdicts follow one stated rule (see any detail view); plans are costed in gas, hours and a 4%-a-year capital hurdle.</li>' +
      '</ul></div><div class="scatter">' + scatter() +
      '<p class="note">Every ranked protocol: TVL (log) against token odds, dot size by expected value, colour by verdict.</p></div></div>';
  }

  function render() {
    var list = sorted(filtered());
    document.getElementById('rows').innerHTML = list.map(rowHtml).join('') ||
      '<tr><td colspan="9">No rows match this filter.</td></tr>';
    document.getElementById('count').textContent = list.length + ' of ' + DATA.rows.length + ' rows shown';
    document.getElementById('live').innerHTML = DATA.live.map(function (r) {
      return '<tr><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td><td class="num">' + money(r.mcap_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td></tr>';
    }).join('');
    renderDetail();
    var q = document.getElementById('q');
    if (q.value !== state.q) q.value = state.q;
    document.getElementById('category').value = state.category;
    document.getElementById('verdict').value = state.verdict;
    document.getElementById('sort').value = state.sort;
  }

  function init() {
    readHash();
    document.getElementById('asof').textContent = 'Snapshot ' + DATA.as_of;
    document.getElementById('modeltag').textContent = DATA.model_version;
    document.getElementById('footline').textContent =
      'Snapshot: DefiLlama protocol index, ' + DATA.as_of + '. Model ' + DATA.model_version +
      ': launch value × token odds, both refitted from the snapshot on every run. Farm-plan costs and times are estimates. Nothing here is financial advice, and no protocol is promised a token.';
    renderCover();
    renderEvidence();
    var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var sel = document.getElementById('category');
    sel.innerHTML = '<option value="all">All categories</option>' +
      cats.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
    document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; writeHash(); render(); });
    sel.addEventListener('change', function (e) { state.category = e.target.value; writeHash(); render(); });
    document.getElementById('verdict').addEventListener('change', function (e) { state.verdict = e.target.value; writeHash(); render(); });
    document.getElementById('sort').addEventListener('change', function (e) { state.sort = e.target.value; writeHash(); render(); });
    document.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var ns = th.getAttribute('data-sort');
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
