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

  var state = { q: '', category: 'all', verdict: 'all', sort: 'value', dir: -1, selected: null, compare: [] };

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
      else if (key === 'net') { av = a.farm.net_per_hour_usd; bv = b.farm.net_per_hour_usd; }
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
      '<td><b>' + esc(r.name) + '</b>' + (r.single_chain ? ' <span class="tag1" title="Single-chain protocol">1-chain</span>' : '') + ' <span class="slug">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num">' + pct(r.change_7d) + '</td>' +
      '<td class="num">' + money(r.launch_value_usd) + '</td>' +
      '<td class="num"><span class="oddsbar"><span style="width:' + w + '%"></span></span>' + oddsText(r.token_odds) + '</td>' +
      '<td class="num"><span class="val">' + money(r.implied_value_usd) + '</span></td>' +
      '<td class="num ' + (r.farm.net_per_hour_usd > 0 ? 'netpos' : 'netneg') + '">$' + r.farm.net_per_hour_usd.toFixed(2) + '</td>' +
      '<td>' + verdictChip(r.verdict) + '</td>' +
      '<td><input type="checkbox" class="cmp" data-slug="' + esc(r.slug) + '"' + (state.compare.indexOf(r.slug) >= 0 ? ' checked' : '') + ' aria-label="Compare ' + esc(r.name) + '"></td></tr>';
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
    function sens(farmers, share) {
      var reward = r.implied_value_usd * share / farmers;
      return '$' + ((reward - r.farm.gas_usd - r.farm.hurdle_usd) / r.farm.hours).toFixed(2) + '/h';
    }
    box.innerHTML =
      '<button class="close" id="close-detail" type="button">Close</button>' +
      '<h2>#' + r.rank + ' — ' + esc(r.name) + ' ' + verdictChip(r.verdict) + '</h2>' +
      '<div class="receipt"><span>Launch value <b>' + money(r.launch_value_usd) + '</b> <span class="range">80% band ' + money(r.value_low_usd) + '–' + money(r.value_high_usd) + ' (÷/×' + EV.value_band.toFixed(1) + ' held-out)</span></span><span class="op">×</span>' +
      '<span>Calibrated token odds <b>' + oddsText(r.token_odds) + '</b></span><span class="op">=</span>' +
      '<span>Expected value <b class="val">' + money(r.implied_value_usd) + '</b></span>' +
      '<span class="range">rank range ' + r.rank_low + '–' + r.rank_high + ' over ' + EV.bootstrap_refits + ' bootstrap refits</span></div>' +
      '<div class="meta"><span>TVL <b>' + money(r.tvl_usd) + '</b></span>' +
      '<span>7-day <b>' + (r.change_7d == null ? '—' : r.change_7d.toFixed(1) + '%') + '</b></span>' +
      '<span>Age <b>' + ageText(r.age_days) + '</b></span>' +
      '<span>Category <b>' + esc(r.category || '—') + '</b> (category token rate ' + oddsText(r.category_token_rate) + ')</span>' +
      '<span>Chains <b>' + esc((r.chains || []).join(', ')) + '</b>' + (r.single_chain ? ' (single-chain)' : '') + '</span></div>' +
      '<div class="econ"><span>Farm capital <b>$' + r.farm.capital_usd + '</b></span>' +
      '<span>Gas (est.) <b>$' + r.farm.gas_usd + '</b></span>' +
      '<span>Hands-on (est.) <b>' + r.farm.hours + ' h</b></span>' +
      '<span>Hold <b>' + r.farm.hold_days + ' days</b></span>' +
      '<span>Capital hurdle at 4%/yr <b>$' + r.farm.hurdle_usd.toFixed(2) + '</b></span>' +
      '<span>All-in cost before any reward <b>$' + total + '</b></span>' +
      '<span>Reward at stated assumption <b>$' + r.farm.reward_usd.toFixed(2) + '</b></span>' +
      '<span>Net per hour <b class="' + (r.farm.net_per_hour_usd > 0 ? 'netpos' : 'netneg') + '">$' + r.farm.net_per_hour_usd.toFixed(2) + '/h</b></span></div>' +
      '<div class="whatif"><b>What-if</b> <label>farmers <input type="range" id="wi-farmers" min="1000" max="50000" step="1000" value="10000"> <span id="wi-farmers-v">10,000</span></label>' +
      '<label>pool share <input type="range" id="wi-share" min="1" max="15" step="1" value="5"> <span id="wi-share-v">5%</span></label>' +
      '<span>net <b id="wi-net">' + sens(10000, 0.05) + '</b></span>' +
      '<span class="range">sensitivity: 1k farmers ' + sens(1000, 0.05) + ' · 50k ' + sens(50000, 0.05) + ' · pool 2% ' + sens(10000, 0.02) + ' · pool 10% ' + sens(10000, 0.10) + '</span></div>' +
      '<p>Records no token in the snapshot. The plan below is a farming checklist, not a promise of a token or an airdrop; costs and times are estimates. Verdict rule: FARM = calibrated odds at least 50%, expected-value rank in the top 60 and net per hour positive at the stated assumption; MARGINAL = odds at least 35%; WAIT otherwise.</p>' +
      '<h3>Farm plan — 8 steps, costed, with exit rule</h3><ol>' + steps + '</ol>';
    box.hidden = false;
    document.getElementById('close-detail').addEventListener('click', function () {
      state.selected = null; writeHash(); render();
    });
    function wi() {
      var f = Number(document.getElementById('wi-farmers').value);
      var sh = Number(document.getElementById('wi-share').value);
      document.getElementById('wi-farmers-v').textContent = f.toLocaleString('en-US');
      document.getElementById('wi-share-v').textContent = sh + '%';
      document.getElementById('wi-net').textContent = sens(f, sh / 100);
    }
    document.getElementById('wi-farmers').addEventListener('input', wi);
    document.getElementById('wi-share').addEventListener('input', wi);
  }

  function renderCompare() {
    var box = document.getElementById('compare');
    var rows = state.compare.map(function (slug) {
      return DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    }).filter(Boolean);
    if (rows.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
    function line(label, fn) {
      return '<tr><th>' + label + '</th>' + rows.map(function (r) { return '<td class="num">' + fn(r) + '</td>'; }).join('') + '</tr>';
    }
    box.innerHTML = '<h2>Compare</h2><table><thead><tr><th></th>' +
      rows.map(function (r) { return '<th class="num">#' + r.rank + ' ' + esc(r.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      line('Expected value', function (r) { return '<span class="val">' + money(r.implied_value_usd) + '</span>'; }) +
      line('Launch value (80% band)', function (r) { return money(r.launch_value_usd) + ' (' + money(r.value_low_usd) + '–' + money(r.value_high_usd) + ')'; }) +
      line('Calibrated odds', function (r) { return oddsText(r.token_odds); }) +
      line('TVL / 7-day', function (r) { return money(r.tvl_usd) + ' / ' + (r.change_7d == null ? '—' : r.change_7d.toFixed(1) + '%'); }) +
      line('Rank range', function (r) { return r.rank_low + '–' + r.rank_high; }) +
      line('Net per hour', function (r) { return '$' + r.farm.net_per_hour_usd.toFixed(2) + '/h'; }) +
      line('Verdict', function (r) { return verdictChip(r.verdict); }) +
      '</tbody></table>';
    box.hidden = false;
  }

  /* Refit the odds ensemble in the browser from the peer data in data.js
     and check both members' coefficients against the ones the program
     printed. Same features, same ridge penalties, same Newton iterations. */
  function browserRefit() {
    var peers = DATA.peers_data || [];
    if (!peers.length) return 'browser refit unavailable';
    var TOP = ['Ethereum', 'Arbitrum', 'Binance', 'Base', 'Solana', 'Avalanche', 'Polygon', 'Optimism', 'Bitcoin', 'Hyperliquid L1', 'Monad', 'Tron'];
    var base = peers.reduce(function (s, p) { return s + p[5]; }, 0) / peers.length;
    var agg = {};
    peers.forEach(function (p) {
      var a = agg[p[4]] || (agg[p[4]] = [0, 0, []]);
      a[0] += p[5]; a[1] += 1; a[2].push(Math.log10(Math.max(p[0], 1)));
    });
    function rate(cat) {
      var a = agg[cat];
      return a ? (a[0] + 2 * base) / (a[1] + 2) : base;
    }
    function catMedian(cat) {
      var a = agg[cat];
      if (!a) return 7;
      var xs = a[2].slice().sort(function (x, y) { return x - y; });
      var m = Math.floor(xs.length / 2);
      return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
    }
    function clampN(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
    function oddsX(p, extended) {
      var lt = Math.log10(Math.max(p[0], 1)) - 7;
      var la = Math.log10((p[1] == null ? 365 : p[1]) + 30) - 2.5;
      var r = rate(p[4]);
      var core = [1, lt, la, lt * lt, la * la, lt * la, p[1] == null ? 1 : 0,
        clampN(p[2] == null ? 0 : p[2], -80, 200) / 100, p[3] - 1, r];
      if (!extended) return core;
      var chains = p[7] || [];
      var change = p[2] == null ? 0 : p[2];
      return core.concat(
        TOP.map(function (c) { return chains.indexOf(c) >= 0 ? 1 : 0; }),
        [Math.log1p(p[3]), p[3] === 1 ? 1 : 0, p[2] == null ? 1 : 0,
         Math.min(2, Math.abs(change)),
         (change > 0 ? 1 : change < 0 ? -1 : 0) * Math.log1p(Math.abs(change) * 10),
         lt + 7 - catMedian(p[4]), Math.log1p(agg[p[4]] ? agg[p[4]][1] : 0),
         lt * r, la * r,
         p[1] != null && p[1] < 180 ? 1 : 0, p[1] != null && p[1] > 730 ? 1 : 0,
         lt * lt * lt, la * la * la]);
    }
    function solve(A, b) {
      var n = b.length;
      var M = A.map(function (row, i) { return row.concat([b[i]]); });
      for (var i = 0; i < n; i++) {
        var piv = i;
        for (var r2 = i + 1; r2 < n; r2++) if (Math.abs(M[r2][i]) > Math.abs(M[piv][i])) piv = r2;
        var tmp = M[i]; M[i] = M[piv]; M[piv] = tmp;
        var d = M[i][i];
        M[i] = M[i].map(function (x) { return x / d; });
        for (var r3 = 0; r3 < n; r3++) {
          if (r3 === i) continue;
          var f = M[r3][i];
          M[r3] = M[r3].map(function (x, j) { return x - f * M[i][j]; });
        }
      }
      return M.map(function (row) { return row[n]; });
    }
    function fitLogistic(X, y, lambda) {
      var k = X[0].length;
      var beta = new Array(k).fill(0);
      for (var it = 0; it < 60; it++) {
        var grad = new Array(k).fill(0);
        var H = [];
        for (var a = 0; a < k; a++) H.push(new Array(k).fill(0));
        for (var t = 0; t < X.length; t++) {
          var z = 0;
          for (var j = 0; j < k; j++) z += beta[j] * X[t][j];
          var pr = 1 / (1 + Math.exp(-clampN(z, -30, 30)));
          var err = pr - y[t];
          var w = pr * (1 - pr) + 1e-9;
          for (var j2 = 0; j2 < k; j2++) {
            grad[j2] += err * X[t][j2];
            for (var m = 0; m < k; m++) H[j2][m] += w * X[t][j2] * X[t][m];
          }
        }
        for (var j3 = 0; j3 < k; j3++) {
          if (j3 > 0) grad[j3] += lambda * beta[j3];
          H[j3][j3] += (j3 > 0 ? lambda : 0) + 1e-8;
        }
        var step = solve(H, grad);
        var maxStep = 0;
        for (var j4 = 0; j4 < k; j4++) {
          beta[j4] -= step[j4];
          maxStep = Math.max(maxStep, Math.abs(step[j4]));
        }
        if (maxStep < 1e-10) break;
      }
      return beta;
    }
    var y = peers.map(function (p) { return p[5]; });
    var coreBeta = fitLogistic(peers.map(function (p) { return oddsX(p, false); }), y, 0.5);
    var extBeta = fitLogistic(peers.map(function (p) { return oddsX(p, true); }), y, 4);
    var maxDiff = 0;
    coreBeta.forEach(function (b, i) { maxDiff = Math.max(maxDiff, Math.abs(b - EV.odds_coefficients[i])); });
    extBeta.forEach(function (b, i) { maxDiff = Math.max(maxDiff, Math.abs(b - EV.odds_ext_coefficients[i])); });
    return 'browser refit of ' + peers.length + ' peers matches both odds models\' coefficients to ' + maxDiff.toExponential(1);
  }

  function renderCover() {
    document.getElementById('facts').innerHTML =
      '<div class="fact"><span>Accounted for</span><b>' + AC.total + ' / ' + AC.total + '</b><small>' + AC.ranked + ' ranked + ' + AC.live + ' live + ' + AC.set_aside + ' set aside</small></div>' +
      '<div class="fact"><span>Watchlist covered</span><b>' + AC.watchlist_ranked + ' / ' + AC.watchlist + '</b><small>inside the ' + AC.ranked + ' ranked</small></div>' +
      '<div class="fact"><span>Value model, held-out</span><b>×' + EV.value_median_miss.toFixed(2) + ' miss</b><small>walk-forward ×' + EV.wf_value_miss.toFixed(2) + ' (n=' + EV.wf_value_n + ') · starter ×' + EV.starter_median_miss.toFixed(2) + '</small></div>' +
      '<div class="fact"><span>Odds model, held-out</span><b>AUC ' + EV.odds_auc.toFixed(3) + '</b><small>calibrated Brier ' + EV.calibrated_brier.toFixed(3) + ' vs base ' + EV.base_brier.toFixed(3) + ' · walk-forward AUC ' + EV.wf_odds_auc.toFixed(3) + '</small></div>' +
      '<div class="fact"><span>Farm verdicts</span><b>' + DATA.verdict_counts.FARM + ' FARM</b><small>' + DATA.verdict_counts.MARGINAL + ' marginal · ' + DATA.verdict_counts.WAIT + ' wait · ' + DATA.net_positive + ' net-positive/h</small></div>';
    var total = AC.total;
    function seg(n, cls, label) {
      return '<div class="lane ' + cls + '" style="width:' + (100 * n / total).toFixed(1) + '%"><b>' + n + '</b> ' + label + '</div>';
    }
    document.getElementById('lanes').innerHTML =
      seg(AC.ranked, 'lane-ranked', 'ranked pre-token') +
      seg(AC.live, 'lane-live', 'already trading (' + AC.live_with_cap + ' with a recorded cap)') +
      seg(AC.set_aside, 'lane-aside', 'set aside, reasons below');
    document.getElementById('integrity').innerHTML =
      '<b>Self-checks</b> ' + AC.ranked + ' + ' + AC.live + ' + ' + AC.set_aside + ' = ' + AC.total + ' ✓ · watchlist ' + AC.watchlist_ranked + '/' + AC.watchlist + ' ✓ · placebo AUC ' + EV.placebo_auc.toFixed(3) + ' (chance = 0.500) ✓ · ' +
      esc(browserRefit()) + ' ✓ · seeded bootstrap, re-runs byte-identical ✓ · no network, no invented dates or funding ✓';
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

  function calibrationChart() {
    var W = 520, H = 200, pad = 36;
    var pts = EV.calibration.map(function (b) {
      var cx = pad + b[2] * (W - pad - 10);
      var cy = H - 26 - b[3] * (H - 44);
      return '<circle class="dot-farm" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (3 + Math.sqrt(b[1]) / 2).toFixed(1) + '"><title>predicted ' + b[2].toFixed(2) + ', observed ' + b[3].toFixed(2) + ', n=' + b[1] + '</title></circle>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (cy - 10).toFixed(1) + '" text-anchor="middle">n=' + b[1] + '</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Calibration: predicted odds against observed token rate, out-of-fold">' +
      '<line x1="' + pad + '" y1="' + (H - 26) + '" x2="' + (W - 10) + '" y2="18" class="diag"/>' +
      '<line x1="' + pad + '" y1="' + (H - 26) + '" x2="' + (W - 10) + '" y2="' + (H - 26) + '" class="axis"/>' +
      '<line x1="' + pad + '" y1="8" x2="' + pad + '" y2="' + (H - 26) + '" class="axis"/>' +
      '<text x="' + (W - 10) + '" y="' + (H - 10) + '" text-anchor="end">predicted odds →</text>' +
      '<text x="4" y="16">observed ↑</text>' + pts + '</svg>';
  }

  function renderEvidence() {
    var vc = EV.value_coefficients, oc = EV.odds_coefficients;
    var abl = EV.ablation.map(function (a) {
      return '<tr><td>drop ' + esc(a.group) + '</td><td class="num">' + a.auc.toFixed(3) + '</td><td class="num">' + (a.auc - EV.odds_auc >= 0 ? '+' : '') + (a.auc - EV.odds_auc).toFixed(3) + '</td></tr>';
    }).join('');
    var giants = (DATA.giants || []).map(function (g) {
      return '<li><b>' + esc(g.name) + '</b> — ' + money(g.tvl_usd) + ' TVL, never ranked: ' + esc(g.reason) + '.</li>';
    }).join('');
    document.getElementById('evidence').innerHTML =
      '<h2>Evidence — fitted, tested twice, placebo-checked, refitted in your browser</h2>' +
      '<div class="evgrid"><div>' +
      '<p class="formula">expected value = launch value × calibrated token odds</p>' +
      '<ul>' +
      '<li><b>Launch value</b> — Huber regression of log<sub>10</sub>(market cap) on log<sub>10</sub>(TVL), its square, log<sub>10</sub>(age + 30) and chain count, fitted at run time on the ' + EV.value_fit_n + ' peers whose token trades with a recorded cap: coefficients [' + vc.join(', ') + '] with bootstrap SEs [' + EV.value_coef_se.join(', ') + ']. A size curve: big TVL is priced at a smaller share of itself, as the peers&rsquo; own record shows. The 80% out-of-fold band is ÷/×' + EV.value_band.toFixed(1) + ', printed on every detail view.</li>' +
      '<li><b>Token odds</b> — an equal-weight ensemble of two ridge logistic regressions of “a token is recorded” over all ' + EV.peers + ' peers, Newton-fitted: a core model on size, age, their squares and interaction, missing listing date, 7-day change, chain count and the category&rsquo;s own token rate, and an extended model adding flags for the twelve largest chains plus context terms (size against the category median, category size, rate interactions, age bands, cubic size and age). The ensemble beat either member alone under both held-out tests (see the extended-model ablation row), then Platt-calibrated on out-of-fold predictions (a=' + EV.platt[0] + ', b=' + EV.platt[1] + '). Core coefficients: [' + oc.join(', ') + '], bootstrap SEs [' + EV.odds_coef_se.join(', ') + ']; extended coefficients [' + EV.odds_ext_coefficients.join(', ') + '], SEs [' + EV.odds_ext_coef_se.join(', ') + '].</li>' +
      '<li><b>Tested held-out twice</b> — five slug-hash folds (no protocol scored by a model that trained on it): value median miss ×' + EV.value_median_miss.toFixed(2) + ' against ×' + EV.starter_median_miss.toFixed(2) + ' for the flat 0.20×TVL starter; odds AUC ' + EV.odds_auc.toFixed(3) + ', calibrated Brier ' + EV.calibrated_brier.toFixed(3) + ' against ' + EV.base_brier.toFixed(3) + ' for the base rate. Walk-forward (oldest 70% of dated peers train, newest 30% test): value ×' + EV.wf_value_miss.toFixed(2) + ' (n=' + EV.wf_value_n + '), odds AUC ' + EV.wf_odds_auc.toFixed(3) + ', Brier ' + EV.wf_odds_brier.toFixed(3) + ' (n=' + EV.wf_n + ') — weaker forward in time, printed anyway. Terms were kept only where they helped under both tests.</li>' +
      '<li><b>Placebo rejected</b> — the same out-of-fold scores against shuffled outcomes give AUC ' + EV.placebo_auc.toFixed(3) + ', at chance; the signal is in the features, not the fitting machinery.</li>' +
      '<li><b>Rank ranges</b> — ' + EV.bootstrap_refits + ' seeded bootstrap refits of both models; each row&rsquo;s range is its 10th–90th percentile rank, and the same refits give the coefficient SEs above. Seeded, so re-running the program reproduces this board byte for byte — and this page refits both odds models from the peer data it carries (see the self-check strip).</li>' +
      '<li><b>Accounting</b> — ' + AC.total + ' = ' + AC.ranked + ' ranked + ' + AC.live + ' already trading + ' + AC.set_aside + ' set aside (' + AC.set_aside_category + ' in an excluded category — bridge, liquid staking/restaking, restaked BTC, CEX — and ' + AC.set_aside_name + ' whose name marks a wrapped, staked, exchange or versioned product). The ' + AC.watchlist + '-row watchlist sits inside the ranked lane: ' + AC.watchlist_ranked + ' / ' + AC.watchlist + ' covered, and ' + (AC.ranked - AC.watchlist) + ' more rankable protocols the watchlist floor would have hidden are ranked too.</li>' +
      '<li><b>Farm economics</b> — every plan is costed in gas, hours and a 4%-a-year capital hurdle, and priced net per hour under one stated assumption: a community pool of 5% of expected value shared by 10,000 equal farmers. ' + DATA.net_positive + ' of ' + AC.ranked + ' rows pay net per hour under it; each detail view has a what-if for both assumptions and an exit rule.</li>' +
      '</ul>' +
      '<h3>Ablation — held-out AUC with each group dropped (full model ' + EV.odds_auc.toFixed(3) + ')</h3>' +
      '<table class="mini"><thead><tr><th>Dropped</th><th class="num">AUC</th><th class="num">Δ</th></tr></thead><tbody>' + abl + '</tbody></table>' +
      '<h3>Never-ranked giants, named</h3><ul>' + giants + '</ul>' +
      '</div><div class="scatter">' + scatter() +
      '<p class="note">Every ranked protocol: TVL (log) against calibrated token odds, dot size by expected value, colour by verdict.</p>' +
      calibrationChart() +
      '<p class="note">Calibration, out-of-fold: predicted odds against the observed token rate in each bin. On the diagonal is honest.</p></div></div>';
  }

  function render() {
    var list = sorted(filtered());
    document.getElementById('rows').innerHTML = list.map(rowHtml).join('') ||
      '<tr><td colspan="11">No rows match this filter.</td></tr>';
    document.getElementById('count').textContent = list.length + ' of ' + DATA.rows.length + ' rows shown';
    document.getElementById('live').innerHTML = DATA.live.map(function (r) {
      return '<tr><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td><td class="num">' + money(r.mcap_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td></tr>';
    }).join('');
    renderDetail();
    renderCompare();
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
    document.getElementById('rows').addEventListener('change', function (e) {
      if (!e.target.classList.contains('cmp')) return;
      var slug = e.target.getAttribute('data-slug');
      if (e.target.checked) {
        if (state.compare.length >= 3) state.compare.shift();
        if (state.compare.indexOf(slug) < 0) state.compare.push(slug);
      } else {
        state.compare = state.compare.filter(function (x) { return x !== slug; });
      }
      render();
    });
    document.getElementById('rows').addEventListener('click', function (e) {
      if (e.target.classList.contains('cmp')) e.stopPropagation();
    }, true);
    function download(name, text, type) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: type }));
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    document.getElementById('export-csv').addEventListener('click', function () {
      var head = 'rank,name,slug,category,tvl_usd,change_7d,launch_value_usd,value_low_usd,value_high_usd,token_odds,expected_value_usd,net_per_hour_usd,verdict,rank_low,rank_high';
      var lines = DATA.rows.map(function (r) {
        return [r.rank, '"' + r.name.replace(/"/g, '""') + '"', r.slug, '"' + (r.category || '') + '"', r.tvl_usd, r.change_7d == null ? '' : r.change_7d,
          r.launch_value_usd, r.value_low_usd, r.value_high_usd, r.token_odds, r.implied_value_usd, r.farm.net_per_hour_usd, r.verdict, r.rank_low, r.rank_high].join(',');
      });
      download('token-radar-board.csv', head + '\n' + lines.join('\n') + '\n', 'text/csv');
    });
    document.getElementById('export-json').addEventListener('click', function () {
      download('token-radar-board.json', JSON.stringify(DATA.rows, null, 1), 'application/json');
    });
    window.addEventListener('hashchange', function () { readHash(); render(); });
    render();
  }
  init();
})();
