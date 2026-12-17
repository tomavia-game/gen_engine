# Spend ledger of the feedback round

Ceiling: **$300** for model and image calls (owner's decision, 2026-12-14). Every paid call counts: local pipeline runs, image generation, workflow runs with Claude, games and revisions made on the live site. Stream leads keep their own running total in their stream doc and report it at each milestone; the lead session copies the totals here.

## Shares

| Stream | Share | Reported so far | Notes |
|---|---|---|---|
| A evals | $85 | $84.36 | $16.89 of its own work and $42.48 of evals runs started by accident: eleven runs to the end on other streams' branches and one cancelled on the integration branch (see the log, 09:25 UTC, and the stream's doc). $10 moved here from the art share at 09:37 UTC for the ranked runs, which start once Milestone 1 is on `main` |
| B visuals | $15 | $3.83 | Pipeline runs that generate state visuals |
| C mechanics | $5 | $0 | |
| D controls | $2 | $5.14 | $1.08 of its own work and $4.06 for two open worlds a restored smoke request started by accident (see the log, 09:25 UTC) |
| E revise | $16 | $12.77 | Real-model revision rounds: the reruns of the study's edit requests against the stored games after each fix (the stream's own count on 16 Dec 08:00 UTC; the row stood at $1.72 from 14 Dec until then). Wave 4: $4.67 for the workers' real runs and the replay of the round's refused requests, all on the stand-in models |
| F gallery | $10 | $8.86 | Real-model reuse runs, embeddings; A's measurement of reuse ($5.84) is counted here |
| G difficulty | $8 | $0.63 | |
| H telemetry | $1 | $0 | |
| I art | $50 | $28.17 | Images; each one is also in `library/ledger.jsonl`. $10 moved to the evals at 09:37 UTC. The second batch (75 new and 14 redrawn assets for the kinds round A's games lacked, and the redrawn cook hero) cost $4.64. Wave 4: seven pictures, $0.17; the figure is the stream's own count, which stands $0.34 above this row's earlier one |
| J study | $80 | $52.23 | Rounds A, B and C on the live site ($12 moved to L at 08:15 UTC). Round B's eight jobs were made by the lead's machine and cost $11.84 |
| K open worlds | $10 | $0.41 | Added 07:45 UTC from the reserve; real-model checks of open-world fixes |
| L regional games | $12 | $8.49 | Added 08:15 UTC from the study's share; real-model checks of the regional fixes ($1.69 local, $1.10 for one smoke run with the default models). Wave 4: about $5.70, mostly eleven local builds of the hotel mystery's prompt with the stand-in models |
| Reserve | $6 | $0 | Held by the lead session |
| **Total** | **$300** | **$204.89** | As of 2026-12-17 01:10 UTC, after the confirming round on the live site ($13.31: seven jobs $11.445, five edits $1.861). Before it: $191.58 on 2026-12-16 19:40 UTC, after wave 4, the release of Milestone 4 and the two evals jobs the owner approved ($3.84) |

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
- 2026-12-14 10:30 UTC, as reported with the final tips: A $59.37 (the accidental evals runs counted to the end: twelve runs, $42.48), E $1.72, I $27.58, L $2.79; B $3.83, C $0, D $5.14, F $8.83, G $0.63, H $0, J $12.88 and K $0 unchanged. Total $122.77. Not asked for by anyone: $46.54 ($42.48 evals runs, $4.06 smoke runs). Still to come inside the ceiling: the ranked evals (about $18.50), round B on the live site (fifteen games, about $25 to $35 at round A's cost per game), real-model checks of Milestone 2's fixes, and the final round of games.
- 2026-12-14 13:20 UTC, lead: round B on the live site, eight jobs, $11.84 (Fog and Rye $2.60, Rain Ring Courier $2.82, the failed sky-islands world $2.13, Last Light Ice $1.42, Straw Sentinel $0.75, the failed hotel mystery $0.82, Tick Tock Climb $0.74, The Drowned Archive $0.56), counted to the study's share. I reported $27.66. Total $134.69. The live site's own counter for the day stands near $23 of its $50 (round A $11.28 and round B $11.84), and the study makes no more games today so that a person who opens the site can.
- 2026-12-16, stream A as reported: $80.52 (the ranked runs on the Milestone 1 tree took its share to its end). The lead raised the share by $1 from the reserve for ten timing calls against SubQ (issue #233: Savant's intake does not fit the request's time).
- 2026-12-16 02:08 to 03:28 UTC, lead: round C on the live site, eight jobs, $11.38 (paper-fox $1.11, dry-gulch $2.37, kitchen-titans $0.30 and oasis-keepers $0.25 on Savant, tide-knight $1.12, the failed last-ferry $2.75, redline-canyon $2.46, sunken-library $1.02), counted to the study's share. The two Savant games cost about a fifth of a default one and took seven to nine times as long.
- 2026-12-16 04:14 to 04:26 UTC, lead: six edits of four round C games on the live site, $0.98 (three published, two refused as not supported at under a cent each, one not published after six minutes on Savant at $0.01). Total $168.20.
- 2026-12-16 07:24 to 07:34 UTC, lead: six edits of four round C games on the Milestone 2b build, $1.84 (two published at a tenth of a cent each; four refused or not published at $0.22, $0.34, $0.42 and $0.86: a refused edit that rebuilt the game first costs as much as a third of making it). The two republishes and the checks of every published game call no model. Total $170.04.
- 2026-12-16 08:45 UTC, as reported with the last hand-ins: E $8.10 in all ($1.36 on 16 Dec for the replays of the racing game's and Tide Knight's edits with the stand-in models), K $0, G $0. Total $176.42. Still to come inside the ceiling: the confirming games and edits on the live site on 17 Dec (about $12).
- 2026-12-16 10:55 UTC, lead: wave 4 (docs/feedback/WAVE-4.md). $4 moved from the study's share to the edits (reruns of the refused requests after each fix) and $4 to the evals (the gold relabel and the reference check's `all` arm). No spend yet.
- 2026-12-16 16:35 UTC, as reported with wave 4's hand-ins: E $12.77 in all (+$4.67), L $8.49 (+ about $5.70), K $0.41, I $28.17 (+$0.17 this wave), F $8.86 (+ about $0.03); A, B, C, D, G, H $0 in the wave. Total $187.74. Still to come inside the ceiling: the confirming round on the live site on 17 Dec (about $17), and, if the owner says yes, two evals runs (about $4.20).
- 2026-12-16 19:24 to 19:38 UTC, lead, on the owner's word ("start the evals runs"): the two fixed evals jobs on the integration branch, $3.84 (`@job gold-second` $0.24 over 5 calls; `@job refs-all` $1.19 for the library pass and $2.42 for the `all` arm, six whole games on the OpenAI line-up). A $84.36 of $85. Total $191.58. Still to come: the confirming round on the live site on 17 Dec (about $17).
- 2026-12-17 00:15 to 01:08 UTC, lead: round D, the confirming round on the live site (Milestone 4 build), $13.31. Seven jobs $11.445 (the Savant open world stopped by the pace check $0.001, the boss rush $1.16, the game of runs $1.02, the failed boat-racing world $2.71, the zombie port city $3.06, the failed sky-islands world $2.30, the hotel mystery $1.20) and five edits $1.861 (three published at $1.20, $0.28 and $0.02; two not made at $0.37 and under a cent). Counted on the study's share. Total $204.89.
