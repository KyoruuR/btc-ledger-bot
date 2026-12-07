# Strategy

The bot trades ETH and SOL against BTC on 15-minute candles (RAY is tracked
but never entered — see the design notes). The score is final BTC x
(1 - worst drawdown), every trade pays a 0.3% fee and must be at least 20% of
total holdings, so the bot trades rarely and keeps most of its value in BTC
unless a trend is well established.

Per asset it keeps two exponential moving averages of the close (fast 12
candles = 3 hours, slow 48 candles = 12 hours) and a short price history.

- **Entry.** Buy 25% of total holdings only when the trend is confirmed
  twice: the fast EMA is more than 0.2% above the slow EMA, and the close is
  more than 0.75% above its close 32 candles (8 hours) ago. At most one
  position per asset, so at most ~50% of equity is ever invested.
- **Exit.** Sell the whole position when the fast EMA falls back below the
  slow EMA. After an exit the asset cools down for 8 candles before it can be
  bought again, which damps whipsaw re-entries.
- **Portfolio guard.** The bot mirrors its own ledger state (balances,
  quantities, pending fills at the next candle's open) and tracks its equity
  and its peak. If equity falls 2% below the peak, it sells every position on
  each asset's next line and halts for the rest of the run. This caps the
  drawdown factor of the score in a hostile window at the cost of giving up
  later recoveries.

Design notes: on the practice window the kit's one-candle momentum baseline
scores ~0.62 (440 trades; fees and whipsaw destroy it) and plain buy-and-hold
scores ~1.03 in that rising window but ~0.89 on an inverted (falling) copy of
the same window. Short-horizon returns show slight negative autocorrelation
and no edge that survives the 0.3% fee, so the only edge this bot pursues is
multi-hour regime persistence, entered late and exited on trend failure.

Iteration 2 (after the first submission) re-validated the design with a
Monte Carlo block bootstrap: hundreds of synthetic 3-day windows resampled
from the practice bars' own per-step open/close ratios, plus inverted and
time-reversed copies of the practice window as downtrend stress tests. That
replay showed RAY — the thinnest, most volatile leg — was the source of most
drawdown: removing it, sizing the remaining two positions at 25% and slightly
loosening the entry confirmation lifted the bootstrap median and 10th
percentile and both stress tests, at a small cost to the practice-window
score itself. Changes that only helped the single practice window
(pyramiding, cross-sectional strongest-only entry, EMA retunes) were tested
and rejected.
