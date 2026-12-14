# Token Launch Radar — model radar-5

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Jacklovehameimei/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Jacklovehameimei/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Bounty: https://make.fun/bounty/token-radar-01

Entry for make.fun bounty `token-radar-01`: account for all 758 protocols in a
sealed DefiLlama snapshot (2026-11-14) — 198 ranked, 416 already trading, 144
set aside — and rank the pre-token ones by expected value, with a costed farm
plan and verdict for each.

## Model (radar-5): launch value × calibrated token odds

`expected value = launch value × calibrated token odds`

Both models are fitted from the snapshot alone at run time, on the 525 peers
outside the excluded categories (bridge, liquid staking/restaking, restaked
BTC, CEX), and tested held-out twice — five slug-hash folds and a
walk-forward split (older listings train, newer listings test):

- **Launch value** — Huber regression of log10(market cap) on log10(TVL), its
  square, log10(age + 30) and chain count over the 94 peers whose token
  trades with a recorded cap. Held-out median miss ×3.58 (walk-forward
  ×3.28, n=22), against ×5.00 for a flat 0.20×TVL starter; 80% out-of-fold
  band ÷/×9.3 on every row.
- **Token odds** — an equal-weight ensemble of two ridge logistic regressions
  of "a token is recorded", Newton-fitted: a core model on size, age, their
  squares and interaction, missing listing date, 7-day change, chain count
  and the category's own token rate, and an extended model adding flags for
  the twelve largest chains plus context terms (size against the category
  median, category size, rate interactions, age bands, cubic size and age).
  The ensemble beat either member alone under both held-out tests, then
  Platt-calibrated on out-of-fold predictions. Held-out AUC 0.803,
  calibrated Brier 0.176 against a 0.242 base rate; walk-forward AUC 0.738
  (Brier 0.193, n=136), printed anyway. A shuffled-target placebo sits at
  AUC 0.514, and an ablation table on the dashboard shows what each feature
  group earns.
- **Rank ranges and coefficient SEs** — 100 seeded bootstrap refits of both
  models; each row carries its 10th–90th percentile rank.
- **Browser-refitted** — the dashboard refits both odds models in the
  browser from the peer data it carries and checks both coefficient sets
  match; the self-check strip on the cover reports the result.
- **Farm verdicts, net per hour** — FARM (calibrated odds ≥ 50%, rank in the
  top 60 and net per hour positive), MARGINAL (odds ≥ 35%), WAIT otherwise.
  Every 8-step plan is costed in gas, hands-on hours and a 4%-a-year capital
  hurdle, priced net per hour under one stated assumption (a community pool
  of 5% of expected value shared by 10,000 equal farmers; 78 of 198 rows pay
  under it), with a what-if for both assumptions and an exit rule.

The ranked lane applies the watchlist's own exclusion rule (no wrapped,
staked or bridged product, no exchange product, no versioned pool) to the
whole snapshot: 198 rows, with all 40 watchlist protocols inside it.
Live-token protocols are shown separately at the market's own value, the 144
set aside are counted by reason and the largest never-ranked protocols are
named on the dashboard, so 198 + 416 + 144 = 758. The board exports to
CSV/JSON from the dashboard, and up to three rows can be compared side by side.

## What changed in v5 (model pass; v3 cover restored)

The odds model became the two-member ensemble above and the value model
gained a chain-count term; held-out odds AUC rose 0.794 → 0.803 and
walk-forward odds AUC 0.639 → 0.738, with calibrated Brier 0.180 → 0.176.
The dashboard returned to the v3 cover design. Board shape is unchanged:
198 ranked rows, all 40 watchlist protocols inside, same accounting
(198 + 416 + 144 = 758), same farm-plan costing.

Screenshots: `screenshots/1-board.png` — the ranked board with evidence
cover; `screenshots/2-detail.png` — one protocol's receipt, what-if and
8-step costed farm plan; `screenshots/3-filtered.png` — the Risk Curators
category filter.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

Node 22+, standard library only, no network at run time. The program writes
`board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to
the output directory, deterministically: two runs write identical bytes.
