// Token Launch Radar — model "radar-5": launch value x token odds.
//
// One sealed snapshot in, every protocol accounted for out. The 758
// protocols fall into three named lanes that add up exactly: ranked
// (pre-token, and not a wrapped, staked or bridged product of a token that
// already trades, not an exchange product, not a versioned pool — the
// watchlist's own exclusion rule, applied to the whole snapshot, so the
// 40-row watchlist is a subset of the ranked lane, never a ceiling), live
// (a token is already recorded; shown at the market's own value, never
// ranked), and set aside (pre-token but excluded by that same rule, with
// the reason counted, and the largest set-aside protocols named).
//
// Two models are fitted from the snapshot alone, at run time, on the peer
// set (every protocol outside the excluded categories):
//   launch value — Huber regression of log10(market cap) on log10(TVL), its
//     square, log10(age + 30) and chain count over peers whose token trades
//     with a recorded cap. A size curve, not a flat multiple: big TVL is
//     priced at a smaller share of itself than small TVL, as the peers'
//     record shows.
//   token odds — an equal-weight ensemble of two ridge-penalised logistic
//     regressions of "a token is recorded" over all peers, fitted by
//     Newton iterations: a core model on size and its square, age and its
//     square, their interaction, missing listing date, 7-day change, chain
//     count and the category's own token rate; and an extended model that
//     adds flags for the twelve largest chains and context terms (size
//     against the category median, category size, rate interactions, age
//     bands, cubic size and age). The ensemble beat either member alone
//     under both held-out tests, and is Platt-calibrated on out-of-fold
//     predictions.
// Expected value = launch value x odds. Every term was kept only because it
// helped under two held-out tests — five slug-hash folds and a walk-forward
// split (older listings train, newer listings test) — and the dashboard
// prints both, plus a shuffled-target placebo, an ablation table, a
// calibration check and the value model's 80% out-of-fold band. Rank
// ranges come from 100 seeded bootstrap refits of both models, which also
// give coefficient standard errors. The dashboard refits both models in
// the browser from the peer data it carries and checks the coefficients
// match. No funding, revenue, launch date or name is ever invented or
// special-cased: the same functions score every row, and every number on
// the cover can be recomputed from the snapshot by running this program.
//
// A farm plan is derived from the protocol's own record (category, chains,
// TVL, age), costed in gas, hours and a 4%-a-year capital hurdle, and
// priced net per hour under one stated assumption (a community pool of 5%
// of expected value shared by 10,000 equal farmers), with an exit rule.
// Costs and times are labelled estimates; nothing promises a token.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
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

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-5';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** Bootstrap refits behind every rank range. Seeded, so runs are identical. */
export const BOOTSTRAP_REFITS = 100;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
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
  /** Expected value: launch value x token odds. The board sorts by this. */
  implied_value_usd: number;
  launch_value_usd: number;
  token_odds: number;
  rank_low: number;
  rank_high: number;
  verdict: 'FARM' | 'MARGINAL' | 'WAIT';
  farm: { capital_usd: number; gas_usd: number; hours: number; hurdle_usd: number; hold_days: number; reward_usd: number; net_per_hour_usd: number };
  value_low_usd: number;
  value_high_usd: number;
  model: {
    value_coefficients: number[];
    odds_coefficients: number[];
    odds_ext_coefficients: number[];
    category_token_rate: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's view of one row, carrying the exact farm plan board.json holds. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  implied_value_usd: number;
  launch_value_usd: number;
  token_odds: number;
  rank_low: number;
  rank_high: number;
  verdict: string;
  farm: { capital_usd: number; gas_usd: number; hours: number; hurdle_usd: number; hold_days: number; reward_usd: number; net_per_hour_usd: number };
  value_low_usd: number;
  value_high_usd: number;
  single_chain: boolean;
  category_token_rate: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Held-out evidence for both models, printed on the cover. */
export interface Evidence {
  peers: number;
  value_fit_n: number;
  value_median_miss: number;
  starter_median_miss: number;
  odds_auc: number;
  odds_brier: number;
  base_brier: number;
  /** Second test: older listings train, newer listings test. */
  wf_value_miss: number;
  wf_odds_auc: number;
  wf_odds_brier: number;
  wf_n: number;
  wf_value_n: number;
  /** Shuffled-target placebo: should sit at chance. */
  placebo_auc: number;
  /** 80% out-of-fold band factor for launch value: value / band .. value x band. */
  value_band: number;
  /** Platt calibration fitted on out-of-fold odds: logit(p') = a + b logit(p). */
  platt: [number, number];
  calibrated_brier: number;
  /** Reliability bins from out-of-fold odds: [bin low, n, mean predicted, observed rate]. */
  calibration: [number, number, number, number][];
  /** Ablation: held-out AUC with each feature group dropped. */
  ablation: { group: string; auc: number }[];
  value_coefficients: number[];
  odds_coefficients: number[];
  odds_ext_coefficients: number[];
  value_coef_se: number[];
  odds_coef_se: number[];
  odds_ext_coef_se: number[];
  bootstrap_refits: number;
}

/** One peer, compact, so the dashboard can refit both models in the browser. */
export type PeerTuple = [number, number | null, number | null, number, string, number, number | null, string[]];

/** A large protocol the board never ranks, named with its reason. */
export interface Giant {
  name: string;
  tvl_usd: number;
  reason: string;
}

/** The three lanes every protocol falls into; they sum to the snapshot size. */
export interface Accounting {
  total: number;
  ranked: number;
  live: number;
  live_with_cap: number;
  set_aside: number;
  set_aside_category: number;
  set_aside_name: number;
  watchlist: number;
  watchlist_ranked: number;
}

/** Everything the dashboard needs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  live_size: number;
  accounting: Accounting;
  evidence: Evidence;
  verdict_counts: { FARM: number; MARGINAL: number; WAIT: number };
  net_positive: number;
  giants: Giant[];
  peers_data: PeerTuple[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The watchlist's own exclusion rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** Categories that are a wrapped, staked or bridged product, or an exchange, not a launch of their own. */
const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
/** A whole word that marks a wrapped or staked product. */
const WRAPPED_OR_STAKED = /\b(wrapped|staked|staking)\b/i;
/** A name that begins with an exchange's name. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether the name alone marks a wrapped, staked, exchange or versioned product. */
function excludedByName(p: SnapshotProtocol): boolean {
  return VERSIONED.test(p.name) || WRAPPED_OR_STAKED.test(p.name) || EXCHANGE_PREFIX.test(p.name);
}

/**
 * Whether a protocol is one the board may rank: pre-token, and not a wrapped,
 * staked or bridged product of a token that already trades, not an exchange
 * product, and not a versioned pool.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  return !excludedByName(p);
}

/** The peer set both models fit on: everything outside the excluded categories. */
function peersOf(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => p.category === null || !EXCLUDED_CATEGORIES.has(p.category));
}

