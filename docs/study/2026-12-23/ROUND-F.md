# Round F: ten games on new subjects (from 23 December 2026)

Ten games on subjects and kinds the earlier rounds did not cover, made on the live site with the default models and played by the bots and by the scripted player in the real browser. The game list is `scripts/study/rounds/f/`. Issues carry the label `study-2026-12-23` (`issues-f.json`).

| Game | Asked for | Result | Time, cost | Ending reached in the browser by play |
|---|---|---|---|---|
| rooftop-post | parkour deliveries, no fighting | **failed**: the test player crashed | 208 s, $0.88 | no game |
| derelict-nine | horror on a connected space station | **failed**: levels could not be proved | 171 s, $1.43 | no game |
| pharaoh-tiles | children's puzzles about Egypt | "The Scribe and the Sun" | 279 s, $1.07 | yes |
| museum-night | stealth heist with a last choice | "The Lantern Girl" | 135 s, $1.22 | no: looped at a plate, stage 4 of 8 |
| ronin-bridge | feudal Japan, spare the boss or not | "Red Maple Pass" | 173 s, $0.59 | no: scripted player lost to the boss, 4 of 5 stages |
| ramen-run | a cosy ramen cook in a harbour town | "Lantern Broth" | 144 s, $1.24 | from a saved state only: looped at a plate, step 5 of 7 |
| white-cell | a white blood cell, ten waves | "Heart Guard" (workflow) | 68 s, $0.78 | yes |
| rooftop-post, second try | as above | "Rooftop Express" (workflow) | 89 s, $0.73 | from a saved state only: the script stopped at the second mailbox |
| derelict-nine, second try | as above | "Hollow Orbit" (workflow) | 115 s, $0.80 | no: the script never left the first room; no boss beaten from saved states |
| engine-nine | an open-world firefighter | "Engine Nine" (workflow) | 268 s, $1.95 | no: stuck behind the parked truck; one mission finished from saved states |
| palm-castaway | a castaway on an island | "Raft Home" (workflow) | 241 s, $1.94 | from a saved state only: stopped in the first mission, where a person following the guide would stop too (#347) |
| savanna-lens | a peaceful wildlife photo safari | "Golden Hour Safari" (workflow) | 322 s, $1.29 | from a saved state only |

The live site's browser check turned the harness away on 24 December (00:09 UTC). The games marked "workflow" were made by the same pipeline and models in the `pipeline-smoke` workflow, on the code that already held the first fixes (`packages/pipeline/smoke-results/round-f/`). They have no newly drawn pictures and are not published. The bots won every game but Hollow Orbit at low skill.

## Who fixes what

| Lead | Branch | Issues |
|---|---|---|
| Proving (ladder, bots, balance, side-view worlds) | `claude/amazing-volta-w138a6-proving` | #291 #292 #293 #296 #301 #310 #311 #312 #313 #314, the pay check in #86 |
| Promises (what the game says and what it holds) | `claude/amazing-volta-w138a6-promises` | #294 #297 #300 #302 #303 #306 #315 #319 #320, the cases added to #50 #61 #94 |
| World (what the player sees and where things stand) | `claude/amazing-volta-w138a6-world` | #295 #298 #299 #304 #305 #307 #308 #309 #316 #317 #318, the cases added to #55 #181 |


Second and third batch (#321 to #351, and the cases added to earlier issues):

| Lead | Issues |
|---|---|
| Proving | #329 #330 #332 #334 #335 #341 #346, the cases added to #39 #40 #48 #72 #138 |
| Promises | #321 #322 #324 #336 #338 #339 #340 #343, the cases added to #50 #76 #86 #94 #128 #198 #302 #307 #315 |
| World | #323 #325 #326 #327 #328 #331 #333 #337 #342 #344 #345 #347 #348 #349 #350 #351, the cases added to #55 #307 #309 #317 |

## Release

Released on 24 December 2026 from `dc3ce6806`: the game server first, then the check of the published games, then the site. 51 of the 61 issues are closed. #295 #296 #297 #308 #321 #333 #336 #338 #342 #351 stay open, each with a last comment that says what is missing.

| Check on the released code | Result |
|---|---|
| 23 published games (`"republish": "all"`, nothing published) | 0 fail: 6 pass as they are, 11 with new numbers, 6 after a code repair |
| 25 published variants, their built files verified by hand (`reverify`) | 25 pass, the six of `text-gulch` after a code repair |

Six published games needed a code repair to lose their fault, each published with the owner's word: Dust and Iron and Fog and Rye with the release of round 2 on 24 December, the other four through the request file on 25 December. The faults were: Lantern Broth and Red Maple Pass never offered their choice, The Lantern Girl did not end on one of its two, and Dust and Iron, Rain Ring Courier and Fog and Rye counted foes among the law.
