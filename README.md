# Token Launch Radar — model radar-3

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Jacklovehameimei/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Jacklovehameimei/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Bounty: https://make.fun/bounty/token-radar-01

Entry for make.fun bounty `token-radar-01`: account for all 758 protocols in a
sealed DefiLlama snapshot (2026-11-14) — 198 ranked, 416 already trading, 144
set aside — and rank the pre-token ones by expected value, with a costed farm
plan and verdict for each.

## Model (radar-3): launch value × token odds

`expected value = launch value × token odds`

Both models are fitted from the snapshot alone at run time, on the 525 peers
outside the excluded categories (bridge, liquid staking/restaking, restaked
BTC, CEX), and tested held-out in five slug-hash folds:

- **Launch value** — Huber regression of log10(market cap) on log10(TVL) and
  log10(age + 30) over the 94 peers whose token trades with a recorded cap.
  Held-out median miss ×3.83, against ×5.00 for a flat 0.20×TVL starter.
- **Token odds** — logistic regression of "a token is recorded" on size, age,
  missing listing date, 7-day change, chain count and the category's own
  token rate. Held-out AUC 0.764, Brier 0.202 against a 0.242 base rate.
- **Rank ranges** — 40 seeded bootstrap refits of both models; each row
  carries its 10th–90th percentile rank.
- **Farm verdicts** — FARM (odds ≥ 50% and rank in the top 60), MARGINAL
  (odds ≥ 35%), WAIT otherwise; every plan is costed in gas, hands-on hours
  and a 4%-a-year capital hurdle.

The ranked lane applies the watchlist's own exclusion rule (no wrapped,
staked or bridged product, no exchange product, no versioned pool) to the
whole snapshot: 198 rows, with all 40 watchlist protocols inside it.
Live-token protocols are shown separately at the market's own value, and the
144 set aside are counted by reason, so 198 + 416 + 144 = 758.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

Node 22+, standard library only, no network at run time. The program writes
`board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to
the output directory, deterministically: two runs write identical bytes.