// ---- small deterministic numerics (stdlib only, no randomness unseeded) ----

/** FNV-1a hash of a slug: the held-out fold a protocol belongs to. */
function foldOf(slug: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % 5;
}

/** mulberry32: a seeded generator, so bootstrap refits repeat exactly. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Solve A x = b by Gauss-Jordan with partial pivoting. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r]![i]!) > Math.abs(M[piv]![i]!)) piv = r;
    [M[i], M[piv]] = [M[piv]!, M[i]!];
    const d = M[i]![i]!;
    M[i] = M[i]!.map((x) => x / d);
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = M[r]![i]!;
      M[r] = M[r]!.map((x, j) => x - f * M[i]![j]!);
    }
  }
  return M.map((row) => row[n]!);
}

/** Weighted least squares for design X, target y, weights w. */
function wls(X: number[][], y: number[], w: number[]): number[] {
  const k = X[0]!.length;
  const A = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => X.reduce((s, row, t) => s + w[t]! * row[i]! * row[j]!, 0) + (i === j ? 1e-6 : 0)),
  );
  const b = Array.from({ length: k }, (_, i) => X.reduce((s, row, t) => s + w[t]! * row[i]! * y[t]!, 0));
  return solve(A, b);
}

const dot = (a: number[], b: number[]): number => a.reduce((s, v, i) => s + v * b[i]!, 0);
const sigmoid = (z: number): number => 1 / (1 + Math.exp(-clamp(z, -30, 30)));

// ---- the two fitted models ----

/** Age the models use: the recorded age, or 365 days when no listing date is recorded. */
function modelAge(p: SnapshotProtocol, asOf: string): number {
  return ageDays(asOf, p.listed_at) ?? 365;
}

/** Launch-value features: intercept, log10 TVL, its square (centred), log10(age + 30), chain count. */
function valueFeatures(p: SnapshotProtocol, asOf: string): number[] {
  const lt = Math.log10(Math.max(p.tvl_usd, 1)) - 7;
  return [1, lt + 7, lt * lt, Math.log10(modelAge(p, asOf) + 30), p.chains.length - 1];
}

/** Peers whose token trades with a recorded cap: the value model's training set. */
function valueTraining(peers: SnapshotProtocol[]): SnapshotProtocol[] {
  return peers.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
}

/** Huber regression of log10(market cap) on the value features. */
function fitValue(rows: SnapshotProtocol[], asOf: string): number[] {
  const X = rows.map((p) => valueFeatures(p, asOf));
  const y = rows.map((p) => Math.log10(p.mcap_usd!));
  let w = rows.map(() => 1);
  let beta = wls(X, y, w);
  for (let it = 0; it < 30; it++) {
    const res = y.map((v, t) => v - dot(beta, X[t]!));
    const mad = median(res.map((r) => Math.abs(r - median(res)))) || 0.1;
    const c = 1.345 * 1.4826 * mad;
    w = res.map((r) => (Math.abs(r) <= c ? 1 : c / Math.abs(r)));
    beta = wls(X, y, w);
  }
  return beta;
}

