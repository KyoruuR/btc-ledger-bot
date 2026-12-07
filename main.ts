// BTC Ledger bot: confirmed-trend follower with a portfolio drawdown guard.
//
// Strategy (see STRATEGY.md): it trades ETH and SOL only (all quoted in BTC), keeping two EMAs of the
// close per asset (fast 12, slow 48 candles). RAY is deliberately not traded: in the practice data it
// was the thinnest, most volatile leg and the source of most drawdown (a Monte Carlo block-bootstrap
// replay over the practice bars confirmed that dropping it lifts the score distribution's left tail
// and both downtrend stress tests). It buys 25% of total holdings only when the trend is confirmed
// twice over: the fast EMA is more than 0.2% above the slow EMA AND the close is more than 0.75% above
// its close 32 candles (8 hours) ago. It sells the whole position when the fast EMA falls back below
// the slow EMA, then waits 8 candles before re-entering that asset. A portfolio guard watches the
// bot's own equity (tracked by mirroring the ledger's fills): if equity falls 2% below its peak,
// every position is sold and the bot halts for the rest of the run, protecting the score's
// (1 - worst drawdown) factor.
// One file, no imports, erasable TypeScript only; deterministic: no randomness, no clock, no network.

const STEP_MS = 15 * 60_000;
const FAST = 12;
const SLOW = 48;
const ENTRY_RATIO = 0.002; // fast EMA must exceed slow EMA by this fraction
const RET_LEN = 32; // candles of momentum confirmation (8 hours)
const RET_THR = 0.0075; // close must be >0.75% above the close RET_LEN candles ago
const BUY_PCT = 25; // trade size as % of total holdings (the ledger minimum is 20)
const NO_TRADE = new Set(['RAY']); // assets tracked but never entered (see header)
const COOLDOWN = 8; // candles after an exit before re-entry
const GUARD_DD = 0.02; // equity drawdown from peak that liquidates and halts
const FEE_KEEP = 0.997; // 1 - 0.3% fee
const HOLD = { action: 'hold' } as const;

interface AssetState {
  ef: number | null;
  es: number | null;
  closes: number[];
  qty: number; // in 10^-12 units of the asset (float mirror of the ledger)
  pending: { side: 'buy' | 'sell'; amount: number; t: number } | null; // amount: pBTC spend (buy) or qty (sell)
  cool: number;
}

const states = new Map<string, AssetState>();
const latest = new Map<string, number>(); // latest close per asset, pBTC
let btc = 1e12; // pBTC (float mirror of the ledger balance)
let peakEq = 1e12;
let halted = false;

function stateFor(asset: string): AssetState {
  let s = states.get(asset);
  if (s === undefined) {
    s = { ef: null, es: null, closes: [], qty: 0, pending: null, cool: 0 };
    states.set(asset, s);
  }
  return s;
}

function equity(): number {
  let e = btc;
  for (const [a, s] of states) {
    if (s.qty > 0) {
      const p = latest.get(a);
      if (p !== undefined) e += (s.qty * p) / 1e12;
    }
  }
  return e;
}

async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

function decide(line: string): object {
  let c: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, open, close } = c;
  if (typeof asset !== 'string' || !Number.isSafeInteger(t) || typeof open !== 'string' || typeof close !== 'string' || !/^[0-9]{1,20}$/.test(open) || !/^[0-9]{1,20}$/.test(close)) return HOLD;
  const s = stateFor(asset);
  const openN = Number(open);
  const closeN = Number(close);
  const tt = t as number;

  // A pending order fills at this candle's open, only when this is the very next step.
  if (s.pending !== null && tt === s.pending.t + STEP_MS) {
    if (s.pending.side === 'buy') {
      const q = (s.pending.amount * FEE_KEEP * 1e12) / openN;
      if (q > 0) {
        btc -= s.pending.amount;
        s.qty += q;
      }
    } else {
      const q = Math.min(s.pending.amount, s.qty);
      if (q > 0) {
        btc += ((q * openN) / 1e12) * FEE_KEEP;
        s.qty -= q;
      }
    }
  }
  s.pending = null;
  latest.set(asset, closeN);

  // Trend state.
  const kf = 2 / (FAST + 1);
  const ks = 2 / (SLOW + 1);
  s.ef = s.ef === null ? closeN : s.ef + kf * (closeN - s.ef);
  s.es = s.es === null ? closeN : s.es + ks * (closeN - s.es);
  s.closes.push(closeN);
  if (s.closes.length > 96) s.closes.splice(0, s.closes.length - 96); // only the RET_LEN lookback is ever read; keep memory bounded
  if (s.cool > 0) s.cool -= 1;

  // Portfolio drawdown guard.
  const eq = equity();
  if (eq > peakEq) peakEq = eq;
  if (!halted && eq < peakEq * (1 - GUARD_DD)) halted = true;

  const ratio = s.ef / s.es - 1;
  const held = s.qty > 0;

  if (held) {
    if (halted || ratio < 0) {
      s.pending = { side: 'sell', amount: s.qty, t: tt };
      s.cool = COOLDOWN;
      return { action: 'sell', pct: 100 };
    }
    return HOLD;
  }

  // Entry: doubly confirmed uptrend only.
  if (halted || s.cool > 0) return HOLD;
  if (NO_TRADE.has(asset)) return HOLD;
  let positions = 0;
  for (const os of states.values()) if (os.qty > 0) positions += 1;
  if (positions >= 3) return HOLD;
  if (ratio <= ENTRY_RATIO) return HOLD;
  if (s.closes.length <= RET_LEN) return HOLD;
  const ref = s.closes[s.closes.length - 1 - RET_LEN];
  if (closeN / ref - 1 <= RET_THR) return HOLD;
  let waiting = 0;
  for (const os of states.values()) if (os.pending !== null && os.pending.side === 'buy') waiting += os.pending.amount;
  const spend = (eq * BUY_PCT) / 100;
  if (spend > btc - waiting) return HOLD;
  s.pending = { side: 'buy', amount: spend, t: tt };
  return { action: 'buy', pct: BUY_PCT };
}

for await (const line of stdinLines()) {
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`)) await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
}
