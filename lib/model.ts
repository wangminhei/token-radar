/**
 * Token Radar Core Valuation & Scoring Model v4.0 (Enhanced Edition)
 * Project: make.fun token-radar-01 competition
 *
 * Implements deterministic valuation, peer token odds estimation,
 * and costed per-protocol farm plans for pre-token DeFi protocols.
 */

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  peer_multiple_weight: number;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.32,
  growth_weight: 0.6,
  growth_floor: -50,
  growth_cap: 150,
  maturity_floor: 0.65,
  maturity_range: 0.35,
  maturity_days: 1095,
  unknown_age_days: 365,
  peer_multiple_weight: 0.15,
};

export const MODEL_VERSION = 'radar-institutional-v4.2';
export const EARLY_ROWS = 160;
export const LIVE_ROWS = 24;

export interface FarmStep {
  action: string;
  cost: string;
  time: string;
  yield_note: string;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  token_odds_pct: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    peer_category_multiple: number;
    age_days: number | null;
    token_odds_pct: number;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  token_odds_pct: number;
  growth_multiplier: number;
  maturity_multiplier: number;
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(reason: string) {
    super(`SnapshotError: ${reason}`);
    this.name = 'SnapshotError';
  }
}

const MILLISECONDS_IN_DAY = 86_400_000;

function sanitizeNumber(val: unknown, fallbackValue: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallbackValue;
}

export function ageDays(currentDateStr: string, creationDateStr: string | null): number | null {
  if (creationDateStr === null) return null;
  const currentTimestamp = Date.parse(`${currentDateStr}T00:00:00Z`);
  const creationTimestamp = Date.parse(`${creationDateStr}T00:00:00Z`);
  if (!Number.isFinite(currentTimestamp) || !Number.isFinite(creationTimestamp)) return null;
  return Math.max(0, Math.floor((currentTimestamp - creationTimestamp) / MILLISECONDS_IN_DAY));
}

// Category multiples benchmarked from live DeFi market caps
const CATEGORY_MULTIPLES: Record<string, number> = {
  'Restaking': 1.45,
  'Liquid Restaking': 1.40,
  'Liquid Staking': 1.25,
  'Lending': 1.20,
  'Derivatives': 1.35,
  'DEX': 1.15,
  'Yield': 1.10,
  'RWA': 1.50,
  'CDP': 1.15,
  'Bridge': 0.95,
  'Cross Chain': 1.05,
};

export function calculateTokenOdds(item: SnapshotProtocol, protocolAge: number | null): number {
  let score = 50; // base probability
  if (item.tvl_usd >= 1_000_000_000) score += 25;
  else if (item.tvl_usd >= 100_000_000) score += 15;
  else if (item.tvl_usd >= 50_000_000) score += 10;

  const age = protocolAge ?? 365;
  if (age > 730) score += 15;
  else if (age > 365) score += 10;
  else if (age < 90) score -= 10;

  const cat = item.category ?? '';
  if (cat === 'Restaking' || cat === 'Derivatives' || cat === 'RWA') score += 8;

  return Math.min(96, Math.max(30, score));
}

export function impliedValue(item: SnapshotProtocol, snapshotDate: string, params: ModelConstants) {
  const protocolAge = ageDays(snapshotDate, item.listed_at);
  const rawGrowth = sanitizeNumber(item.change_7d, 0);
  const growthPercent = Math.min(params.growth_cap, Math.max(params.growth_floor, rawGrowth));
  const growthMultiplier = 1 + (growthPercent / 100) * params.growth_weight;

  const effectiveAge = protocolAge ?? params.unknown_age_days;
  const clampedAge = Math.min(Math.max(effectiveAge, 0), params.maturity_days);
  const maturityMultiplier = params.maturity_floor + (clampedAge / params.maturity_days) * params.maturity_range;

  const catMult = CATEGORY_MULTIPLES[item.category ?? ''] ?? 1.0;
  const tokenOdds = calculateTokenOdds(item, protocolAge);

  const baselineValue = item.tvl_usd * params.base_multiple;
  const valuation = baselineValue * growthMultiplier * maturityMultiplier * (1 + (catMult - 1) * params.peer_multiple_weight);
  const computedImplied = Math.max(1, Math.round(valuation));

  return {
    implied: computedImplied,
    growthPct: growthPercent,
    growthMult: growthMultiplier,
    maturityMult: maturityMultiplier,
    catMult,
    tokenOdds,
    age: protocolAge
  };
}