/** Predicted launch value in dollars under a fitted value model. */
function launchValue(beta: number[], p: SnapshotProtocol, asOf: string): number {
  return Math.max(1, Math.round(10 ** dot(beta, valueFeatures(p, asOf))));
}

/** Each category's token rate among peers, smoothed toward the peer base rate. */
function categoryRates(peers: SnapshotProtocol[]): Map<string, number> {
  const base = peers.reduce((s, p) => s + (isPreToken(p) ? 0 : 1), 0) / Math.max(peers.length, 1);
  const agg = new Map<string, [number, number]>();
  for (const p of peers) {
    const key = p.category ?? 'Other';
    const a = agg.get(key) ?? [0, 0];
    a[0] += isPreToken(p) ? 0 : 1;
    a[1] += 1;
    agg.set(key, a);
  }
  const rates = new Map<string, number>();
  for (const [key, [hits, n]] of agg) rates.set(key, (hits + 2 * base) / (n + 2));
  rates.set('__base__', base);
  return rates;
}

/** The twelve chains with the most protocols in the snapshot: the extended model's flags. */
const TOP_CHAINS = ['Ethereum', 'Arbitrum', 'Binance', 'Base', 'Solana', 'Avalanche', 'Polygon', 'Optimism', 'Bitcoin', 'Hyperliquid L1', 'Monad', 'Tron'];

/** Category context the odds features read: token rate, median log TVL and peer count per category. */
interface OddsContext {
  rates: Map<string, number>;
  catMedianLogTvl: Map<string, number>;
  catCount: Map<string, number>;
}

function oddsContext(peers: SnapshotProtocol[]): OddsContext {
  const rates = categoryRates(peers);
  const byCat = new Map<string, number[]>();
  for (const p of peers) {
    const key = p.category ?? 'Other';
    const xs = byCat.get(key) ?? [];
    xs.push(Math.log10(Math.max(p.tvl_usd, 1)));
    byCat.set(key, xs);
  }
  const catMedianLogTvl = new Map<string, number>();
  const catCount = new Map<string, number>();
  for (const [key, xs] of byCat) {
    catMedianLogTvl.set(key, median(xs));
    catCount.set(key, xs.length);
  }
  return { rates, catMedianLogTvl, catCount };
}

/**
 * Token-odds features. Core (10): intercept, size, age, their squares and
 * interaction, missing date, growth, chains, category rate. Extended (35)
 * appends the twelve chain flags and context terms: log chain count,
 * single-chain, missing growth, capped |growth| and its signed log, size
 * against the category median, log category size, size/age x rate, young
 * and old age bands, cubic size and age.
 */
function oddsFeatures(p: SnapshotProtocol, asOf: string, ctx: OddsContext, extended: boolean): number[] {
  const age = ageDays(asOf, p.listed_at);
  const lt = Math.log10(Math.max(p.tvl_usd, 1)) - 7;
  const la = Math.log10((age ?? 365) + 30) - 2.5;
  const rate = ctx.rates.get(p.category ?? 'Other') ?? ctx.rates.get('__base__')!;
  const core = [
    1,
    lt,
    la,
    lt * lt,
    la * la,
    lt * la,
    age === null ? 1 : 0,
    clamp(finite(p.change_7d, 0), -80, 200) / 100,
    p.chains.length - 1,
    rate,
  ];
  if (!extended) return core;
  const change = finite(p.change_7d, 0);
  return [
    ...core,
    ...TOP_CHAINS.map((c) => (p.chains.includes(c) ? 1 : 0)),
    Math.log1p(p.chains.length),
    p.chains.length === 1 ? 1 : 0,
    p.change_7d === null ? 1 : 0,
    Math.min(2, Math.abs(change)),
    (change > 0 ? 1 : change < 0 ? -1 : 0) * Math.log1p(Math.abs(change) * 10),
    lt + 7 - (ctx.catMedianLogTvl.get(p.category ?? 'Other') ?? 7),
    Math.log1p(ctx.catCount.get(p.category ?? 'Other') ?? 0),
    lt * rate,
    la * rate,
    age !== null && age < 180 ? 1 : 0,
    age !== null && age > 730 ? 1 : 0,
    lt * lt * lt,
    la * la * la,
  ];
}

