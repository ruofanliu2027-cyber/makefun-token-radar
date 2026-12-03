# makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ruofanliu2027-cyber/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ruofanliu2027-cyber/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: protocols that record no token, ranked by what a token would be worth if
the protocol's record stayed as it is, each with a concrete farm plan. Built for the
[make.fun token-radar-01 bounty](https://make.fun/bounty/token-radar-01).

## The model

`impliedValueUsd` in `lib/model.ts` scores every protocol from the snapshot's own figures only:

```
implied = round(TVL^0.85 × 0.28 × growth × maturity × breadth)
```

- **TVL, sub-linear (exponent 0.85):** size matters, but a giant does not automatically outrank a grower.
- **Growth:** 1 + the winsorised 7-day TVL change (−50%…+150%) × 0.80.
- **Maturity:** 0.55 → 1.00 over four years running with no token (unknown age counts as one year).
- **Breadth:** +5% per extra chain, up to five.

No protocol name is ever special-cased. Protocols whose token already trades are kept apart in
the dashboard's "Already trading" tab, shown at the market's own value, never mixed into the ranking.

## The board

183 rows: all 40 protocols on the snapshot's watchlist, plus 143 pre-token protocols
below the watchlist floor (excluding exchanges, versioned pools and wrapped/staked/bridged
products). Every row carries a six-step farm plan derived from the protocol's category, chains,
TVL band and age, each step stating what it costs and how long it takes.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22, standard library only, no network at runtime. The program is deterministic: the same
snapshot in, the same bytes out. It writes `board.json`, `data.js`, `dashboard/`,
`screenshots/` and `dossier.json` into the output directory.

## License

MIT — see `LICENSE`.