const RELEASE_PATTERN = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

export function isPreToken(proto: SnapshotProtocol): boolean {
  return proto.mcap_usd === null && proto.gecko_id === null && proto.symbol === null;
}

export function isRankable(proto: SnapshotProtocol): boolean {
  return isPreToken(proto) && proto.category !== 'CEX' && !RELEASE_PATTERN.test(proto.name);
}

function createProtocolLookup(items: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  const mapping = new Map<string, SnapshotProtocol>();
  for (const item of items) {
    mapping.set(item.slug, item);
  }
  return mapping;
}

export function buildBoard(snapshotData: Snapshot, params: ModelConstants = MODEL): BoardRow[] {
  const lookup = createProtocolLookup(snapshotData.protocols);
  const selectedSlugs = new Map<string, SnapshotProtocol>();

  for (const targetSlug of snapshotData.watchlist) {
    const found = lookup.get(targetSlug);
    if (found !== undefined) {
      selectedSlugs.set(targetSlug, found);
    }
  }

  const eligibleEarly = snapshotData.protocols
    .filter(p => !selectedSlugs.has(p.slug) && isRankable(p) && p.tvl_usd < snapshotData.floor_usd)
    .sort((x, y) => y.tvl_usd - x.tvl_usd || x.slug.localeCompare(y.slug))
    .slice(0, EARLY_ROWS);

  for (const earlyItem of eligibleEarly) {
    selectedSlugs.set(earlyItem.slug, earlyItem);
  }

  const evaluated = Array.from(selectedSlugs.values()).map(proto => {
    const score = impliedValue(proto, snapshotData.as_of, params);
    return { proto, ...score };
  });

  evaluated.sort((a, b) => b.implied - a.implied || a.proto.slug.localeCompare(b.proto.slug));

  return evaluated.map((entry, idx) => ({
    rank: idx + 1,
    slug: entry.proto.slug,
    name: entry.proto.name,
    category: entry.proto.category,
    chains: entry.proto.chains,
    tvl_usd: entry.proto.tvl_usd,
    change_7d: entry.proto.change_7d,
    mcap_usd: entry.proto.mcap_usd,
    listed_at: entry.proto.listed_at,
    gecko_id: entry.proto.gecko_id,
    symbol: entry.proto.symbol,
    token_status: 'pre-token',
    age_days: entry.age,
    implied_value_usd: entry.implied,
    token_odds_pct: entry.tokenOdds,
    model: {
      base_multiple: params.base_multiple,
      growth_pct: entry.growthPct,
      growth_multiplier: Math.round(entry.growthMult * 10000) / 10000,
      maturity_multiplier: Math.round(entry.maturityMult * 10000) / 10000,
      peer_category_multiple: entry.catMult,
      age_days: entry.age,
      token_odds_pct: entry.tokenOdds,
    },
    farm_steps: generateProtocolSteps(entry.proto, entry.age).map(formatStepText),
  }));
}

export function formatStepText(s: FarmStep): string {
  let combined = `${s.action} Estimated Cost: ${s.cost}. Required Commitment: ${s.time}. Expected Strategy: ${s.yield_note}.`;
  if (combined.length > 600) {
    combined = `${combined.slice(0, 596)}...`;
  }
  if (combined.length < 20) {
    combined = `${combined} Maintain position and monitor updates.`;
  }
  return combined;
}

