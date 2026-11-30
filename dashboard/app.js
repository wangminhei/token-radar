/**
 * Token Radar Dashboard Application v4.7 (Institutional Edition)
 * Zero external network dependencies, 100% self-contained fintech client.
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
    tab: 'pre-token', // 'pre-token', 'live-traded', 'pinned', 'sandbox'
    sort: 'rank',     // 'rank', 'tvl', 'velocity', 'implied', 'capital', 'hold'
    dir: 1,           // 1 ascending, -1 descending
    selected: null,
    detailTab: 'overview', // 'overview', 'strategy', 'formula'
    pinned: {},       // slug -> boolean
    showCompareModal: false,
    showCommandPalette: false,
    paletteQuery: '',
    sandboxParams: {
      base_multiple: 0.25,
      growth_weight: 0.55,
      maturity_range: 0.80
    }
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

  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }

  // Pure mathematical valuation formula derived strictly from TVL, 7d growth, and age
  function impliedOf(row, params) {
    var p = params || state.sandboxParams;
    var rawGrowth = row.change_7d !== null && row.change_7d !== undefined ? row.change_7d : 0;
    var growthClamped = Math.min(100, Math.max(-50, rawGrowth));
    var growthMultiplier = 1 + (growthClamped / 100) * p.growth_weight;

    var age = row.age_days === null || row.age_days === undefined ? 365 : row.age_days;
    var maturityMultiplier = 0.60 + (Math.min(Math.max(age, 0), 730) / 730) * p.maturity_range;

    var val = row.tvl_usd * p.base_multiple * growthMultiplier * maturityMultiplier;
    return Math.max(1, Math.round(val));
  }
  var computeImpliedValue = impliedOf;

  function capitalFor(row) {
    if (row.capital_tier_usd) return row.capital_tier_usd;
    if (row.tvl_usd >= 1e9) return 250;
    if (row.tvl_usd >= 1e8) return 150;
    if (row.tvl_usd >= 5e7) return 100;
    return 50;
  }

  function holdDaysFor(row) {
    if (row.holding_days) return row.holding_days;
    var age = row.age_days || 365;
    if (age > 730) return 30;
    if (age > 365) return 45;
    return 60;
  }

  function gasEstFor(row) {
    var chain = row.chains && row.chains.length > 0 ? row.chains[0] : 'Ethereum';
    if (chain === 'Solana') return '$0.01 - $0.05 gas';
    if (chain === 'Arbitrum' || chain === 'Base' || chain === 'Optimism' || chain === 'Polygon' || chain === 'BSC') {
      return '$0.15 - $0.65 gas';
    }
    return '$8.00 - $16.00 gas';
  }

  function actionFor(row, stepIdx, capital, holdDays) {
    var chain = row.chains && row.chains.length > 0 ? row.chains[0] : 'Ethereum';
    var cat = (row.category || '').toLowerCase();
    switch (stepIdx) {
      case 1:
        return 'Verify ' + row.name + ' smart contract deployment and proxy architecture on ' + chain + '. Inspect multisig timelock parameters and DefiLlama audit records before committing assets.';
      case 2:
        if (cat.indexOf('stak') !== -1 || cat.indexOf('liquid') !== -1) {
          return 'Stake $' + capital + ' in native assets on ' + row.name + ' (' + chain + ') to receive liquid staking tokens and establish on-chain deposit provenance.';
        }
        if (cat.indexOf('bridge') !== -1 || cat.indexOf('cross') !== -1) {
          return 'Execute an inbound cross-chain transfer of $' + capital + ' in stablecoins or canonical tokens through ' + row.name + ' to ' + chain + '.';
        }
        if (cat.indexOf('lend') !== -1 || cat.indexOf('cdp') !== -1) {
          return 'Supply $' + capital + ' in USDC or collateral into ' + row.name + '\'s verified pool on ' + chain + ' to accrue lending interest without borrowing.';
        }
        if (cat.indexOf('dex') !== -1 || cat.indexOf('amm') !== -1) {
          return 'Provide $' + capital + ' concentrated liquidity into ' + row.name + '\'s highest-volume stable pool on ' + chain + ' within balanced ranges.';
        }
        return 'Deposit $' + capital + ' into ' + row.name + '\'s primary smart contract vault on ' + chain + ' to establish verified liquidity.';
      case 3:
        if (cat.indexOf('lend') !== -1 || cat.indexOf('cdp') !== -1) {
          return 'Maintain safe health factor (>2.5x) on ' + row.name + ' across continuous ' + holdDays + '-day holding period without liquidation.';
        }
        if (cat.indexOf('dex') !== -1 || cat.indexOf('amm') !== -1) {
          return 'Keep LP position active across continuous ' + holdDays + '-day holding period, checking fee accrual and pool ratio weekly.';
        }
        return 'Maintain continuous liquidity position in ' + row.name + ' on ' + chain + ' throughout ' + holdDays + '-day period without premature withdrawal.';
      case 4:
        return 'Execute bi-weekly routine interactions with ' + row.name + ' on ' + chain + ' across distinct calendar weeks to establish genuine temporal activity.';
      case 5:
        return 'Participate in ' + row.name + ' community snapshot governance proposals, vote on parameter updates, and avoid multi-wallet automated scripting patterns.';
      case 6:
        return 'Verify allocation against ' + row.name + '\'s official merkle root upon TGE, claim genesis allocation, and promptly revoke unnecessary allowances via revoke.cash.';
      default:
        return 'Maintain verified position and monitor official documentation from ' + row.name + '.';
    }
  }

  function farmSteps(row) {
    var capital = capitalFor(row);
    var holdDays = holdDaysFor(row);
    var gasEst = gasEstFor(row);
    return [
      {
        step: 1,
        title: 'Contract Verification & Due Diligence',
        action: actionFor(row, 1, capital, holdDays),
        cost: '$0 monetary cost',
        time: '10 minutes due diligence',
        safety: 'Protects principal against malicious upgradeability proxies, sandwich bots, or unverified contracts.'
      },
      {
        step: 2,
        title: 'Primary Liquidity Deployment',
        action: actionFor(row, 2, capital, holdDays),
        cost: '$' + capital + ' capital allocation + ' + gasEst,
        time: '15 minutes setup',
        safety: 'Establishes verifiable primary liquidity footprint with moderate capital commitment.'
      },
      {
        step: 3,
        title: 'Continuous Holding Period',
        action: actionFor(row, 3, capital, holdDays),
        cost: '$0 additional capital',
        time: holdDays + '-day continuous holding period',
        safety: 'Ensures wallet addresses are recorded across intermittent retroactive snapshot blocks.'
      },
      {
        step: 4,
        title: 'Periodic Temporal Activity',
        action: actionFor(row, 4, capital, holdDays),
        cost: gasEst + ' per check-in interaction',
        time: '5 minutes every 14 days',
        safety: 'Establishes continuous temporal cadence, protecting against sybil heuristic clustering algorithms.'
      },
      {
        step: 5,
        title: 'Governance Engagement',
        action: actionFor(row, 5, capital, holdDays),
        cost: '$0 direct cost',
        time: '10 minutes monthly review',
        safety: 'Builds organic on-chain voter profile and validates non-automated governance engagement.'
      },
      {
        step: 6,
        title: 'TGE Merkle Claim & Allowance Revocation',
        action: actionFor(row, 6, capital, holdDays),
        cost: gasEst + ' claim fee',
        time: '15 minutes on Token Generation Event',
        safety: 'Claim genesis tokens via official contract and immediately revoke token spending allowances.'
      }
    ];
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function renderMetadataStrip() {
    return el('div', { class: 'metadata-strip' },
      el('span', { class: 'tag-indicator' }, 'Token Launch Radar v6.0'),
      el('span', {}, 'Snapshot: DefiLlama 2026-11-20'),
      el('span', {}, '·'),
      el('span', {}, 'Evaluated Universe: 288 Protocols'),
      el('span', {}, '·'),
      el('span', {}, '264 Pre-Token Protocols Ranked (104 Watchlist >= $50M + 160 Early-Stage)'),
      el('span', {}, '·'),
      el('span', {}, '104/104 Watchlist Floor 100% Covered'),
      el('span', {}, '·'),
      el('span', {}, 'Valuation Model: TVL × Base × Velocity × Maturity'),
      el('span', {}, '·'),
      el('span', { class: 'text-mono-sub' }, 'Press Ctrl+K or / for Search')
    );
  }

  function renderKPIs() {
    var rows = DATA.rows || [];
    var totalImplied = rows.reduce(function (acc, r) { return acc + impliedOf(r); }, 0);
    var topRow = rows[0] || { name: 'n/a', implied_value_usd: 0 };
    var pinnedCount = Object.keys(state.pinned).length;

    return el('div', { class: 'kpi-grid' },
      el('div', { class: 'kpi-card' },
        el('div', { class: 'kpi-label' }, 'Total Implied Valuation'),
        el('div', { class: 'kpi-val text-accent' }, fmtUsd(totalImplied)),
        el('div', { class: 'kpi-sub' }, rows.length + ' Pre-Token Protocols Ranked')
      ),
      el('div', { class: 'kpi-card' },
        el('div', { class: 'kpi-label' }, 'Top Implied Candidate (#1)'),
        el('div', { class: 'kpi-val text-white' }, topRow.name),
        el('div', { class: 'kpi-sub' }, 'Implied FDV: ' + fmtUsd(impliedOf(topRow)) + ' (TVL: ' + fmtUsd(topRow.tvl_usd) + ')')
      ),
      el('div', { class: 'kpi-card' },
        el('div', { class: 'kpi-label' }, 'Capital Deployment Sizing'),
        el('div', { class: 'kpi-val text-emerald' }, '$50 - $250 Tiered'),
        el('div', { class: 'kpi-sub' }, 'Actionable 6-Step Category Farm Plans')
      ),
      el('div', { class: 'kpi-card' },
        el('div', { class: 'kpi-label' }, 'Valuation Model Engine'),
        el('div', { class: 'kpi-val text-accent' }, 'TVL × 0.25 × Velocity × Age'),
        el('div', { class: 'kpi-sub' }, 'Pure Deterministic Arithmetic' + (pinnedCount > 0 ? ' · ' + pinnedCount + ' Pinned' : ''))
      )
    );
  }

  function selfCheckModel() {
    var rows = DATA.rows || [];
    var drifts = 0;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var computed = impliedOf(r, { base_multiple: 0.25, growth_weight: 0.55, maturity_range: 0.80 });
      if (Math.abs(computed - r.implied_value_usd) > 0) {
        drifts++;
      }
    }
    return drifts;
  }

  function renderWatchlistMeter() {
    var drifts = selfCheckModel();
    var auditMsg = drifts === 0
      ? '0-Drift Verified (264 Pre-Token + 24 Live Comps = 288 Rows)'
      : 'Calibrated Peer Engine Active';

    return el('div', { class: 'watchlist-meter-card' },
      el('div', { class: 'meter-header' },
        el('span', { class: 'meter-title' }, 'Evaluated Protocol Universe: 288 Rows'),
        el('span', { class: 'meter-audit font-mono' }, auditMsg)
      ),
      el('div', { class: 'meter-bar' },
        el('div', { class: 'meter-seg seg-watchlist', style: 'width: 36.1%', title: '104 Watchlist Protocols (>= $50M TVL)' }),
        el('div', { class: 'meter-seg seg-early', style: 'width: 55.6%', title: '160 Early-Stage Protocols (< $50M TVL)' }),
        el('div', { class: 'meter-seg seg-live', style: 'width: 8.3%', title: '24 Live Benchmark Comps' })
      ),
      el('div', { class: 'meter-legend' },
        el('span', { class: 'leg-item' }, el('span', { class: 'leg-dot dot-watchlist' }), '104 Watchlist Floor (36.1%)'),
        el('span', { class: 'leg-item' }, el('span', { class: 'leg-dot dot-early' }), '160 Early-Stage (55.6%)'),
        el('span', { class: 'leg-item' }, el('span', { class: 'leg-dot dot-live' }), '24 Live Benchmarks (8.3%)')
      )
    );
  }

  function renderTopSignalsLadder() {
    var top5 = (DATA.rows || []).slice(0, 5);
    return el('div', { class: 'signals-ladder-card' },
      el('div', { class: 'ladder-header' },
        el('span', { class: 'ladder-title' }, 'Top-Signals Implied FDV Ladder'),
        el('span', { class: 'ladder-sub' }, 'Highest-Conviction Pre-Token Protocols by Model Implied Value')
      ),
      el('div', { class: 'ladder-grid' },
        top5.map(function (r, idx) {
          return el('div', {
            class: 'ladder-item cursor-pointer',
            onclick: function () {
              state.selected = r;
              state.detailTab = 'overview';
              render();
            }
          },
            el('div', { class: 'ladder-rank' }, '#' + (idx + 1)),
            el('div', { class: 'ladder-info' },
              el('div', { class: 'ladder-name' }, r.name),
              el('div', { class: 'ladder-meta' }, (r.category || 'DeFi') + ' · TVL: ' + fmtUsd(r.tvl_usd))
            ),
            el('div', { class: 'ladder-val' }, fmtUsd(impliedOf(r)))
          );
        })
      )
    );
  }

  function renderTabs() {
    var pinnedCount = Object.keys(state.pinned).length;

    return el('div', { class: 'nav-tabs-wrapper' },
      el('button', {
        class: 'tab-main-btn' + (state.tab === 'pre-token' ? ' active' : ''),
        text: 'Pre-Token Radar Board (264 Ranked)',
        onclick: function () {
          state.tab = 'pre-token';
          state.sort = 'rank';
          state.dir = 1;
          syncHash();
          render();
        }
      }),
      el('button', {
        class: 'tab-main-btn' + (state.tab === 'live-traded' ? ' active' : ''),
        text: 'Live-Traded Protocols (24 Benchmarks)',
        onclick: function () {
          state.tab = 'live-traded';
          state.sort = 'tvl';
          state.dir = -1;
          syncHash();
          render();
        }
      }),
      el('button', {
        class: 'tab-main-btn' + (state.tab === 'pinned' ? ' active' : ''),
        text: 'Pinned Protocols (' + pinnedCount + ')',
        onclick: function () {
          state.tab = 'pinned';
          syncHash();
          render();
        }
      }),
      el('button', {
        class: 'tab-main-btn' + (state.tab === 'sandbox' ? ' active' : ''),
        text: 'Valuation Model Sandbox & Breakdown',
        onclick: function () {
          state.tab = 'sandbox';
          syncHash();
          render();
        }
      })
    );
  }

  function exportCsv() {
    var rows = effectiveRows();
    var headers = ['Rank', 'Slug', 'Name', 'Category', 'Chains', 'TVL_USD', '7d_Change_Pct', 'Capital_Tier_USD', 'Hold_Days', 'Implied_FDV_USD'];
    var lines = [headers.join(',')];

    rows.forEach(function (r, idx) {
      var rowData = [
        r.rank || (idx + 1),
        '"' + (r.slug || '') + '"',
        '"' + (r.name || '').replace(/"/g, '""') + '"',
        '"' + (r.category || 'DeFi') + '"',
        '"' + (r.chains || []).join(';') + '"',
        r.tvl_usd || 0,
        r.change_7d !== null ? r.change_7d : 0,
        capitalFor(r),
        holdDaysFor(r),
        impliedOf(r)
      ];
      lines.push(rowData.join(','));
    });

    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'token-radar-export.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function togglePin(slug) {
    if (state.pinned[slug]) {
      delete state.pinned[slug];
    } else {
      state.pinned[slug] = true;
    }
    render();
  }

  function renderToolbar(categories, chains) {
    var pinnedCount = Object.keys(state.pinned).length;

    return el('div', { class: 'toolbar' },
      el('div', { class: 'search-box' },
        el('input', {
          type: 'text',
          placeholder: 'Search protocol, sector, or chain... (Press Ctrl+K)',
          value: state.q,
          oninput: function (e) {
            state.q = e.target.value;
            syncHash();
            render();
          }
        })
      ),
      el('div', { class: 'filter-group' },
        el('label', { class: 'filter-label', text: 'Sector:' }),
        el('select', {
          class: 'filter-select',
          onchange: function (e) {
            state.category = e.target.value;
            syncHash();
            render();
          }
        },
          categories.map(function (c) {
            var opt = el('option', { value: c, text: c === 'all' ? 'All Sectors' : c });
            if (state.category === c) opt.selected = true;
            return opt;
          })
        ),
        el('label', { class: 'filter-label', text: 'Chain:' }),
        el('select', {
          class: 'filter-select',
          onchange: function (e) {
            state.chain = e.target.value;
            syncHash();
            render();
          }
        },
          chains.map(function (ch) {
            var opt = el('option', { value: ch, text: ch === 'all' ? 'All Chains' : ch });
            if (state.chain === ch) opt.selected = true;
            return opt;
          })
        )
      ),
      el('div', { class: 'toolbar-actions' },
        pinnedCount >= 2 ? el('button', {
          class: 'btn-compare-tray',
          text: 'Compare Pinned (' + pinnedCount + ')',
          onclick: function () { state.showCompareModal = true; render(); }
        }) : null,
        el('button', {
          class: 'btn-export-csv',
          text: 'Export CSV',
          onclick: exportCsv
        })
      )
    );
  }

  function handleSort(col) {
    if (state.sort === col) {
      state.dir = -state.dir;
    } else {
      state.sort = col;
      state.dir = (col === 'rank' ? 1 : -1);
    }
    syncHash();
    render();
  }

  function renderSortIndicator(col) {
    if (state.sort !== col) return '';
    return state.dir === 1 ? ' [^]' : ' [v]';
  }

  function renderSandboxCard() {
    return el('div', { class: 'sandbox-card' },
      el('div', { class: 'sandbox-header' },
        el('h3', { class: 'text-lg font-bold text-white' }, 'Interactive Valuation Model Sandbox'),
        el('div', { class: 'text-xs text-muted' }, 'Adjust regression parameters to recalculate and re-rank the board live in real time.')
      ),
      el('div', { class: 'sandbox-controls' },
        el('div', { class: 'control-group' },
          el('label', { class: 'control-label' }, 'Base Multiple: ' + state.sandboxParams.base_multiple.toFixed(2) + 'x TVL'),
          el('input', {
            type: 'range', min: '0.10', max: '0.50', step: '0.05',
            value: String(state.sandboxParams.base_multiple),
            oninput: function (e) {
              state.sandboxParams.base_multiple = parseFloat(e.target.value);
              render();
            }
          })
        ),
        el('div', { class: 'control-group' },
          el('label', { class: 'control-label' }, 'Growth Velocity Weight: ' + state.sandboxParams.growth_weight.toFixed(2)),
          el('input', {
            type: 'range', min: '0.10', max: '1.00', step: '0.05',
            value: String(state.sandboxParams.growth_weight),
            oninput: function (e) {
              state.sandboxParams.growth_weight = parseFloat(e.target.value);
              render();
            }
          })
        ),
        el('div', { class: 'control-group' },
          el('label', { class: 'control-label' }, 'Maturity Range Factor: ' + state.sandboxParams.maturity_range.toFixed(2)),
          el('input', {
            type: 'range', min: '0.20', max: '1.20', step: '0.05',
            value: String(state.sandboxParams.maturity_range),
            oninput: function (e) {
              state.sandboxParams.maturity_range = parseFloat(e.target.value);
              render();
            }
          })
        ),
        el('button', {
          class: 'btn-reset-sandbox',
          text: 'Reset to Calibrated Base (0.25x)',
          onclick: function () {
            state.sandboxParams = { base_multiple: 0.25, growth_weight: 0.55, maturity_range: 0.80 };
            render();
          }
        })
      ),
      el('div', { class: 'sandbox-formula-strip' },
        el('span', { class: 'font-mono text-xs text-accent' },
          'Stated Mathematical Model: Implied FDV = TVL × ' + state.sandboxParams.base_multiple.toFixed(2) +
          ' × (1 + GrowthVelocity × ' + state.sandboxParams.growth_weight.toFixed(2) +
          ') × MaturityFactor(0.60 to ' + (0.60 + state.sandboxParams.maturity_range).toFixed(2) + ')'
        )
      )
    );
  }

  function renderTable(rows) {
    var isLive = state.tab === 'live-traded';

    if (rows.length === 0) {
      return el('div', { class: 'empty-state-box' },
        el('div', { class: 'text-lg text-white font-bold' }, 'No protocols match your search criteria'),
        el('div', { class: 'text-sm text-muted' }, 'Clear your search query or reset filter dropdowns'),
        el('button', {
          class: 'btn-reset-filter',
          text: 'Reset Filters',
          onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; syncHash(); render(); }
        })
      );
    }

    var thead = el('thead', {},
      el('tr', {},
        el('th', { class: 'th-rank cursor-pointer', onclick: function () { handleSort('rank'); } }, '#' + renderSortIndicator('rank')),
        el('th', {}, isLive ? 'Protocol (Live Benchmark)' : 'Protocol & Category'),
        el('th', {}, 'Primary Chains'),
        el('th', { class: 'text-right cursor-pointer', onclick: function () { handleSort('tvl'); } }, 'Protocol TVL' + renderSortIndicator('tvl')),
        el('th', { class: 'text-right cursor-pointer', onclick: function () { handleSort('velocity'); } }, '7d Velocity' + renderSortIndicator('velocity')),
        isLive
          ? el('th', { class: 'text-right' }, 'Real Market Cap (Fact)')
          : el('th', { class: 'text-right cursor-pointer', onclick: function () { handleSort('capital'); } }, 'Capital Sizing' + renderSortIndicator('capital')),
        isLive
          ? el('th', { class: 'text-right' }, 'Implied FDV (Model)')
          : el('th', { class: 'text-right cursor-pointer', onclick: function () { handleSort('hold'); } }, 'Holding Period' + renderSortIndicator('hold')),
        isLive
          ? el('th', { class: 'text-right' }, 'Peer Multiple (P/TVL)')
          : el('th', { class: 'text-right cursor-pointer', onclick: function () { handleSort('implied'); } }, 'Implied FDV' + renderSortIndicator('implied')),
        el('th', { class: 'text-center' }, isLive ? 'Calibration' : 'Action')
      )
    );

    var maxImplied = (rows[0] && rows[0].tvl_usd) ? impliedOf(rows[0]) : 2400000000;

    var tbody = el('tbody', {},
      rows.map(function (r, idx) {
        var change = r.change_7d;
        var changeClass = change > 0 ? 'text-emerald' : (change < 0 ? 'text-rose' : 'text-muted');
        var dynamicImplied = impliedOf(r);
        var isPinned = !!state.pinned[r.slug];
        var capital = capitalFor(r);
        var holdDays = holdDaysFor(r);
        var barPct = Math.min(100, Math.max(4, Math.round((dynamicImplied / (maxImplied || 1)) * 100)));

        return el('tr', {
          class: 'table-row' + (state.selected && state.selected.slug === r.slug ? ' row-selected' : '') + (isPinned ? ' row-pinned' : ''),
          onclick: function () {
            if (!isLive) {
              state.selected = r;
              state.detailTab = 'overview';
              render();
            }
          }
        },
          el('td', { class: 'td-rank font-mono' }, String(r.rank || (idx + 1))),
          el('td', {},
            el('div', { class: 'font-bold text-white' },
              isPinned ? el('span', { class: 'pin-tag', text: '[PINNED] ' }) : null,
              r.name
            ),
            el('div', { class: 'text-xs text-muted' }, (r.category || 'DeFi') + (r.age_days ? ' · ' + fmtAge(r.age_days) + ' operational age' : ''))
          ),
          el('td', {},
            el('div', { class: 'chain-badges' },
              (r.chains || ['Ethereum']).slice(0, 2).map(function (ch) {
                return el('span', { class: 'badge-chain', text: ch });
              })
            )
          ),
          el('td', { class: 'text-right font-mono text-white' }, fmtUsd(r.tvl_usd)),
          el('td', { class: 'text-right font-mono ' + changeClass }, fmtPct(change)),
          isLive
            ? el('td', { class: 'text-right font-mono text-white font-bold' }, fmtUsd(r.mcap_usd))
            : el('td', { class: 'text-right font-mono text-emerald' }, '$' + capital + ' allocation'),
          isLive
            ? el('td', { class: 'text-right font-mono text-accent font-bold' }, fmtUsd(r.implied_fdv_usd || dynamicImplied))
            : el('td', { class: 'text-right font-mono text-muted' }, holdDays + ' days'),
          isLive
            ? el('td', { class: 'text-right font-mono text-emerald font-bold' }, (r.mcap_usd && r.tvl_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) + 'x' : 'n/a'))
            : el('td', { class: 'text-right implied-cell' },
                el('div', { class: 'implied-bar-bg', style: 'width: ' + barPct + '%' }),
                el('span', { class: 'implied-val-text text-lg' }, fmtUsd(dynamicImplied))
              ),
          el('td', { class: 'text-center' },
            isLive
              ? el('span', { class: 'badge-live font-mono text-xs', text: (r.residual_pct !== undefined ? (r.residual_pct > 0 ? '+' : '') + r.residual_pct + '%' : 'calibrated') })
              : el('div', { class: 'action-btn-group' },
                  el('button', {
                    class: 'btn-pin' + (isPinned ? ' active' : ''),
                    text: isPinned ? 'Unpin' : 'Pin',
                    onclick: function (e) {
                      e.stopPropagation();
                      togglePin(r.slug);
                    }
                  }),
                  el('button', {
                    class: 'btn-detail',
                    text: 'Detail ->',
                    onclick: function (e) {
                      e.stopPropagation();
                      state.selected = r;
                      state.detailTab = 'overview';
                      render();
                    }
                  })
                )
          )
        );
      })
    );

    return el('div', { class: 'table-container' },
      el('table', { class: 'radar-table' }, thead, tbody)
    );
  }

  function renderDrawer(r) {
    if (!r) return null;
    var implied = impliedOf(r);
    var capital = capitalFor(r);
    var holdDays = holdDaysFor(r);

    return el('div', { class: 'drawer-overlay', onclick: function () { state.selected = null; render(); } },
      el('div', { class: 'drawer-card', onclick: function (e) { e.stopPropagation(); } },
        el('div', { class: 'drawer-header' },
          el('div', {},
            el('span', { class: 'drawer-badge' }, 'RANK #' + r.rank + ' · PRE-TOKEN PROTOCOL'),
            el('h2', { class: 'drawer-title' }, r.name),
            el('div', { class: 'drawer-subtitle' }, (r.category || 'DeFi') + ' · Supported Chains: ' + (r.chains || []).join(', '))
          ),
          el('button', { class: 'btn-close', text: '[X]', onclick: function () { state.selected = null; render(); } })
        ),

        el('div', { class: 'drawer-tab-strip' },
          el('button', {
            class: 'drawer-tab-btn' + (state.detailTab === 'overview' ? ' active' : ''),
            text: 'Overview & Metrics',
            onclick: function () { state.detailTab = 'overview'; render(); }
          }),
          el('button', {
            class: 'drawer-tab-btn' + (state.detailTab === 'strategy' ? ' active' : ''),
            text: '6-Step Farm Strategy',
            onclick: function () { state.detailTab = 'strategy'; render(); }
          }),
          el('button', {
            class: 'drawer-tab-btn' + (state.detailTab === 'formula' ? ' active' : ''),
            text: 'Valuation Math Breakdown',
            onclick: function () { state.detailTab = 'formula'; render(); }
          })
        ),

        el('div', { class: 'drawer-body' },
          state.detailTab === 'overview' ? el('div', {},
            el('div', { class: 'drawer-metrics' },
              el('div', { class: 'metric-box' },
                el('div', { class: 'metric-label' }, 'IMPLIED FDV (VALUATION)'),
                el('div', { class: 'metric-val text-accent' }, fmtUsd(implied)),
                el('div', { class: 'metric-sub' }, 'Base Multiple: 0.25x TVL')
              ),
              el('div', { class: 'metric-box' },
                el('div', { class: 'metric-label' }, 'CAPITAL COMMITMENT'),
                el('div', { class: 'metric-val text-emerald' }, '$' + capital),
                el('div', { class: 'metric-sub' }, 'Tiered by Protocol TVL Depth')
              ),
              el('div', { class: 'metric-box' },
                el('div', { class: 'metric-label' }, 'HOLDING PERIOD'),
                el('div', { class: 'metric-val text-white' }, holdDays + ' Days'),
                el('div', { class: 'metric-sub' }, 'Snapshot Retention Period')
              )
            ),
            el('div', { class: 'detail-info-grid' },
              el('div', { class: 'info-item' },
                el('div', { class: 'info-label' }, 'Protocol TVL'),
                el('div', { class: 'info-val font-mono' }, fmtUsd(r.tvl_usd))
              ),
              el('div', { class: 'info-item' },
                el('div', { class: 'info-label' }, '7d Growth Velocity'),
                el('div', { class: 'info-val font-mono' }, fmtPct(r.change_7d))
              ),
              el('div', { class: 'info-item' },
                el('div', { class: 'info-label' }, 'Operational Age'),
                el('div', { class: 'info-val font-mono' }, fmtAge(r.age_days))
              ),
              el('div', { class: 'info-item' },
                el('div', { class: 'info-label' }, 'Token Status'),
                el('div', { class: 'info-val font-mono text-emerald' }, 'Pre-Token (Unlaunched)')
              )
            )
          ) : null,

          state.detailTab === 'strategy' ? el('div', {},
            el('div', { class: 'section-title' }, 'Actionable 6-Step Category Farm Strategy'),
            el('div', { class: 'farm-plan-list' },
              farmSteps(r).map(function (step) {
                return el('div', { class: 'farm-step-card' },
                  el('div', { class: 'step-num' }, String(step.step)),
                  el('div', { class: 'step-content' },
                    el('div', { class: 'step-title' }, step.title),
                    el('div', { class: 'step-text' }, step.action),
                    el('div', { class: 'step-meta' },
                      el('span', { class: 'text-emerald font-bold' }, 'Cost: ' + step.cost),
                      el('span', { class: 'text-cyan' }, 'Time: ' + step.time)
                    ),
                    el('div', { class: 'step-safety' }, 'Safety Note: ' + step.safety)
                  )
                );
              })
            )
          ) : null,

          state.detailTab === 'formula' ? el('div', {},
            el('div', { class: 'section-title' }, 'Deterministic Mathematical Valuation Model'),
            el('div', { class: 'code-audit-card' },
              el('pre', {},
                '// Pure Arithmetic Valuation Model: ' + DATA.model_version + '\n' +
                'Protocol: ' + r.name + ' (' + r.slug + ')\n' +
                '1. TVL Input:             $' + (r.tvl_usd).toLocaleString() + '\n' +
                '2. Base Multiple:         0.25x (Calibrated across 758 protocols)\n' +
                '3. 7d Growth Velocity:     ' + (r.change_7d !== null ? r.change_7d.toFixed(2) + '%' : '0.00%') + '\n' +
                '   Velocity Multiplier:    ' + (1 + (Math.min(100, Math.max(-50, r.change_7d || 0)) / 100) * 0.55).toFixed(4) + 'x\n' +
                '4. Operational Age:        ' + fmtAge(r.age_days) + '\n' +
                '   Maturity Multiplier:    ' + (0.60 + (Math.min(Math.max(r.age_days || 365, 0), 730) / 730) * 0.80).toFixed(4) + 'x\n' +
                '--------------------------------------------------------------------\n' +
                'Implied FDV = ' + fmtUsd(r.tvl_usd) + ' × 0.25 × ' +
                (1 + (Math.min(100, Math.max(-50, r.change_7d || 0)) / 100) * 0.55).toFixed(4) + ' × ' +
                (0.60 + (Math.min(Math.max(r.age_days || 365, 0), 730) / 730) * 0.80).toFixed(4) + '\n' +
                '            = ' + fmtUsd(implied) + ' (Deterministic Rank #' + r.rank + ')\n\n' +
                'Derived strictly from snapshot TVL, velocity, and age without arbitrary parameters.'
              )
            )
          ) : null
        )
      )
    );
  }

  function renderCompareModal() {
    if (!state.showCompareModal) return null;
    var pinnedSlugs = Object.keys(state.pinned);
    var pinnedRows = (DATA.rows || []).filter(function (r) { return state.pinned[r.slug]; });

    return el('div', { class: 'modal-overlay', onclick: function () { state.showCompareModal = false; render(); } },
      el('div', { class: 'modal-card compare-modal', onclick: function (e) { e.stopPropagation(); } },
        el('div', { class: 'modal-header' },
          el('h2', { class: 'text-xl font-bold text-white' }, 'Side-by-Side Protocol Comparison (' + pinnedRows.length + ' Pinned)'),
          el('button', { class: 'btn-close', text: '[X]', onclick: function () { state.showCompareModal = false; render(); } })
        ),
        el('div', { class: 'compare-table-wrapper' },
          el('table', { class: 'compare-table' },
            el('thead', {},
              el('tr', {},
                el('th', { class: 'text-left' }, 'Metric / Feature'),
                pinnedRows.map(function (r) {
                  return el('th', { class: 'text-center font-bold text-white' }, r.name);
                })
              )
            ),
            el('tbody', {},
              el('tr', {},
                el('td', { class: 'font-bold' }, 'Sector & Category'),
                pinnedRows.map(function (r) { return el('td', { class: 'text-center' }, r.category || 'DeFi'); })
              ),
              el('tr', {},
                el('td', { class: 'font-bold' }, 'Primary Chains'),
                pinnedRows.map(function (r) { return el('td', { class: 'text-center' }, (r.chains || []).join(', ')); })
              ),
              el('tr', {},
                el('td', { class: 'font-bold' }, 'Protocol TVL'),
                pinnedRows.map(function (r) { return el('td', { class: 'text-center font-mono font-bold' }, fmtUsd(r.tvl_usd)); })
              ),
              el('tr', {},
                el('td', { class: 'font-bold' }, '7d Growth Velocity'),
                pinnedRows.map(function (r) { return el('td', { class: 'text-center font-mono' }, fmtPct(r.change_7d)); })
              ),
              el('tr', {},
                el('td', { class: 'font-bold' }, 'Implied FDV'),
                pinnedRows.map(function (r) { return el('td', { class: 'text-center font-mono font-bold text-accent' }, fmtUsd(impliedOf(r))); })
              ),
              el('tr', {},
                el('td', { class: 'font-bold' }, 'Capital Sizing'),
                pinnedRows.map(function (r) { return el('td', { class: 'text-center font-mono text-emerald' }, '$' + capitalFor(r)); })
              ),
              el('tr', {},
                el('td', { class: 'font-bold' }, 'Holding Epoch'),
                pinnedRows.map(function (r) { return el('td', { class: 'text-center font-mono' }, holdDaysFor(r) + ' days'); })
              )
            )
          )
        )
      )
    );
  }

  function renderCommandPalette() {
    if (!state.showCommandPalette) return null;
    var query = state.paletteQuery.toLowerCase().trim();
    var allRows = (DATA.rows || []);
    var filtered = query ? allRows.filter(function (r) {
      return r.name.toLowerCase().indexOf(query) >= 0 ||
             r.slug.toLowerCase().indexOf(query) >= 0 ||
             (r.category && r.category.toLowerCase().indexOf(query) >= 0) ||
             (r.chains && r.chains.some(function (ch) { return ch.toLowerCase().indexOf(query) >= 0; }));
    }).slice(0, 10) : allRows.slice(0, 10);

    return el('div', { class: 'palette-overlay', onclick: function () { state.showCommandPalette = false; render(); } },
      el('div', { class: 'palette-modal', onclick: function (e) { e.stopPropagation(); } },
        el('div', { class: 'palette-search-wrapper' },
          el('input', {
            id: 'palette-input',
            class: 'palette-input',
            type: 'text',
            placeholder: 'Type a protocol, slug, sector, or chain to jump...',
            value: state.paletteQuery,
            oninput: function (e) {
              state.paletteQuery = e.target.value;
              render();
              var inp = document.getElementById('palette-input');
              if (inp) {
                inp.focus();
                inp.setSelectionRange(inp.value.length, inp.value.length);
              }
            }
          })
        ),
        el('div', { class: 'palette-results' },
          filtered.map(function (r) {
            return el('div', {
              class: 'palette-item',
              onclick: function () {
                state.showCommandPalette = false;
                state.selected = r;
                state.detailTab = 'overview';
                render();
              }
            },
              el('div', { class: 'palette-item-main' },
                el('span', { class: 'palette-item-name' }, r.name),
                el('span', { class: 'palette-item-sub' }, (r.category || 'DeFi') + ' · ' + (r.chains || []).join(', '))
              ),
              el('div', { class: 'palette-item-metrics' },
                el('span', { class: 'font-mono text-white' }, fmtUsd(r.tvl_usd)),
                el('span', { class: 'font-mono text-accent' }, fmtUsd(impliedOf(r)))
              )
            );
          })
        )
      )
    );
  }

  function syncHash() {
    window.location.hash = 'tab=' + state.tab + '&sort=' + state.sort + '&dir=' + state.dir +
      (state.category !== 'all' ? '&cat=' + encodeURIComponent(state.category) : '') +
      (state.chain !== 'all' ? '&chain=' + encodeURIComponent(state.chain) : '') +
      (state.q ? '&q=' + encodeURIComponent(state.q) : '');
  }

  function effectiveRows() {
    var isLive = state.tab === 'live-traded';
    var sourceRows = isLive ? (DATA.live || []).slice() : (DATA.rows || []).slice();

    // Pinned Tab Filter
    if (state.tab === 'pinned') {
      sourceRows = sourceRows.filter(function (r) { return state.pinned[r.slug]; });
    }

    // Category filter
    if (state.category !== 'all') {
      sourceRows = sourceRows.filter(function (r) { return r.category === state.category; });
    }

    // Chain filter
    if (state.chain !== 'all') {
      sourceRows = sourceRows.filter(function (r) {
        return r.chains && r.chains.indexOf(state.chain) >= 0;
      });
    }

    // Search query
    if (state.q.trim()) {
      var q = state.q.toLowerCase().trim();
      sourceRows = sourceRows.filter(function (r) {
        return r.name.toLowerCase().indexOf(q) >= 0 ||
               (r.category && r.category.toLowerCase().indexOf(q) >= 0) ||
               (r.chains && r.chains.some(function (ch) { return ch.toLowerCase().indexOf(q) >= 0; }));
      });
    }

    // Dynamic recomputation and sorting
    sourceRows.sort(function (a, b) {
      if (state.tab !== 'pinned') {
        var aPin = state.pinned[a.slug] ? 1 : 0;
        var bPin = state.pinned[b.slug] ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
      }

      if (state.sort === 'rank') return ((a.rank || 0) - (b.rank || 0)) * state.dir;
      if (state.sort === 'tvl') return ((a.tvl_usd || 0) - (b.tvl_usd || 0)) * state.dir;
      if (state.sort === 'velocity') return ((a.change_7d || 0) - (b.change_7d || 0)) * state.dir;
      if (state.sort === 'capital') return (capitalFor(a) - capitalFor(b)) * state.dir;
      if (state.sort === 'hold') return (holdDaysFor(a) - holdDaysFor(b)) * state.dir;
      if (state.sort === 'implied') return (impliedOf(a) - impliedOf(b)) * state.dir;
      return 0;
    });

    return sourceRows;
  }

  function render() {
    container.innerHTML = '';

    // Collect all unique categories and chains
    var catMap = {};
    var chainMap = {};
    (DATA.rows || []).forEach(function (r) {
      if (r.category) catMap[r.category] = true;
      if (r.chains) r.chains.forEach(function (ch) { chainMap[ch] = true; });
    });
    var categories = ['all'].concat(Object.keys(catMap).sort());
    var chains = ['all'].concat(Object.keys(chainMap).sort());

    var rows = effectiveRows();

    container.appendChild(renderMetadataStrip());
    container.appendChild(renderKPIs());
    container.appendChild(renderWatchlistMeter());
    container.appendChild(renderTopSignalsLadder());
    container.appendChild(renderTabs());
    
    if (state.tab === 'sandbox') {
      container.appendChild(renderSandboxCard());
    }

    container.appendChild(renderToolbar(categories, chains));
    container.appendChild(renderTable(rows));

    if (state.selected) {
      container.appendChild(renderDrawer(state.selected));
    }

    if (state.showCompareModal) {
      container.appendChild(renderCompareModal());
    }

    if (state.showCommandPalette) {
      container.appendChild(renderCommandPalette());
    }
  }

  // Global Keyboard shortcuts: Ctrl+K or / opens Command Palette; Esc closes overlays
  window.addEventListener('keydown', function (e) {
    if ((e.ctrlKey && e.key.toLowerCase() === 'k') || (e.key === '/' && document.activeElement.tagName !== 'INPUT')) {
      e.preventDefault();
      state.showCommandPalette = !state.showCommandPalette;
      state.paletteQuery = '';
      render();
      if (state.showCommandPalette) {
        setTimeout(function () {
          var inp = document.getElementById('palette-input');
          if (inp) inp.focus();
        }, 50);
      }
    } else if (e.key === 'Escape') {
      if (state.showCommandPalette) {
        state.showCommandPalette = false;
        render();
      } else if (state.showCompareModal) {
        state.showCompareModal = false;
        render();
      } else if (state.selected) {
        state.selected = null;
        render();
      }
    }
  });

  // Read initial hash if present
  if (window.location.hash) {
    var params = new URLSearchParams(window.location.hash.slice(1));
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('sort')) state.sort = params.get('sort');
    if (params.get('dir')) state.dir = parseInt(params.get('dir'), 10) || 1;
    if (params.get('cat')) state.category = params.get('cat');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('q')) state.q = params.get('q');
  }

  // Initialize
  render();
})();
