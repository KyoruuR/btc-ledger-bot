# Strategy

The bot trades ETH, SOL and RAY against BTC on 15-minute candles. The score is
final BTC x (1 - worst drawdown), every trade pays a 0.3% fee and must be at
least 20% of total holdings, so the bot trades rarely and keeps most of its
value in BTC unless a trend is well established.

Per asset it keeps two exponential moving averages of the close (fast 12
candles = 3 hours, slow 48 candles = 12 hours) and a short price history.

- **Entry.** Buy 20% of total holdings (the minimum size) only when the trend
  is confirmed twice: the fast EMA is more than 0.3% above the slow EMA, and
  the close is more than 1% above its close 32 candles (8 hours) ago. At most
  one 20% position per asset, so at most ~60% of equity is ever invested.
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
Parameters sit in a flat region: moving the EMA lengths by +/-25% changes the
practice score only in the third decimal.
