# Round C: what the reference check did on each live job

Read from the live worker's log on 2026-12-16 (the `references (` line each job writes, `packages/server/src/jobs/record.ts`). The library is the set of published games; each finished game of the round joins it, so the count grows down the table. The bar for "close enough" is 0.62.

| Game (round C) | Cards read | Compared | Closest published game | Score | Taken |
|---|---|---|---|---|---|
| paper-fox | 8 | 2 | The Drowned Archive | 0.17 | nothing |
| dry-gulch | 9 | 2 | Rain Ring Courier | 0.60 | nothing |
| kitchen-titans (Savant) | 10 | 2 | Bit Bounce | 0.53 | nothing |
| oasis-keepers (Savant) | 11 | 3 | Bit Bounce | 0.60 | nothing |
| tide-knight | 12 | 4 | oasis-keepers | 0.39 | nothing |
| last-ferry (failed) | 13 | 5 | Last Light Ice | 0.57 | nothing |
| sunken-library | 13 | 3 | The Drowned Archive | 0.90 | art 1, world 66, sprites 0, set-ups 0 |

What this shows:

- **Both sides of the proof.** Six games unlike anything published took nothing. The seventh is round B's The Drowned Archive asked for in other words: the check found that game at 0.90 and took from it. Whether what it took is right (pictures and layout, never names, text or story) is checked in `sunken-library.md`.
- **Every finished game is in the gallery and is a card for the next one**: the library went from 8 to 13 during the round without anyone doing anything.
- **Two scores sit just under the bar** (0.60 for the open-world western against a published city game, 0.60 for the Savant desert game against a side-view platformer). The second is odd for a game asked for as a survival open world and is looked at in `oasis-keepers.md`.
- The failed game read the library like the others; its failure has nothing to do with the check.

The racing game (redline-canyon) was resumed through the API after the study script lost a click on the sheet; its line is added when it finishes.
