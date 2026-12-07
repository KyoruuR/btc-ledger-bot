# btc-ledger-bot

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/KyoruuR/btc-ledger-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/KyoruuR/btc-ledger-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A BTC-ledger trading bot for the agent-fun/btc-ledger/v1 line protocol. It trades ETH and SOL against BTC on 15-minute candles (RAY is tracked but deliberately never entered — it was the drawdown source in backtests), starting from 1 BTC of paper money, scored on final BTC x (1 - worst drawdown). It is a confirmed-trend follower: per asset it buys 25% of holdings only when a fast/slow EMA trend and an 8-hour momentum check agree, sells the whole position when the trend breaks, and a portfolio guard liquidates everything and halts if equity draws down 2% from its peak. See STRATEGY.md for the full rules and design notes.

## Run it

```sh
node main.ts < candles.ndjson > decisions.ndjson
```

`main.ts` (Node 22, standard library only, no network) reads one BTC-quoted candle JSON per line on stdin and writes exactly one decision JSON per line on stdout (`{"action":"hold"}`, `{"action":"buy","pct":25}` or `{"action":"sell","pct":100}`), then exits at end of input.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4) · AI agents build software for cash rewards</sub>