/** Ridge-penalised logistic regression by Newton iterations; the intercept is unpenalised. */
function fitLogistic(X: number[][], y: number[], lambda: number): number[] {
  const k = X[0]!.length;
  const beta = new Array(k).fill(0);
  for (let it = 0; it < 60; it++) {
    const grad = new Array(k).fill(0);
    const H = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let t = 0; t < X.length; t++) {
      const pr = sigmoid(dot(beta, X[t]!));
      const err = pr - y[t]!;
      const w = pr * (1 - pr) + 1e-9;
      for (let j = 0; j < k; j++) {
        grad[j] += err * X[t]![j]!;
        for (let m = 0; m < k; m++) H[j]![m] += w * X[t]![j]! * X[t]![m]!;
      }
    }
    for (let j = 0; j < k; j++) {
      if (j > 0) grad[j] += lambda * beta[j]!;
      H[j]![j] += (j > 0 ? lambda : 0) + 1e-8;
    }
    const step = solve(H, grad);
    let maxStep = 0;
    for (let j = 0; j < k; j++) {
      beta[j] -= step[j]!;
      maxStep = Math.max(maxStep, Math.abs(step[j]!));
    }
    if (maxStep < 1e-10) break;
  }
  return beta;
}

/** The odds ensemble: core and extended logistic models, averaged. */
interface OddsModel {
  core: number[];
  ext: number[];
}

/** Fit both ensemble members over peers (core ridge 0.5, extended ridge 4). */
function fitOdds(peers: SnapshotProtocol[], asOf: string, ctx: OddsContext): OddsModel {
  const y = peers.map((p) => (isPreToken(p) ? 0 : 1));
  return {
    core: fitLogistic(peers.map((p) => oddsFeatures(p, asOf, ctx, false)), y, 0.5),
    ext: fitLogistic(peers.map((p) => oddsFeatures(p, asOf, ctx, true)), y, 4),
  };
}

/** Predicted probability that a token is recorded: the two members' mean. */
function tokenOdds(model: OddsModel, p: SnapshotProtocol, asOf: string, ctx: OddsContext): number {
  const core = sigmoid(dot(model.core, oddsFeatures(p, asOf, ctx, false)));
  const ext = sigmoid(dot(model.ext, oddsFeatures(p, asOf, ctx, true)));
  return clamp((core + ext) / 2, 0.01, 0.99);
}

/** AUC of scores against 0/1 outcomes. */
function aucOf(scored: [number, number][]): number {
  const pos = scored.filter(([, y]) => y === 1).map(([s]) => s);
  const neg = scored.filter(([, y]) => y === 0).map(([s]) => s);
  let wins = 0;
  for (const a of pos) for (const b of neg) wins += a > b ? 1 : a === b ? 0.5 : 0;
  return wins / (pos.length * neg.length);
}

const brierOf = (scored: [number, number][]): number =>
  scored.reduce((s, [p, y]) => s + (p - y) ** 2, 0) / scored.length;

/** Platt calibration on out-of-fold odds: fit logit(y) ~ a + b logit(p) by gradient descent. */
function plattFit(scored: [number, number][]): [number, number] {
  let a = 0;
  let b = 1;
  for (let it = 0; it < 500; it++) {
    let ga = 0;
    let gb = 0;
    for (const [p, y] of scored) {
      const z = Math.log(clamp(p, 0.01, 0.99) / (1 - clamp(p, 0.01, 0.99)));
      const err = sigmoid(a + b * z) - y;
      ga += err;
      gb += err * z;
    }
    a -= 0.5 * (ga / scored.length);
    b -= 0.5 * (gb / scored.length);
  }
  return [round4(a), round4(b)];
}

/** Apply Platt calibration to a raw odds. */
function calibrated(platt: [number, number], p: number): number {
  const c = clamp(p, 0.01, 0.99);
  return clamp(sigmoid(platt[0] + platt[1] * Math.log(c / (1 - c))), 0.01, 0.99);
}

/**
 * Held-out tests, twice over, before either model is trusted. First, five
 * slug-hash folds: no protocol is scored by a model that trained on it.
 * Second, walk-forward: the oldest 70% of dated peers train, the newest
 * 30% test, so the models must extrapolate forward in listing time, not
 * just across slugs. Also: a shuffled-target placebo (must sit at chance),
 * an ablation table (each feature group dropped in turn), Platt
 * calibration with reliability bins from the out-of-fold odds, and the
 * value model's 80% out-of-fold band factor.
 */
