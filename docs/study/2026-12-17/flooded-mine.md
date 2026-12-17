# Sump Light (flooded-mine, round D)

**Asked:** a game of short runs, where a fall starts a new run in rebuilt rooms. Made on the live Milestone 4 build. Game `hjfuqmqi825tcvb6`, simulation version 3, top view, chambers layout in all three regions, one life (permadeath), `meta.runs` 3. Published as "Sump Light" after 184 s and $1.02; now version 2 after the round's shop edit. The hero, Tamsin Coyle, a miner, goes down through Upper Drifts, Flooded Galleries and Warden's Sump to the Deep Warden. Data: [data/flooded-mine/](data/flooded-mine/); bundle: [bundles/flooded-mine.json](bundles/flooded-mine.json) (version 1) and `data/flooded-mine/bundle-v2.json` (version 2, played here).

**The creator was told:**
- "Flooded Galleries" was made simpler, "it lost its choice and is easier to get through";
- "Warden's Sump" is easier;
- the Deep Warden has less health and softer attacks;
- four foes hit about half as hard as written.

**Verdict.** The two promises of the request hold:
- **a run that ends rebuilds the rooms (#220);**
- **a choice comes after every room that shut its doors (#221).**

Both are confirmed below. The run is short (about 3 to 4 minutes for the bot) and fair. Three things to fix:
- the card for a room's choice is the level-up card, titled with the level a second time;
- the one-life card blames the boss whatever killed you;
- the edit's new shopkeeper speaks a filled-in template.

## How it was played

- **Bot play** (low, mid and high skill on the play seed and seeds 1 and 2): 8 of 9 win, in about 3:00 to 3:40. On the play seed low loses one run (1 death), while mid and high win with no deaths.
- **Live play, guide mode** (640x360, version 2 on the live page): 342 s, through Upper Drifts and Flooded Galleries into Warden's Sump. The run ended there when a Drowned Miner's lunge took the last of 41 hits (`live/report.md`, `fights.mjs`). Six choice cards came up on the way.
- **Node:** the three run worlds built from the published spec (`scripts/study/node/run-worlds.ts`), and the bot played once in each at simulation versions 3 and 2, counting choices and level-ups (`scripts/study/node/room-choices.ts`).

## #220: a new run in rebuilt rooms — confirmed

`meta.runs` is 3. The three run worlds (`runWorldSeed(spec, 0..2)`) per region:

| Region | Rooms (each run) | Foes, runs 0 / 1 / 2 | Rooms that shut with foes | Tiles | Order of rooms |
|---|---|---|---|---|---|
| Upper Drifts | 10 | 8 / 9 / 10 | 4 each | differ in all three | the same |
| Flooded Galleries | 9 | 9 / 10 / 10 | 4 each | differ in all three | the same |
| Warden's Sump | 13 | 20 / 21 / 19 | 4 each | differ in all three | the same |

The bot wins each run world at version 3 (184 s, 196 s, 212 s). The one-life card says what happens next, in plain words: "You had one life. The run ends here; the next one starts in rebuilt rooms." (`img/flooded-mine-03-death-card-blames-boss.webp`). Not exercised: pressing "Play again" in the browser and seeing the second world. The study's script ends a run at the end card.

## #221: a choice after every room — confirmed

The bot's whole run in each run world:

| Simulation version | Run 0 | Run 1 | Run 2 |
|---|---|---|---|
| 3 (published) | 12 choices, 4 level-ups | 11 choices, 3 level-ups | 12 choices, 4 level-ups |
| 2 (for comparison) | 4 choices, 4 level-ups | 3 choices, 3 level-ups | 4 choices, 4 level-ups (and the run lost) |

So the version 3 signal `room_cleared` adds about eight choices per run. Live, the first came the moment the first room was cleared ("Clear the room: the doors open when every enemy is down", then "Choose an upgrade: Quick Roll, Warm Wick, Oil Drinker", `img/flooded-mine-01-first-room-choice.webp`). Six came in 342 s.

ROUND-D.md's note that "one room lost its choice in the repair" is the creator's line about Flooded Galleries. The ladder simplified that region and told the creator so. The region still had four rooms that shut with foes in every run world, and the live run got choices there.

**What reads wrong.** A room's choice uses the level-up card. After a real level 3, the next cleared room showed "LEVEL 3 · Choose an upgrade" again, with the level bar unmoved (`img/flooded-mine-02-room-choice-level-3-again.webp`; **#286**).

## The one-life card blames the boss

At 313 s a Drowned Miner's lunge ended the run in a room of Warden's Sump, before the boss. The card read "KNOCKED DOWN · The Deep Warden crushed you. Watch for its leaps, dash out of the way, then try again." The game's lose text, written about the boss, is shown for any death. That was #134's fault in the open worlds (closed at Milestone 4, `19f4e48f`). Here it is in a regional game with one life, where the card is the end of the run (**#287**).

## The edit: "Add a shop in the first room that sells a healing flask."

Published as version 2 in 31 s for $0.28, using 1 of 3 edits:
- added Nell the Peddler, selling the Healing Flask for Coal Lumps, as a `shop` beat first in Upper Drifts;
- "Rewrote 1 other line of text".

What a player reads:
- **Nell's one line:** "I sell Healing Flask. Healing Flask: heals you once from the quick slot. Pay in Coal Lump. Wants Coal Lumps to buy a ticket up to dry ground once the flood stops." This is a filled-in template, and its last sentence is her character note read out in the third person.
- **The rewritten line** is the Upper Drifts banner. It went from "Old Hesk can help. Watch for Cave Bats and Rock Crabs." to "Juno sells Miner's Tonics near the start." It names the game's other shopkeeper, not the new one, and drops the warning about the region's foes.
- **Her picture:** Nell, "wiry human peddler" and called "she", is drawn with `chr_m_clerk`.

Filed as **#285**. The edit itself did what was asked: the shop and the flask are in the first room, and the game still proves.

## Pictures

- The hero, "Stocky human miner, oilskin coat, brass helmet…", is `chr_dwarf_miner`: a bearded dwarf (filed with the round's other heroes, #273; #57's wrong species).
- The Flooded Galleries are a willow swamp with ferns (biome `swamp`, the model's choice for a flooded mine gallery); it reads, but not as a mine.

## Issues

| Key | Number | Severity | What |
|---|---|---|---|
| d-fm-01 | #285 | minor | The added shopkeeper speaks a template; the rewritten banner names the old shop and drops the warning |
| d-fm-02 | #286 | polish | A room's choice shows the level-up card, "LEVEL 3" a second time |
| d-fm-03 | #287 | minor | The one-life card blames the boss for a death in a room before it (#134 in regional games) |
