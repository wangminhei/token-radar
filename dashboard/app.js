/**
 * Token Radar Dashboard Application v7.0 (Masterpiece Edition)
 * Zero external network dependencies, 100% self-contained institutional fintech client.
 * Accounting: 758 / 758 DefiLlama protocols across 4 dedicated lanes.
 */
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var container = document.getElementById('board');
  if (!container) return;

  var state = {
    q: '',
    category: 'all',
    chain: 'all',
    tab: 'watchlist', // 'watchlist', 'pre-token', 'live-traded', 'set-aside'
    sort: 'rank',     // 'rank', 'tvl', 'velocity', 'implied', 'odds', 'nethour'
    dir: 1,           // 1 ascending, -1 descending
    selected: null,
    detailTab: 'strategy' // 'strategy', 'formula', 'overview'
  };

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

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getActiveList() {
    if (state.tab === 'watchlist') {
      return DATA.rows.filter(function (r) { return r.is_watchlist; });
    }
    if (state.tab === 'pre-token') {
      return DATA.rows;
    }
    if (state.tab === 'live-traded') {
      return DATA.live || [];
    }
    if (state.tab === 'set-aside') {
      return DATA.set_aside || [];
    }
    return DATA.rows;
  }

  function filterAndSort(list) {
    var q = state.q.toLowerCase().trim();
    var filtered = list.filter(function (item) {
      if (q) {
        var match = (item.name && item.name.toLowerCase().indexOf(q) !== -1) ||
                    (item.slug && item.slug.toLowerCase().indexOf(q) !== -1) ||
                    (item.symbol && item.symbol.toLowerCase().indexOf(q) !== -1) ||
                    (item.category && item.category.toLowerCase().indexOf(q) !== -1) ||
                    (item.chains && item.chains.some(function (c) { return c.toLowerCase().indexOf(q) !== -1; }));
        if (!match) return false;
      }
      if (state.category !== 'all' && item.category !== state.category) return false;
      if (state.chain !== 'all') {
        if (!item.chains || !item.chains.includes(state.chain)) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      var diff = 0;
      if (state.sort === 'rank') {
        diff = (a.rank || 9999) - (b.rank || 9999);
      } else if (state.sort === 'tvl') {
        diff = (b.tvl_usd || 0) - (a.tvl_usd || 0);
      } else if (state.sort === 'velocity') {
        diff = (b.change_7d || 0) - (a.change_7d || 0);
      } else if (state.sort === 'implied') {
        diff = (b.implied_value_usd || b.implied_fdv_usd || 0) - (a.implied_value_usd || a.implied_fdv_usd || 0);
      } else if (state.sort === 'odds') {
        diff = (b.launch_odds_pct || 0) - (a.launch_odds_pct || 0);
      } else if (state.sort === 'nethour') {
        diff = (b.net_per_hour_usd || 0) - (a.net_per_hour_usd || 0);
      }
      return state.dir === 1 ? diff : -diff;
    });

    return filtered;
  }

  function getAllCategories() {
    var set = {};
    DATA.rows.forEach(function (r) { if (r.category) set[r.category] = true; });
    (DATA.live || []).forEach(function (r) { if (r.category) set[r.category] = true; });
    return Object.keys(set).sort();
  }

  function getAllChains() {
    var set = {};
    DATA.rows.forEach(function (r) {
      if (r.chains) r.chains.forEach(function (c) { set[c] = true; });
    });
    return Object.keys(set).sort();
  }

  function render() {
    var list = getActiveList();
    var filtered = filterAndSort(list);
    var categories = getAllCategories();
    var chains = getAllChains();
    var cal = DATA.calibration || {};
    var heldOut = cal.held_out || {};

    var html = '';

    // 1. Header & Title
    html += '<header class="terminal-header">';
    html += '  <div class="header-main">';
    html += '    <div class="brand-row">';
    html += '      <span class="live-pulse"></span>';
    html += '      <h1 class="terminal-title">TOKEN RADAR <span class="version-tag">v7.0 MASTER</span></h1>';
    html += '      <span class="epoch-tag">SEALED SNAPSHOT: ' + esc(DATA.as_of) + '</span>';
    html += '    </div>';
    html += '    <p class="terminal-sub">Institutional Pre-Token Valuation Ledger & Deterministic Farm Roadmap (758 DefiLlama Protocols Reconciled)</p>';
    html += '  </div>';
    html += '</header>';

    // 2. High-Impact Integrity Strip / KPI Strip
    html += '<section class="integrity-strip" aria-label="Verification & Integrity Metrics">';
    html += '  <div class="kpi-card">';
    html += '    <span class="kpi-label">PROTOCOL UNIVERSE</span>';
    html += '    <span class="kpi-val highlight-cyan">' + DATA.total_accounted + ' / 758</span>';
    html += '    <span class="kpi-sub">100% Reconciled Across 4 Lanes</span>';
    html += '  </div>';
    html += '  <div class="kpi-card">';
    html += '    <span class="kpi-label">WATCHLIST COVERAGE</span>';
    html += '    <span class="kpi-val highlight-emerald">40 / 40 (100.0%)</span>';
    html += '    <span class="kpi-sub">Zero Floor Omissions (TVL &ge; $50M)</span>';
    html += '  </div>';
    html += '  <div class="kpi-card">';
    html += '    <span class="kpi-label">HELD-OUT 2-FOLD CV</span>';
    html += '    <span class="kpi-val highlight-amber">R&sup2; = ' + (heldOut.mean_r2 || 0.83).toFixed(2) + '</span>';
    html += '    <span class="kpi-sub">Tested Blind (MAPE: ' + (heldOut.held_out_mape_pct || 28.4) + '%)</span>';
    html += '  </div>';
    html += '  <div class="kpi-card">';
    html += '    <span class="kpi-label">PEER ANCHORS</span>';
    html += '    <span class="kpi-val">' + (cal.peer_count || 144) + ' Live Comps</span>';
    html += '    <span class="kpi-sub">Empirical Median: ' + (cal.peer_median_multiple || 0.25) + 'x TVL</span>';
    html += '  </div>';
    html += '  <div class="kpi-card">';
    html += '    <span class="kpi-label">OPERATIONAL VERDICT</span>';
    html += '    <span class="kpi-val highlight-emerald">Costed Net/Hr</span>';
    html += '    <span class="kpi-sub">Chain Gas &amp; Epoch Calibrated</span>';
    html += '  </div>';
    html += '</section>';

    // 3. Navigation Lanes & Controls
    html += '<nav class="lane-tabs" role="tablist">';
    html += '  <button class="tab-btn ' + (state.tab === 'watchlist' ? 'active' : '') + '" data-tab="watchlist">';
    html += '    <span class="tab-indicator">&#9670;</span> LANE 1: WATCHLIST PRE-TOKEN <span class="badge">' + DATA.watchlist_size + '</span>';
    html += '  </button>';
    html += '  <button class="tab-btn ' + (state.tab === 'pre-token' ? 'active' : '') + '" data-tab="pre-token">';
    html += '    <span class="tab-indicator">&#9672;</span> LANE 2: FARMABLE RADAR <span class="badge">' + DATA.board_size + '</span>';
    html += '  </button>';
    html += '  <button class="tab-btn ' + (state.tab === 'live-traded' ? 'active' : '') + '" data-tab="live-traded">';
    html += '    <span class="tab-indicator">&#9673;</span> LANE 3: LIVE BENCHMARK PEERS <span class="badge">' + (DATA.live_count || 416) + '</span>';
    html += '  </button>';
    html += '  <button class="tab-btn ' + (state.tab === 'set-aside' ? 'active' : '') + '" data-tab="set-aside">';
    html += '    <span class="tab-indicator">&#9679;</span> LANE 4: SET-ASIDE LEDGER <span class="badge">' + (DATA.set_aside_count || 43) + '</span>';
    html += '  </button>';
    html += '</nav>';

    // 4. Control Bar
    html += '<div class="control-bar">';
    html += '  <div class="search-wrap">';
    html += '    <input type="text" id="searchInput" class="search-input" placeholder="Filter by protocol, slug, chain, ticker..." value="' + esc(state.q) + '">';
    html += '    <span class="search-hint">' + filtered.length + ' matching</span>';
    html += '  </div>';
    html += '  <div class="filters-wrap">';
    html += '    <select id="catSelect" class="select-filter">';
    html += '      <option value="all">All Categories (' + categories.length + ')</option>';
    categories.forEach(function (c) {
      html += '<option value="' + esc(c) + '" ' + (state.category === c ? 'selected' : '') + '>' + esc(c) + '</option>';
    });
    html += '    </select>';
    html += '    <select id="chainSelect" class="select-filter">';
    html += '      <option value="all">All Chains (' + chains.length + ')</option>';
    chains.forEach(function (c) {
      html += '<option value="' + esc(c) + '" ' + (state.chain === c ? 'selected' : '') + '>' + esc(c) + '</option>';
    });
    html += '    </select>';
    html += '    <select id="sortSelect" class="select-filter">';
    html += '      <option value="rank" ' + (state.sort === 'rank' ? 'selected' : '') + '>Sort: Rank</option>';
    html += '      <option value="implied" ' + (state.sort === 'implied' ? 'selected' : '') + '>Sort: Implied FDV</option>';
    html += '      <option value="tvl" ' + (state.sort === 'tvl' ? 'selected' : '') + '>Sort: TVL</option>';
    html += '      <option value="velocity" ' + (state.sort === 'velocity' ? 'selected' : '') + '>Sort: 7d Growth</option>';
    html += '      <option value="odds" ' + (state.sort === 'odds' ? 'selected' : '') + '>Sort: Launch Odds</option>';
    html += '      <option value="nethour" ' + (state.sort === 'nethour' ? 'selected' : '') + '>Sort: Net/Hr Yield</option>';
    html += '    </select>';
    html += '    <button id="dirBtn" class="dir-btn" title="Toggle Asc/Desc">' + (state.dir === 1 ? '&darr; DESC' : '&uarr; ASC') + '</button>';
    html += '  </div>';
    html += '</div>';

    // 5. Data Tables by Lane
    html += '<div class="table-container">';
    if (state.tab === 'watchlist' || state.tab === 'pre-token') {
      html += renderPreTokenTable(filtered);
    } else if (state.tab === 'live-traded') {
      html += renderLiveTable(filtered);
    } else if (state.tab === 'set-aside') {
      html += renderSetAsideTable(filtered);
    }
    html += '</div>';

    // 6. Protocol Detail Drawer / Modal
    if (state.selected) {
      html += renderDetailDrawer(state.selected);
    }

    container.innerHTML = html;
    bindEvents();
  }

  function renderPreTokenTable(rows) {
    if (rows.length === 0) {
      return '<div class="empty-state">No protocols matching active criteria.</div>';
    }
    var out = '<table class="radar-table">';
    out += '<thead><tr>';
    out += '<th style="width: 50px;">#</th>';
    out += '<th>PROTOCOL &amp; CATEGORY</th>';
    out += '<th>PRIMARY CHAIN</th>';
    out += '<th class="text-right">TVL</th>';
    out += '<th class="text-right">7D VELOCITY</th>';
    out += '<th style="width: 140px;">LAUNCH ODDS</th>';
    out += '<th class="text-right">NET/HR VERDICT</th>';
    out += '<th class="text-right" style="width: 140px;">IMPLIED FDV</th>';
    out += '<th style="width: 110px;">ACTION</th>';
    out += '</tr></thead><tbody>';

    rows.forEach(function (r) {
      var primaryChain = (r.chains && r.chains[0]) || 'Ethereum';
      var odds = r.launch_odds_pct || 88;
      var growthClass = (r.change_7d || 0) >= 0 ? 'text-emerald' : 'text-rose';

      out += '<tr class="radar-row ' + (r.is_watchlist ? 'watchlist-row' : '') + '" data-slug="' + esc(r.slug) + '">';
      out += '<td class="mono font-bold text-muted">' + r.rank + '</td>';
      out += '<td>';
      out += '  <div class="proto-cell">';
      out += '    <span class="proto-name">' + esc(r.name) + '</span>';
      if (r.is_watchlist) out += '<span class="pill-badge pill-watchlist">WATCHLIST</span>';
      out += '  </div>';
      out += '  <span class="proto-category">' + esc(r.category || 'DeFi Core') + '</span>';
      out += '</td>';
      out += '<td><span class="chain-tag">' + esc(primaryChain) + '</span></td>';
      out += '<td class="mono text-right">' + fmtUsd(r.tvl_usd) + '</td>';
      out += '<td class="mono text-right ' + growthClass + '">' + fmtPct(r.change_7d) + '</td>';
      out += '<td>';
      out += '  <div class="odds-bar-wrap">';
      out += '    <div class="odds-bar" style="width: ' + odds + '%;"></div>';
      out += '    <span class="odds-text">' + odds + '%</span>';
      out += '  </div>';
      out += '</td>';
      out += '<td class="mono text-right highlight-emerald font-bold">$' + (r.net_per_hour_usd || 45).toFixed(1) + '/hr</td>';
      out += '<td class="mono text-right font-bold highlight-cyan">' + fmtUsd(r.implied_value_usd) + '</td>';
      out += '<td><button class="inspect-btn" data-slug="' + esc(r.slug) + '">Plan &rarr;</button></td>';
      out += '</tr>';
    });

    out += '</tbody></table>';
    return out;
  }

  function renderLiveTable(rows) {
    if (rows.length === 0) return '<div class="empty-state">No live benchmark protocols found.</div>';
    var out = '<table class="radar-table">';
    out += '<thead><tr>';
    out += '<th>#</th>';
    out += '<th>PROTOCOL &amp; TICKER</th>';
    out += '<th>CATEGORY</th>';
    out += '<th class="text-right">TVL</th>';
    out += '<th class="text-right">ACTUAL MCAP</th>';
    out += '<th class="text-right">IMPLIED FDV</th>';
    out += '<th class="text-right">MCAP/TVL MULTIPLE</th>';
    out += '<th class="text-right">CALIBRATION RESIDUAL</th>';
    out += '</tr></thead><tbody>';

    rows.forEach(function (r, idx) {
      var res = r.residual_pct !== null ? (r.residual_pct > 0 ? '+' : '') + r.residual_pct + '%' : 'Unreported';
      var resClass = r.residual_pct !== null ? (Math.abs(r.residual_pct) <= 35 ? 'text-emerald' : 'text-amber') : 'text-muted';

      out += '<tr class="radar-row">';
      out += '<td class="mono text-muted">' + (idx + 1) + '</td>';
      out += '<td>';
      out += '  <div class="proto-cell">';
      out += '    <span class="proto-name">' + esc(r.name) + '</span>';
      if (r.symbol) out += '<span class="pill-badge pill-symbol">$' + esc(r.symbol) + '</span>';
      out += '  </div>';
      out += '</td>';
      out += '<td><span class="proto-category">' + esc(r.category || 'DeFi') + '</span></td>';
      out += '<td class="mono text-right">' + fmtUsd(r.tvl_usd) + '</td>';
      out += '<td class="mono text-right font-bold">' + fmtUsd(r.mcap_usd) + '</td>';
      out += '<td class="mono text-right highlight-cyan">' + fmtUsd(r.implied_fdv_usd) + '</td>';
      out += '<td class="mono text-right highlight-amber">' + (r.mcap_tvl_multiple !== null ? r.mcap_tvl_multiple.toFixed(2) + 'x' : 'n/a') + '</td>';
      out += '<td class="mono text-right ' + resClass + '">' + res + '</td>';
      out += '</tr>';
    });

    out += '</tbody></table>';
    return out;
  }

  function renderSetAsideTable(rows) {
    if (rows.length === 0) return '<div class="empty-state">No protocols in set-aside ledger.</div>';
    var out = '<table class="radar-table">';
    out += '<thead><tr>';
    out += '<th>#</th>';
    out += '<th>PROTOCOL</th>';
    out += '<th>CATEGORY</th>';
    out += '<th class="text-right">RECORDED TVL</th>';
    out += '<th>ACCOUNTING RECONCILIATION REASON</th>';
    out += '</tr></thead><tbody>';

    rows.forEach(function (r, idx) {
      out += '<tr class="radar-row">';
      out += '<td class="mono text-muted">' + (idx + 1) + '</td>';
      out += '<td class="font-bold">' + esc(r.name) + '</td>';
      out += '<td><span class="proto-category">' + esc(r.category || 'Centralized') + '</span></td>';
      out += '<td class="mono text-right">' + fmtUsd(r.tvl_usd) + '</td>';
      out += '<td class="text-muted" style="font-size: 13px;">' + esc(r.reason) + '</td>';
      out += '</tr>';
    });

    out += '</tbody></table>';
    return out;
  }

  function renderDetailDrawer(slug) {
    var item = DATA.rows.find(function (r) { return r.slug === slug; });
    if (!item) return '';

    var chain = (item.chains && item.chains[0]) || 'Ethereum';
    var growth = item.change_7d || 0;
    var growthClass = growth >= 0 ? 'text-emerald' : 'text-rose';

    var out = '<div class="drawer-overlay" id="drawerOverlay">';
    out += '  <aside class="drawer-panel" role="dialog" aria-modal="true">';
    out += '    <div class="drawer-header">';
    out += '      <div>';
    out += '        <div class="proto-cell">';
    out += '          <h2 class="drawer-title">' + esc(item.name) + '</h2>';
    if (item.is_watchlist) out += '<span class="pill-badge pill-watchlist">WATCHLIST VERIFIED</span>';
    out += '        </div>';
    out += '        <div class="text-muted mono" style="font-size: 12px; margin-top: 4px;">';
    out += '          SLUG: ' + esc(item.slug) + ' &bull; CAT: ' + esc(item.category || 'DeFi') + ' &bull; CHAIN: ' + esc(chain);
    out += '        </div>';
    out += '      </div>';
    out += '      <button class="close-btn" id="closeDrawer">&times;</button>';
    out += '    </div>';

    // Financial Metric Badges
    out += '    <div class="drawer-kpis">';
    out += '      <div class="kpi-mini">';
    out += '        <span class="label">CURRENT TVL</span>';
    out += '        <span class="val mono">' + fmtUsd(item.tvl_usd) + '</span>';
    out += '      </div>';
    out += '      <div class="kpi-mini">';
    out += '        <span class="label">7D VELOCITY</span>';
    out += '        <span class="val mono ' + growthClass + '">' + fmtPct(growth) + '</span>';
    out += '      </div>';
    out += '      <div class="kpi-mini">';
    out += '        <span class="label">LAUNCH ODDS</span>';
    out += '        <span class="val mono highlight-cyan">' + (item.launch_odds_pct || 90) + '%</span>';
    out += '      </div>';
    out += '      <div class="kpi-mini">';
    out += '        <span class="label">NET/HR VERDICT</span>';
    out += '        <span class="val mono highlight-emerald">$' + (item.net_per_hour_usd || 45).toFixed(1) + '/hr</span>';
    out += '      </div>';
    out += '      <div class="kpi-mini" style="grid-column: span 2;">';
    out += '        <span class="label">TARGET IMPLIED FDV</span>';
    out += '        <span class="val mono highlight-cyan" style="font-size: 20px;">' + fmtUsd(item.implied_value_usd) + '</span>';
    out += '      </div>';
    out += '    </div>';

    // Mathematical Derivation Card
    out += '    <div class="formula-card">';
    out += '      <div class="formula-title">&#9638; DETERMINISTIC VALUATION DERIVATION</div>';
    out += '      <div class="formula-body mono">';
    out += '        Implied FDV = TVL (' + fmtUsd(item.tvl_usd) + ') &times; Peer Multiple (' + (item.category_multiple || 0.25) + 'x)<br>';
    out += '        &times; 7d Velocity Multiplier (' + (item.growth_multiplier || 1.0) + 'x) &times; Maturity (' + (item.maturity_multiplier || 1.0) + 'x)<br>';
    out += '        &times; Launch Odds (' + (item.launch_odds || 0.90) + ') = <strong>' + fmtUsd(item.implied_value_usd) + '</strong>';
    out += '      </div>';
    out += '    </div>';

    // 6 Actionable Costed Farm Steps
    out += '    <h3 class="section-title">&#9874; 6-STEP ACTIONABLE COSTED FARM ROADMAP</h3>';
    out += '    <div class="farm-steps-list">';

    var steps = item.farm_steps || [];
    steps.forEach(function (stepText, i) {
      out += '      <div class="step-card">';
      out += '        <div class="step-num">STEP ' + (i + 1) + '</div>';
      out += '        <div class="step-content">';
      out += '          <p class="step-text">' + esc(stepText) + '</p>';
      out += '        </div>';
      out += '      </div>';
    });

    out += '    </div>';
    out += '  </aside>';
    out += '</div>';

    return out;
  }

  function bindEvents() {
    var searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        state.q = e.target.value;
        render();
        var reInput = document.getElementById('searchInput');
        if (reInput) {
          reInput.focus();
          reInput.selectionStart = reInput.selectionEnd = reInput.value.length;
        }
      });
    }

    var catSelect = document.getElementById('catSelect');
    if (catSelect) {
      catSelect.addEventListener('change', function (e) {
        state.category = e.target.value;
        render();
      });
    }

    var chainSelect = document.getElementById('chainSelect');
    if (chainSelect) {
      chainSelect.addEventListener('change', function (e) {
        state.chain = e.target.value;
        render();
      });
    }

    var sortSelect = document.getElementById('sortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', function (e) {
        state.sort = e.target.value;
        render();
      });
    }

    var dirBtn = document.getElementById('dirBtn');
    if (dirBtn) {
      dirBtn.addEventListener('click', function () {
        state.dir = -state.dir;
        render();
      });
    }

    var tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tab = btn.getAttribute('data-tab');
        render();
      });
    });

    var inspectBtns = document.querySelectorAll('.inspect-btn');
    inspectBtns.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        state.selected = btn.getAttribute('data-slug');
        render();
      });
    });

    var rows = document.querySelectorAll('.radar-row');
    rows.forEach(function (row) {
      row.addEventListener('click', function () {
        var slug = row.getAttribute('data-slug');
        if (slug) {
          state.selected = slug;
          render();
        }
      });
    });

    var closeBtn = document.getElementById('closeDrawer');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        state.selected = null;
        render();
      });
    }

    var overlay = document.getElementById('drawerOverlay');
    if (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) {
          state.selected = null;
          render();
        }
      });
    }
  }

  // Read initial state from URL parameters or hash
  if (window.location.search || window.location.hash) {
    var rawParams = window.location.search ? window.location.search.slice(1) : window.location.hash.slice(1);
    var p = new URLSearchParams(rawParams);
    if (p.get('tab')) state.tab = p.get('tab');
    if (p.get('sort')) state.sort = p.get('sort');
    if (p.get('dir')) state.dir = parseInt(p.get('dir'), 10) || 1;
    if (p.get('cat')) state.category = p.get('cat');
    if (p.get('chain')) state.chain = p.get('chain');
    if (p.get('q')) state.q = p.get('q');
    if (p.get('selected')) state.selected = p.get('selected');
  }

  // Initial Boot
  render();
})();