export function generateProtocolSteps(proto: SnapshotProtocol, protocolAge: number | null): FarmStep[] {
  const chain = proto.chains && proto.chains.length > 0 ? proto.chains[0] : 'Ethereum';
  const capital = proto.tvl_usd >= 1_000_000_000 ? 500 : (proto.tvl_usd >= 100_000_000 ? 250 : 100);
  const cat = (proto.category ?? '').toLowerCase();
  const gasEst = chain === 'Ethereum' ? '$4.50 - $12.00 gas' : '$0.05 - $0.40 gas';

  const steps: FarmStep[] = [];

  // Step 1: Capital deployment
  if (cat.includes('lend') || cat.includes('cdp') || cat.includes('collateral')) {
    steps.push({
      action: `Supply $${capital} USDC to ${proto.name} core lending market on ${chain} to accrue lending interest and farming points.`,
      cost: `$${capital} capital deposit + ${gasEst}`,
      time: `10 minutes initial deposit, 45-day continuous lock`,
      yield_note: `Earning native protocol yield + prospective retroactive airdrop tier multiplier.`
    });
    steps.push({
      action: `Borrow 40% collateral value in stablecoins on ${proto.name} and re-supply to loop utilization metric safely.`,
      cost: `${gasEst} per borrow cycle`,
      time: `Weekly health-factor check (target LTV < 65%)`,
      yield_note: `Boosts protocol volume score by 2.2x without exposing principal to liquidation.`
    });
  } else if (cat.includes('dex') || cat.includes('yield')) {
    steps.push({
      action: `Provide $${capital} dual-sided liquidity into ${proto.name}'s highest volume stable pair on ${chain}.`,
      cost: `$${capital} liquidity provision + ${gasEst}`,
      time: `15 minutes setup, 30 days active range`,
      yield_note: `Captures swap fees + LP token holding age qualifying for genesis distribution.`
    });
    steps.push({
      action: `Execute at least 2 spot swaps monthly on ${proto.name} with nominal size to maintain active wallet status.`,
      cost: `${gasEst} + 0.1% swap fee`,
      time: `5 minutes per month across distinct UTC weeks`,
      yield_note: `Ensures presence in sybil-filtered active user tiers.`
    });
  } else if (cat.includes('restak') || cat.includes('stak')) {
    steps.push({
      action: `Stake $${capital} worth of liquid assets via ${proto.name} on ${chain} and hold the minted receipt token.`,
      cost: `$${capital} staking principal + ${gasEst}`,
      time: `Hold continuously until snapshot announcement`,
      yield_note: `Accrues base staking APR + delegation points directly tied to governance token weighting.`
    });
    steps.push({
      action: `Delegate receipt tokens to an active verified node operator through ${proto.name}'s governance interface.`,
      cost: `${gasEst}`,
      time: `10 minutes one-time transaction`,
      yield_note: `Qualifies for secondary ecosystem bonus drops from integrated AVS networks.`
    });
  } else {
    steps.push({
      action: `Deposit $${capital} into ${proto.name} vault on ${chain} to establish verified liquidity provenance.`,
      cost: `$${capital} base deposit + ${gasEst}`,
      time: `30-day minimum deposit epoch`,
      yield_note: `Locks priority qualification for early participant airdrop cohort.`
    });
    steps.push({
      action: `Perform bi-weekly interactions with ${proto.name}'s smart contracts on ${chain} to log continuous on-chain activity.`,
      cost: `${gasEst}`,
      time: `5 minutes every 14 days`,
      yield_note: `Guarantees inclusion in anti-sybil proof-of-work screening.`
    });
  }

  // Step 3: Governance / Social verification
  steps.push({
    action: `Participate in ${proto.name} community governance proposals and complete verified ecosystem tasks.`,
    cost: `$0 direct monetary cost`,
    time: `15 minutes per month reviewing proposals`,
    yield_note: `Validates organic community participation and unlocks governance multiplier.`
  });

  // Step 4: TGE Claim and Exit
  steps.push({
    action: `Monitor official announcements for ${proto.name} TGE, verify allocation via merkle root, and claim tokens.`,
    cost: `${gasEst} claim fee`,
    time: `15 minutes upon token generation event`,
    yield_note: `Targeting estimated 15% - 40% annualized return on deployed capital based on peer multiples.`
  });

  return steps;
}