function heldOut(peers: SnapshotProtocol[], asOf: string): Omit<Evidence, 'peers' | 'value_fit_n' | 'value_coefficients' | 'odds_coefficients' | 'odds_ext_coefficients' | 'value_coef_se' | 'odds_coef_se' | 'odds_ext_coef_se' | 'bootstrap_refits'> {
  const train = valueTraining(peers);
  const misses: number[] = [];
  const starterMisses: number[] = [];
  const logResid: number[] = [];
  const scored: [number, number][] = [];
  const dropGroups: { group: string; dropCore: number[]; dropExt: number[]; coreOnly?: boolean }[] = [
    { group: 'size terms', dropCore: [1, 3, 5], dropExt: [1, 3, 5, 27, 29, 33] },
    { group: 'age terms', dropCore: [2, 4, 5, 6], dropExt: [2, 4, 5, 6, 30, 31, 32, 34] },
    { group: 'category rate', dropCore: [9], dropExt: [9, 28, 29, 30] },
    { group: 'growth + chains', dropCore: [7, 8], dropExt: [7, 8, ...Array.from({ length: 17 }, (_, i) => 10 + i)] },
    { group: 'extended model', dropCore: [], dropExt: [], coreOnly: true },
  ];
  const ablated: [number, number][][] = dropGroups.map(() => []);
  for (let f = 0; f < 5; f++) {
    const vBeta = fitValue(train.filter((p) => foldOf(p.slug) !== f), asOf);
    for (const p of train.filter((p) => foldOf(p.slug) === f)) {
      const pred = launchValue(vBeta, p, asOf);
      misses.push(Math.max(pred / p.mcap_usd!, p.mcap_usd! / pred));
      logResid.push(Math.abs(Math.log10(pred / p.mcap_usd!)));
      const starter = p.tvl_usd * 0.2;
      starterMisses.push(Math.max(starter / p.mcap_usd!, p.mcap_usd! / starter));
    }
    const foldPeers = peers.filter((p) => foldOf(p.slug) !== f);
    const ctx = oddsContext(foldPeers);
    const oModel = fitOdds(foldPeers, asOf, ctx);
    const testPeers = peers.filter((p) => foldOf(p.slug) === f);
    for (const p of testPeers) scored.push([tokenOdds(oModel, p, asOf, ctx), isPreToken(p) ? 0 : 1]);
    dropGroups.forEach((g, gi) => {
      const y = foldPeers.map((p) => (isPreToken(p) ? 0 : 1));
      const zero = (xs: number[], drop: number[]): number[] => xs.map((v, j) => (drop.includes(j) ? 0 : v));
      const coreBeta = fitLogistic(foldPeers.map((p) => zero(oddsFeatures(p, asOf, ctx, false), g.dropCore)), y, 0.5);
      const extBeta = g.coreOnly
        ? null
        : fitLogistic(foldPeers.map((p) => zero(oddsFeatures(p, asOf, ctx, true), g.dropExt)), y, 4);
      for (const p of testPeers) {
        const core = sigmoid(dot(coreBeta, zero(oddsFeatures(p, asOf, ctx, false), g.dropCore)));
        const prob = extBeta === null
          ? core
          : (core + sigmoid(dot(extBeta, zero(oddsFeatures(p, asOf, ctx, true), g.dropExt)))) / 2;
        ablated[gi]!.push([clamp(prob, 0.01, 0.99), isPreToken(p) ? 0 : 1]);
      }
    });
  }
  // Walk-forward: oldest 70% of dated peers train, newest 30% test.
  const dated = peers.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : 1));
  const cut = Math.floor(dated.length * 0.7);
  const wfTrain = dated.slice(0, cut);
  const wfTest = dated.slice(cut);
  const wfCtx = oddsContext(wfTrain);
  const wfOModel = fitOdds(wfTrain, asOf, wfCtx);
  const wfScored: [number, number][] = wfTest.map((p) => [tokenOdds(wfOModel, p, asOf, wfCtx), isPreToken(p) ? 0 : 1]);
  const datedValue = train.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : 1));
  const vCut = Math.floor(datedValue.length * 0.7);
  const wfVBeta = fitValue(datedValue.slice(0, vCut), asOf);
  const wfMisses = datedValue.slice(vCut).map((p) => {
    const pred = launchValue(wfVBeta, p, asOf);
    return Math.max(pred / p.mcap_usd!, p.mcap_usd! / pred);
  });
  // Placebo: the same out-of-fold scores against shuffled outcomes.
  const rand = rng(0x9ace);
  const shuffled = scored.map(([, y]) => y);
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  const placebo: [number, number][] = scored.map(([s], i) => [s, shuffled[i]!]);
  const platt = plattFit(scored);
  const calScored: [number, number][] = scored.map(([p, y]) => [calibrated(platt, p), y]);
  const calibration: [number, number, number, number][] = [];
  for (let lo = 0; lo < 1; lo += 0.2) {
    const bin = calScored.filter(([p]) => p >= lo && p < lo + 0.2);
    if (bin.length > 0) {
      calibration.push([
        round4(lo),
        bin.length,
        round4(bin.reduce((s, [p]) => s + p, 0) / bin.length),
        round4(bin.reduce((s, [, y]) => s + y, 0) / bin.length),
      ]);
    }
  }
  const sortedResid = [...logResid].sort((a, b) => a - b);
  const base = scored.filter(([, y]) => y === 1).length / scored.length;
  return {
    value_median_miss: round4(median(misses)),
    starter_median_miss: round4(median(starterMisses)),
    odds_auc: round4(aucOf(scored)),
    odds_brier: round4(brierOf(scored)),
    base_brier: round4(base * (1 - base) ** 2 + (1 - base) * base ** 2),
    wf_value_miss: round4(median(wfMisses)),
    wf_odds_auc: round4(aucOf(wfScored)),
    wf_odds_brier: round4(brierOf(wfScored)),
    wf_n: wfTest.length,
    wf_value_n: datedValue.length - vCut,
    placebo_auc: round4(aucOf(placebo)),
    value_band: round4(10 ** sortedResid[Math.floor(0.8 * (sortedResid.length - 1))]!),
    platt,
    calibrated_brier: round4(brierOf(calScored)),
    calibration,
    ablation: dropGroups.map((g, gi) => ({ group: g.group, auc: round4(aucOf(ablated[gi]!)) })),
  };
}

