# Spend ledger of the feedback round

Ceiling: **$300** for model and image calls (owner's decision, 2026-12-14). Every paid call counts: local pipeline runs, image generation, workflow runs with Claude, games and revisions made on the live site. Stream leads keep their own running total in their stream doc and report it at each milestone; the lead session copies the totals here.

## Shares

| Stream | Share | Reported so far | Notes |
|---|---|---|---|
| A evals | $80 | $55.57 | $16.89 of its own work and $38.68 of evals runs started by accident on ten branches (see the log, 09:25 UTC); one more such run, about $3.80, was still going at 09:35 UTC. $10 moved here from the art share at 09:37 UTC for the ranked runs |
| B visuals | $15 | $3.83 | Pipeline runs that generate state visuals |
| C mechanics | $5 | $0 | |
| D controls | $2 | $5.14 | $1.08 of its own work and $4.06 for two open worlds a restored smoke request started by accident (see the log, 09:25 UTC) |
| E revise | $12 | $1.69 | Real-model revision rounds |
| F gallery | $10 | $8.83 | Real-model reuse runs, embeddings; A's measurement of reuse ($5.84) is counted here |
| G difficulty | $8 | $0.63 | |
| H telemetry | $1 | $0 | |
| I art | $50 | $22.94 | Images; each one is also in `library/ledger.jsonl`. $10 moved to the evals at 09:37 UTC |
| J study | $88 | $12.88 | Rounds A, B and C on the live site ($12 moved to L at 08:15 UTC) |
| K open worlds | $10 | $0 | Added 07:45 UTC from the reserve; real-model checks of open-world fixes |
| L regional games | $12 | $0 | Added 08:15 UTC from the study's share; real-model checks of the regional fixes |
| Reserve | $7 | $0 | Held by the lead session |
| **Total** | **$300** | **$111.51** | |

## Log

Newest last: date, stream, what, dollars.

- 2026-12-14, lead: two calls to check the rotated SubQ key, under $0.01.
- 2026-12-14 07:25 UTC, as reported by the streams: A about $2.00 (image evals on five image models, text suites started), E $0.24 (first real-model revisions), I $0.73 (14 state-visual assets), B, C, D, F, G, H $0. J has not reported round A's cost yet (eight games on the live site; the failed Savant job cost $0).
- 2026-12-14 07:45 UTC, as reported: J $11.28 (round A on the live site: eight jobs, seven games), F $2.46, E $1.11, A about $2.00, I $0.73. Total $17.58.
- 2026-12-14 08:00 UTC, as reported: I $18.90 (653 new library assets, about 80 pictures being redone). Others unchanged. Total $35.75.
- 2026-12-14 08:10 UTC, as reported: A $12.65 (text suites on OpenAI and SubQ models, image evals, Claude models in Actions), G $0.63 (one real-model run). Total $47.03.
- 2026-12-14 08:10 UTC, as reported: I $22.94 (generation and review redos finished: 3,049 assets, +655; two redo requests were declined by the image provider and were not sent again). Total $51.07.
- 2026-12-14 08:25 UTC, as reported with the hand-ins: A $15.47 (adds whole games on the OpenAI line-up and a second gold labeller), F $2.99, J $12.88 (one local run of the failed arctic prompt). Total $56.02.
- 2026-12-14 09:37 UTC, as reported with the freeze hand-ins: A $55.57, B $3.83, D $5.14, E $1.69, F $8.83, G $0.63, H $0, I $22.94, J $12.88; K and L have reported no paid run yet. Total $111.51. Of that, $42.74 was not asked for by anyone: $38.68 for ten runs of the evals workflow that a request file carried onto ten branches, and $4.06 for two open worlds that a restored smoke request started. Both causes are closed (a request now names the branch it is for; the evals workflow starts only on the evals branch). An eleventh evals run was still going on the art branch at 09:35 UTC (about $3.80 more); the lead's session was refused permission to cancel workflow runs and did not work around that.
- 2026-12-14 09:37 UTC, lead: $10 moved from the art share (finished at $22.94 of $60) to the evals share, so that all five suites, image generation included, can be run three times on the Milestone 1 tree and ranked. Creating visuals is the first thing the owner asked the evals to compare, so the image models are not left unranked.