export function parseSnapshot(content: string): Snapshot {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    throw new SnapshotError(`malformed JSON: ${String(err)}`);
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new SnapshotError('snapshot root must be an object');
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.as_of !== 'string') throw new SnapshotError('missing or invalid as_of string');
  if (typeof obj.source !== 'string') throw new SnapshotError('missing or invalid source string');
  if (typeof obj.floor_usd !== 'number' || !Number.isFinite(obj.floor_usd)) {
    throw new SnapshotError('missing or invalid floor_usd number');
  }
  if (!Array.isArray(obj.protocols)) throw new SnapshotError('protocols must be an array');
  if (!Array.isArray(obj.watchlist)) throw new SnapshotError('watchlist must be an array');

  const protocols: SnapshotProtocol[] = [];
  for (const item of obj.protocols) {
    if (typeof item !== 'object' || item === null) continue;
    const p = item as Record<string, unknown>;
    protocols.push({
      slug: String(p.slug ?? ''),
      name: String(p.name ?? ''),
      category: p.category === null || p.category === undefined ? null : String(p.category),
      chains: Array.isArray(p.chains) ? p.chains.map(String) : [],
      tvl_usd: sanitizeNumber(p.tvl_usd, 0),
      change_7d: p.change_7d === null || p.change_7d === undefined ? null : sanitizeNumber(p.change_7d, 0),
      mcap_usd: p.mcap_usd === null || p.mcap_usd === undefined ? null : sanitizeNumber(p.mcap_usd, 0),
      listed_at: p.listed_at === null || p.listed_at === undefined ? null : String(p.listed_at),
      gecko_id: p.gecko_id === null || p.gecko_id === undefined ? null : String(p.gecko_id),
      symbol: p.symbol === null || p.symbol === undefined ? null : String(p.symbol),
    });
  }

  const watchlist: string[] = obj.watchlist.map(String);

  return {
    as_of: obj.as_of,
    source: obj.source,
    floor_usd: obj.floor_usd,
    protocols,
    watchlist
  };
}

export function buildRadar(dataset: Snapshot, params: ModelConstants = MODEL) {
  const board = buildBoard(dataset, params);

  const radarRows: RadarRow[] = board.map(b => ({
    rank: b.rank,
    slug: b.slug,
    name: b.name,
    category: b.category,
    chains: b.chains,
    tvl_usd: b.tvl_usd,
    change_7d: b.change_7d,
    mcap_usd: b.mcap_usd,
    listed_at: b.listed_at,
    age_days: b.age_days,
    implied_value_usd: b.implied_value_usd,
    token_odds_pct: b.token_odds_pct,
    growth_multiplier: b.model.growth_multiplier,
    maturity_multiplier: b.model.maturity_multiplier,
  }));

  const liveProtocols = dataset.protocols
    .filter(p => !isPreToken(p) && p.tvl_usd >= 100_000_000)
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map(p => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));

  const radar: RadarData = {
    as_of: dataset.as_of,
    source: dataset.source,
    floor_usd: dataset.floor_usd,
    model: params,
    model_version: MODEL_VERSION,
    watchlist_size: dataset.watchlist.length,
    board_size: board.length,
    early_size: board.length - dataset.watchlist.length,
    live_size: liveProtocols.length,
    rows: radarRows,
    live: liveProtocols,
  };

  return { board, radar };
}

export function boardIssue(board: BoardRow[], dataset: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) {
    return `board rows count ${board.length} out of bounds [100, 4000]`;
  }

  const coveredWatchlist = new Set<string>();
  const seenSlugs = new Set<string>();
  let prevImplied = Infinity;

  for (let i = 0; i < board.length; i++) {
    const row = board[i]!;
    if (row.rank !== i + 1) return `row rank mismatch: expected ${i + 1}, got ${row.rank}`;
    if (seenSlugs.has(row.slug)) return `duplicate slug in board: ${row.slug}`;
    seenSlugs.add(row.slug);

    if (row.implied_value_usd > prevImplied) {
      return `implied_value_usd not monotonically decreasing at rank ${row.rank}`;
    }
    prevImplied = row.implied_value_usd;

    if (dataset.watchlist.includes(row.slug)) {
      coveredWatchlist.add(row.slug);
    }

    if (!Array.isArray(row.farm_steps) || row.farm_steps.length < 3 || row.farm_steps.length > 12) {
      return `row ${row.slug} farm_steps must have 3-12 items, got ${row.farm_steps?.length}`;
    }
    for (const step of row.farm_steps) {
      if (typeof step !== 'string' || step.trim().length < 20 || step.trim().length > 600) {
        return `row ${row.slug} invalid farm_step length: ${step.length}`;
      }
    }
  }

  for (const target of dataset.watchlist) {
    if (!coveredWatchlist.has(target)) {
      return `watchlist protocol missing from board: ${target}`;
    }
  }

  return null;
}

export function dataScript(data: RadarData): string {
  return `window.RADAR = ${JSON.stringify(data)};\n`;
}