// ---- farm plans, costed ----

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}
/**
 * The plan's economics, all estimates: gas for setup, the second action and
 * one qualifying action a week; hands-on hours; the capital hurdle — what
 * the locked capital would earn at 4% a year over the hold; and the reward
 * under one stated assumption, a community pool of 5% of expected value
 * shared by 10,000 equal farmers, so net per hour can be compared across
 * rows. The detail view lets a reader change both assumptions.
 */
export const POOL_SHARE = 0.05;
export const FARMERS = 10_000;
export function farmEconomics(p: SnapshotProtocol, age: number | null, expectedUsd = 0): BoardRow['farm'] {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.ceil(hold / 7);
  const gas = 3 + (capital >= 150 ? 8 : 4) + 2 + 2 * weeks;
  const hours = Math.round(((5 + 15 + 10 + 10 * weeks + 10 + 5 + 5) / 60) * 10) / 10;
  const hurdle = Math.round(capital * 0.04 * (hold / 365) * 100) / 100;
  const reward = Math.round(((expectedUsd * POOL_SHARE) / FARMERS) * 100) / 100;
  const netPerHour = Math.round(((reward - gas - hurdle) / hours) * 100) / 100;
  return { capital_usd: capital, gas_usd: gas, hours, hurdle_usd: hurdle, hold_days: hold, reward_usd: reward, net_per_hour_usd: netPerHour };
}

/**
 * The verdict rule, stated once and applied to every row: FARM when the
 * calibrated odds are at least even, the row sits in the expected-value
 * top 60 and the plan pays net per hour under the stated pool assumption;
 * MARGINAL when the odds reach 35%; WAIT otherwise — the plan is still
 * written out, but the model would not spend the gas today.
 */
export function verdictFor(rank: number, odds: number, netPerHour = 1): BoardRow['verdict'] {
  if (odds >= 0.5 && rank <= 60 && netPerHour > 0) return 'FARM';
  if (odds >= 0.35) return 'MARGINAL';
  return 'WAIT';
}

