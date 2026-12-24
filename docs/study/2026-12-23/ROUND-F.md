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
| white-cell, engine-nine, palm-castaway, savanna-lens | | not made on the live site: its browser check turned the harness away on the second game (24 December, 00:09 UTC). Made with the same pipeline and models by the `pipeline-smoke` workflow instead, on the fixed code | | |

## Who fixes what

| Lead | Branch | Issues |
|---|---|---|
| Proving (ladder, bots, balance, side-view worlds) | `claude/amazing-volta-w138a6-proving` | #291 #292 #293 #296 #301 #310 #311 #312 #313 #314, the pay check in #86 |
| Promises (what the game says and what it holds) | `claude/amazing-volta-w138a6-promises` | #294 #297 #300 #302 #303 #306 #315 #319 #320, the cases added to #50 #61 #94 |
| World (what the player sees and where things stand) | `claude/amazing-volta-w138a6-world` | #295 #298 #299 #304 #305 #307 #308 #309 #316 #317 #318, the cases added to #55 #181 |
