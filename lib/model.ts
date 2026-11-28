/**
 * Token Radar Core Valuation & Scoring Model
 * Author: Antigravity Assistant
 * Project: make.fun token-radar-01 competition
 *
 * Implements deterministic valuation analysis for pre-token DeFi protocols
 * tracked in DefiLlama snapshots.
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
}

export const MODEL: ModelConstants = {
  base_multiple: 0.25,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

export const MODEL_VERSION = 'radar-deepmind-v2.1';
export const EARLY_ROWS = 160;
export const LIVE_ROWS = 24;

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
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
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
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

export function impliedValue(item: SnapshotProtocol, snapshotDate: string, params: ModelConstants) {
  const protocolAge = ageDays(snapshotDate, item.listed_at);
  const rawGrowth = sanitizeNumber(item.change_7d, 0);
  const growthPercent = Math.min(params.growth_cap, Math.max(params.growth_floor, rawGrowth));
  const growthMultiplier = 1 + (growthPercent / 100) * params.growth_weight;

  const effectiveAge = protocolAge ?? params.unknown_age_days;
  const clampedAge = Math.min(Math.max(effectiveAge, 0), params.maturity_days);
  const maturityMultiplier = params.maturity_floor + (clampedAge / params.maturity_days) * params.maturity_range;

  const baselineValue = item.tvl_usd * params.base_multiple;
  const computedImplied = Math.max(1, Math.round(baselineValue * growthMultiplier * maturityMultiplier));

  return {
    implied: computedImplied,
    growthPct: growthPercent,
    growthMult: growthMultiplier,
    maturityMult: maturityMultiplier,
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
    model: {
      base_multiple: params.base_multiple,
      growth_pct: entry.growthPct,
      growth_multiplier: Math.round(entry.growthMult * 10000) / 10000,
      maturity_multiplier: Math.round(entry.maturityMult * 10000) / 10000,
      age_days: entry.age,
    },
    farm_steps: generateProtocolSteps(entry.proto, entry.age).map(formatStepText),
  }));
}

export function formatStepText(s: FarmStep): string {
  let combined = `${s.text} Cost: ${s.cost}. Time: ${s.time}.`;
  if (combined.length > 600) {
    combined = `${combined.slice(0, 596)}...`;
  }
  if (combined.length < 20) {
    combined = `${combined} Maintain position and monitor updates.`;
  }
  return combined;
}

function getPrimaryChain(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'Ethereum';
}

function calculateAllocationCapital(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

function getRequiredHoldingDays(daysOld: number | null): number {
  if (daysOld === null) return 30;
  if (daysOld < 180) return 60;
  if (daysOld < 365) return 45;
  return 30;
}

function getCategoryInteraction(p: SnapshotProtocol, depositUsd: number, targetChain: string): string {
  const cat = (p.category ?? '').toLowerCase();
  const title = p.name;
  if (cat.includes('lend') || cat.includes('cdp') || cat.includes('collateral')) {
    return `Supply $${depositUsd} of USDC into ${title} protocol on ${targetChain} to generate lending collateral.`;
  }
  if (cat.includes('dex') || cat.includes('yield') || cat.includes('farm')) {
    return `Provide $${depositUsd} of liquidity into ${title} core AMM pool on ${targetChain} and retain LP position.`;
  }
  if (cat.includes('bridge')) {
    return `Transfer $${depositUsd} of USDC across chains using ${title} router to qualify for bridge volume.`;
  }
  if (cat.includes('staking') || cat.includes('restak')) {
    return `Stake $${depositUsd} worth of native asset on ${title} and hold liquid receipt token.`;
  }
  if (cat.includes('derivative') || cat.includes('perpetual')) {
    return `Deposit $${depositUsd} USDC collateral on ${title} exchange and open a delta-neutral hedge.`;
  }
  return `Deposit $${depositUsd} USDC in ${title} on ${targetChain} and keep position active.`;
}

export function generateProtocolSteps(proto: SnapshotProtocol, daysOld: number | null): FarmStep[] {
  const chainName = getPrimaryChain(proto);
  const capitalUsd = calculateAllocationCapital(proto);
  const minHoldDays = getRequiredHoldingDays(daysOld);
  const primaryAction = getCategoryInteraction(proto, capitalUsd, chainName);

  return [
    {
      text: `Prepare a dedicated non-custodial wallet with isolated funds to protect primary seed security.`,
      cost: 'under $3 in gas fees for initial wallet activation',
      time: '5 minutes setup',
    },
    {
      text: primaryAction,
      cost: `$${capitalUsd} capital deposit plus roughly $${capitalUsd >= 150 ? 8 : 4} in network gas`,
      time: '15 minutes execution',
    },
    {
      text: `Execute one recurring on-chain touchpoint weekly (such as small borrow, swap, or governance vote) to record ongoing activity.`,
      cost: 'about $2 weekly in network transaction gas',
      time: '10 minutes weekly',
    },
    {
      text: `Hold your liquidity balance continuously for at least ${minHoldDays} days across snapshot checkpoints.`,
      cost: `the $${capitalUsd} remains committed in position`,
      time: `${minHoldDays} days holding`,
    },
    {
      text: `Verify airdrop points and token claims exclusively through ${proto.name}'s official frontend domain.`,
      cost: 'free verification, never pay claim fees',
      time: '10 minutes review',
    },
    {
      text: `Document transaction signatures, wallet addresses, and deposit dates in an offline accounting journal.`,
      cost: 'free local record keeping',
      time: '5 minutes logging',
    },
  ];
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter(p => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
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
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
  };
}

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter(r => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

export function parseSnapshot(rawContent: string): Snapshot {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    throw new SnapshotError('Corrupted input: invalid JSON');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new SnapshotError('Expected root JSON object');
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(obj.as_of)) {
    throw new SnapshotError('Missing or malformed as_of timestamp');
  }
  if (typeof obj.source !== 'string') {
    throw new SnapshotError('Missing source identifier');
  }
  if (typeof obj.floor_usd !== 'number' || !Number.isSafeInteger(obj.floor_usd) || obj.floor_usd <= 0) {
    throw new SnapshotError('Invalid floor_usd value');
  }
  if (!Array.isArray(obj.protocols) || !Array.isArray(obj.watchlist)) {
    throw new SnapshotError('Expected protocols and watchlist arrays');
  }

  const protocolsList: SnapshotProtocol[] = obj.protocols.map((elem, i) => {
    if (typeof elem !== 'object' || elem === null || Array.isArray(elem)) {
      throw new SnapshotError(`Protocol at index ${i} is not a valid object`);
    }
    const p = elem as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number') {
      throw new SnapshotError(`Protocol ${i} missing required string slug/name or numeric tvl_usd`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });

  return {
    as_of: obj.as_of,
    source: obj.source,
    floor_usd: obj.floor_usd,
    protocols: protocolsList,
    watchlist: obj.watchlist as string[],
  };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const presentSlugs = new Set(board.map(r => r.slug));
  const omitted = snapshot.watchlist.filter(s => !presentSlugs.has(s));
  if (omitted.length > 0) {
    return `Board omitted ${omitted.length} watchlist item(s): ${omitted.slice(0, 5).join(', ')}`;
  }

  const sortedRanks = board.map(r => r.rank).sort((a, b) => a - b);
  for (let idx = 0; idx < sortedRanks.length; idx++) {
    if (sortedRanks[idx] !== idx + 1) {
      return `Sequential rank violation: expected ${idx + 1}, received ${sortedRanks[idx]}`;
    }
  }

  for (let idx = 1; idx < board.length; idx++) {
    if (board[idx]!.implied_value_usd > board[idx - 1]!.implied_value_usd) {
      return `Ranking disorder: row ${idx + 1} implied value exceeds row ${idx}`;
    }
  }

  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `Zero dispersion: all rows share identical valuation of $${board[0]!.implied_value_usd}`;
  }

  for (const row of board) {
    const steps = row.farm_steps;
    if (steps.length < 3 || steps.length > 12) {
      return `Protocol ${row.slug} has invalid step count (${steps.length})`;
    }
    for (const stepStr of steps) {
      if (stepStr.length < 20 || stepStr.length > 600) {
        return `Protocol ${row.slug} step length out of bounds (${stepStr.length} chars)`;
      }
    }
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) {
      return `Protocol ${row.slug} has non-positive implied value (${row.implied_value_usd})`;
    }
  }

  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
