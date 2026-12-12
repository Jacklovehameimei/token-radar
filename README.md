# Token Launch Radar — model radar-2

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Jacklovehameimei/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Jacklovehameimei/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Bounty: https://make.fun/bounty/token-radar-01

Entry for make.fun bounty `token-radar-01`: rank the protocols in a sealed
DefiLlama snapshot (2026-11-14) that record no token, by what their launch
would be worth, and show how to farm each one.

## Model (radar-2)

`implied = TVL × 0.20 × growth × maturity`

- **Base 0.20** — the median market-cap-to-TVL ratio of the 129 live-token
  protocols in this same snapshot is 0.205.
- **Growth** — 7-day TVL change clamped to −80%…+200%, weighted 0.8.
- **Maturity** — 0.55 + min(age, 1460 days) / 1460 × 0.60; unknown age = 365 days.

The board covers all 40 watchlist protocols plus 138 pre-token protocols
below the $50M floor that pass the watchlist's own exclusion rule (no wrapped,
staked or bridged product, no exchange product, no versioned pool): 178 rows.
Live-token protocols are shown separately at the market's own value.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

Node 22+, standard library only, no network at run time. The program writes
`board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to
the output directory, deterministically: two runs write identical bytes.