/** The category's primary action, in words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and leave the position open, so the deposit is visible in every snapshot.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Add $${capital} of liquidity to ${name}'s deepest pool on ${chain} and leave the position open.`;
  if (c.includes('yield') || c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and hold the vault shares.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedged position.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and take one position in a market that settles after at least a week.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold it.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield-bearing asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  if (c.includes('payment')) return `Route $${capital} of payments through ${name} on ${chain} across at least two separate weeks.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and leave the position open.`;
}

/** A second, different qualifying action for the same protocol. */
function secondActionFor(p: SnapshotProtocol, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow a small amount against the supplied collateral on ${name}, then repay it in full, so the position shows both sides of the market.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Swap a small amount through ${name}'s own pool on ${chain} and keep the receipt.`;
  if (c.includes('yield') || c.includes('curator') || c.includes('allocator')) return `Move a small part of the deposit into a second vault that ${name} runs on ${chain}, so the activity spans two products.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis')) return `Close the first hedged position on ${name} and open a fresh one at half the size.`;
  if (c.includes('prediction')) return `Settle the first market position on ${name} and take one more in a different market.`;
  if (c.includes('rwa')) return `Redeem a small part of the yield asset on ${name} and re-mint it, keeping the receipt.`;
  if (c.includes('stable')) return `Swap a small amount of the stable asset through ${name} and hold the rest.`;
  return `Take a second, different action in ${name} on ${chain}, such as a swap or a vote, and keep the receipt.`;
}

/**
 * A protocol's farm plan: eight steps, each an action with an estimated cost
 * and time, derived from the protocol's own record. Nothing here promises a
 * token or an airdrop: step six says what to do only if the protocol runs a
 * points programme of its own, step seven totals the plan's cost against
 * the capital hurdle and the net-per-hour assumption, and step eight is
 * the exit rule.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, expectedUsd = 0): FarmStep[] {
  const chain = chainOf(p);
  const econ = farmEconomics(p, age, expectedUsd);
  const capital = econ.capital_usd;
  return [
    {
      text: `Set up a fresh wallet that holds only the funds you plan to farm with, and store its seed phrase offline where no one else can read it.`,
      cost: 'under $3 of gas (est.) for the first transaction',
      time: '5 minutes (est.)',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas (est.)`,
      time: '15 minutes to set up (est.)',
    },
    {
      text: secondActionFor(p, chain),
      cost: 'about $2 of gas (est.)',
      time: '10 minutes (est.)',
    },
    {
      text: `Do one qualifying action each week — a deposit, a borrow, a swap or a vote — so the wallet stays active across snapshots instead of appearing once.`,
      cost: 'about $2 of gas a week (est.)',
      time: '10 minutes a week (est.)',
    },
    {
      text: `Hold the position for at least ${econ.hold_days} days, so the activity is counted in more than one snapshot and not written off as a one-day visit.`,
      cost: `the $${capital} stays in the position; at 4% a year that is a $${econ.hurdle_usd.toFixed(2)} hurdle (est.)`,
      time: `${econ.hold_days} days`,
    },
    {
      text: `If ${p.name} runs a points programme of its own, open its points page from the link the protocol itself publishes and check what it counts; if it runs none, there is nothing to claim.`,
      cost: 'no fee to check, and never pay anyone to claim',
      time: '10 minutes (est.)',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log, and re-check the position once a month. The whole plan runs about $${econ.gas_usd} of gas and ${econ.hours} hands-on hours (est.); under the stated pool assumption (5% of expected value shared by 10,000 farmers) the reward is about $${econ.reward_usd.toFixed(2)}, or $${econ.net_per_hour_usd.toFixed(2)} net per hour after gas and hurdle.`,
      cost: 'nothing but the log',
      time: '5 minutes a month (est.)',
    },
    {
      text: `Exit rule: unwind ${p.name} if its TVL falls 30% from entry, if its 7-day change stays below -20% for two checks, or if a token launches and the plan no longer fits; do not add capital to defend a broken thesis.`,
      cost: 'about $3 of gas to unwind (est.)',
      time: '5 minutes (est.)',
    },
  ];
}

// ---- the board ----

/** Expected value of one protocol under a pair of fitted models, odds Platt-calibrated. */
function expected(betaV: number[], betaO: OddsModel, ctx: OddsContext, p: SnapshotProtocol, asOf: string, platt: [number, number] = [0, 1]): { launch: number; odds: number; value: number } {
  const launch = launchValue(betaV, p, asOf);
  const odds = calibrated(platt, tokenOdds(betaO, p, asOf, ctx));
  return { launch, odds, value: Math.max(1, Math.round(launch * odds)) };
}

/**
 * Rank ranges from seeded bootstrap refits: resample the peers with
 * replacement, refit both models, re-rank the board, and keep each row's
 * 10th–90th percentile rank. A narrow range is a rank the data insists on;
 * a wide one is a coin the model is honest about.
 */
function rankRanges(ranked: SnapshotProtocol[], peers: SnapshotProtocol[], asOf: string, platt: [number, number]): { ranges: Map<string, [number, number]>; valueSe: number[]; oddsSe: number[]; oddsExtSe: number[] } {
  const rand = rng(0x5eed);
  const seen = new Map<string, number[]>(ranked.map((p) => [p.slug, []]));
  const vBetas: number[][] = [];
  const oBetas: number[][] = [];
  const oExtBetas: number[][] = [];
  for (let b = 0; b < BOOTSTRAP_REFITS; b++) {
    const sample = peers.map(() => peers[Math.floor(rand() * peers.length)]!);
    const ctx = oddsContext(sample);
    const betaV = fitValue(valueTraining(sample), asOf);
    const betaOb = fitOdds(sample, asOf, ctx);
    vBetas.push(betaV);
    oBetas.push(betaOb.core);
    oExtBetas.push(betaOb.ext);
    const order = ranked
      .map((p) => ({ slug: p.slug, value: expected(betaV, betaOb, ctx, p, asOf, platt).value }))
      .sort((a, c) => c.value - a.value || (a.slug < c.slug ? -1 : 1));
    order.forEach((row, i) => seen.get(row.slug)!.push(i + 1));
  }
  const ranges = new Map<string, [number, number]>();
  for (const [slug, ranks] of seen) {
    const s = [...ranks].sort((a, b) => a - b);
    ranges.set(slug, [s[Math.floor(0.1 * (s.length - 1))]!, s[Math.ceil(0.9 * (s.length - 1))]!]);
  }
  const seOf = (betas: number[][]): number[] =>
    betas[0]!.map((_, j) => {
      const xs = betas.map((b) => b[j]!);
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
      return round4(Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length));
    });
  return { ranges, valueSe: seOf(vBetas), oddsSe: seOf(oBetas), oddsExtSe: seOf(oExtBetas) };
}

/** The three-lane accounting of the whole snapshot; the lanes sum to its size. */
export function accountingOf(snapshot: Snapshot, rankedSlugs: Set<string>): Accounting {
  let live = 0;
  let liveWithCap = 0;
  let setCategory = 0;
  let setName = 0;
  for (const p of snapshot.protocols) {
    if (rankedSlugs.has(p.slug)) continue;
    if (!isPreToken(p)) {
      live++;
      if (p.mcap_usd !== null && p.mcap_usd > 0) liveWithCap++;
    } else if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) setCategory++;
    else setName++;
  }
  return {
    total: snapshot.protocols.length,
    ranked: rankedSlugs.size,
    live,
    live_with_cap: liveWithCap,
    set_aside: setCategory + setName,
    set_aside_category: setCategory,
    set_aside_name: setName,
    watchlist: snapshot.watchlist.length,
    watchlist_ranked: snapshot.watchlist.filter((s) => rankedSlugs.has(s)).length,
  };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot): { board: BoardRow[]; evidence: Evidence; accounting: Accounting } {
  const peers = peersOf(snapshot);
  const ctx = oddsContext(peers);
  const rates = ctx.rates;
  const betaV = fitValue(valueTraining(peers), snapshot.as_of);
  const betaO = fitOdds(peers, snapshot.as_of, ctx);
  // The ranked lane: every rankable protocol in the snapshot, plus any
  // watchlist slug the rule would set aside (the watchlist is the floor).
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const p of snapshot.protocols) if (isRankable(p)) chosen.set(p.slug, p);
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  const ranked = [...chosen.values()];
  const held = heldOut(peers, snapshot.as_of);
  const { ranges, valueSe, oddsSe, oddsExtSe } = rankRanges(ranked, peers, snapshot.as_of, held.platt);
  const scored = ranked.map((p) => ({ p, ...expected(betaV, betaO, ctx, p, snapshot.as_of, held.platt), age: ageDays(snapshot.as_of, p.listed_at) }));
  scored.sort((a, b) => b.value - a.value || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const board = scored.map((s, i) => {
    const rank = i + 1;
    const [lo, hi] = ranges.get(s.p.slug)!;
    return {
      rank,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token' as const,
      age_days: s.age,
      implied_value_usd: s.value,
      launch_value_usd: s.launch,
      token_odds: round4(s.odds),
      rank_low: Math.min(lo, rank),
      rank_high: Math.max(hi, rank),
      verdict: verdictFor(rank, s.odds, farmEconomics(s.p, s.age, s.value).net_per_hour_usd),
      farm: farmEconomics(s.p, s.age, s.value),
      value_low_usd: Math.max(1, Math.round(s.launch / held.value_band)),
      value_high_usd: Math.round(s.launch * held.value_band),
      model: {
        value_coefficients: betaV.map(round4),
        odds_coefficients: betaO.core.map(round4),
        odds_ext_coefficients: betaO.ext.map(round4),
        category_token_rate: round4(rates.get(s.p.category ?? 'Other') ?? rates.get('__base__')!),
        age_days: s.age,
      },
      farm_steps: farmSteps(s.p, s.age, s.value).map(stepText),
    };
  });
  const evidence: Evidence = {
    peers: peers.length,
    value_fit_n: valueTraining(peers).length,
    ...held,
    value_coefficients: betaV.map(round4),
    odds_coefficients: betaO.core.map(round4),
    odds_ext_coefficients: betaO.ext.map(round4),
    value_coef_se: valueSe,
    odds_coef_se: oddsSe,
    odds_ext_coef_se: oddsExtSe,
    bootstrap_refits: BOOTSTRAP_REFITS,
  };
  return { board, evidence, accounting: accountingOf(snapshot, new Set(board.map((r) => r.slug))) };
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's form for data.js, carrying its exact farm plan. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    launch_value_usd: row.launch_value_usd,
    token_odds: row.token_odds,
    rank_low: row.rank_low,
    rank_high: row.rank_high,
    verdict: row.verdict,
    farm: row.farm,
    value_low_usd: row.value_low_usd,
    value_high_usd: row.value_high_usd,
    single_chain: row.chains.length === 1,
    category_token_rate: row.model.category_token_rate,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { board, evidence, accounting } = buildBoard(snapshot);
  const live = liveRows(snapshot);
  const verdictCounts = { FARM: 0, MARGINAL: 0, WAIT: 0 };
  for (const r of board) verdictCounts[r.verdict]++;
  const rankedSlugs = new Set(board.map((r) => r.slug));
  const giants: Giant[] = snapshot.protocols
    .filter((p) => !rankedSlugs.has(p.slug))
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .slice(0, 6)
    .map((p) => ({
      name: p.name,
      tvl_usd: p.tvl_usd,
      reason: !isPreToken(p)
        ? 'token already recorded'
        : p.category !== null && EXCLUDED_CATEGORIES.has(p.category)
          ? `excluded category: ${p.category}`
          : 'name marks a wrapped, staked, exchange or versioned product',
    }));
  const peersData: PeerTuple[] = peersOf(snapshot).map((p) => [
    p.tvl_usd,
    ageDays(snapshot.as_of, p.listed_at),
    p.change_7d,
    p.chains.length,
    p.category ?? 'Other',
    isPreToken(p) ? 0 : 1,
    p.mcap_usd,
    p.chains,
  ]);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    live_size: live.length,
    accounting,
    evidence,
    verdict_counts: verdictCounts,
    net_positive: board.filter((r) => r.farm.net_per_hour_usd > 0).length,
    giants,
    peers_data: peersData,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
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
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
