# Stream I, wave 4 (16 Dec 2026): the open majors on art and asset picking

Branch `claude/dazzling-turing-xmvez6-art`. Each row: checked against main first, then fixed where something was still owed, with a test on the stored game where the fault was seen.

| Issue | State | Commit and test |
|---|---|---|
| **#179** the live asset job matched the bare slot list while every audit used the refined needs | **fixed before**, on main | `5312206c` (`entityNeeds` in `assets/offline.ts`, used by `matchEntities` and the sprite queue), then the visual plan and reference reuse in the review commit of 14 Dec. Test `study-a.test.ts` "round B: the asset job resolves what the audits resolve". Nothing owed. |
| **#176** the hero pick does not fit the game (a scribe drawn as a cook) | **fixed before in its first form, fixed now in round C's form** | Before, on main: the matching model may not drop a name match (`ac7c8e00`, `c940d9b6`), a proven asset no longer leads a good pick (stream F, `d9dd2d36`), a rematch is judged (stream B, `0586d014`). Round C asked the same subject again and got the Sky Pilot aviator for "young girl, leather apron ... binding needle" in a sunken library. Now (`30386839`): hero art of the game's own subject ranks ahead (a word of the title or tagline sharing its first six letters with a word of the art's name or tags: "library" and "librarian", "archivists" and "archive"). The stored Saltbound spec resolves to `chr_archive_librarian`. Test `study-c.test.ts` "the hero is of the game's own subject". |
| **#55, #57** role and one shared word beat the look tags; wrong species, sex or style | **fixed now for what round C showed; a remainder is listed below** | `30386839`. Owed and done: (1) a look that says a man, a woman or an old someone and names no creature is a person, never animal art (Rafa the well-digger was a mole); (2) sea folk are species (a shrimp shopkeeper was a human baker); (3) an enemy or boss that is a thing the kinds do not know (a paper shredder, confetti, a dust devil) and whose art is not that thing is reported as the wrong kind, so a picture is made for it; (4) a named sight whose art carries no noun of its name (a Sleeping Whale drawn by a field hospital tent) is reported, and a candidate that is the thing comes first; (5) people of an open world's setting rank ahead of another setting's (a race town's drivers are not trappers); (6) a desert place written as ruins, a city or suburbs draws the desert set (#234's dunes; Canyon Heat's brick old town). Tests `study-c.test.ts` "#55, #57, #176 in round C: what was still owed" (seven cases on the stored games). |
| **#146** an orbital station drawn as a red-brick old town | **fixed before for the streets (on main), completed now** | Before: `cf7efadd` (station decks, hull facades). The round B remake still showed brick because it was made before that fix. Now (`ba0bca43`): a station is science fiction outright, so its places, passers-by and vehicles follow (habitat dome, med bay, security post, landing pad); the factory district takes the station kit too; a station does not rank the modern cast down where the library has no future person. Three pictures drawn because the wheeled kinds had no future art: `veh_fb_pod_cab`, `veh_fb_cargo_pod_hauler`, `veh_fb_patrol_pod_cruiser` (sheet `i-art/fb_station_vehicles_1.webp`, looked at, locked). Test `study-c.test.ts` "#146 again" on the stored round B game. Not mine and not done: rain density and the clock overriding night (runtime). No station interior or wet variants were drawn: the station set already has floor, wall and backdrops, and wetness is drawn by the renderer. |
| **#61** the image allowance unused or spent on minor sprites while the hero or boss has no fitting picture (stream B's) | **fixed now for the cause round C showed** | The queue's order was right (stream B's `spriteQueue`, on main); the final boss was never in it, because its library pick was not flagged: the Shredder's boiler engine and Simoom's letter swarm counted as fits. With rule (3) above they are reported, and the queue takes them first. Tests `study-c.test.ts` "#61 in round C": on the stored Fox Fold spec the Shredder gets a picture; on Sunward Dunes the first picture made is Simoom. Not done: landmarks (the Sleeping Whale) are now reported but the job still makes no picture for a landmark; that is a change to what may be generated, stream B's. |
| **#177** library pictures replaced under their old file names | **fixed before**, on main | `b909e478` (the lock `library/files.lock`, `packages/assets/src/lock.test.ts` over every file, redraws to `<id>_rN` names, the three files put right), `c940d9b6` (a reprocess keeps an identical redraw; an entry never returns to a retired name), and the runtime's retired-file table from the same day. Checked today: the lock test passes over 3,219 files, including the three pictures drawn in this wave. Nothing owed. |

## Minors

| Issue | State | Commit and test |
|---|---|---|
| #173 a burning hover-bike drawn as a burnt car | **fixed now** | The renderers already look up `vehicle:_wreck_hover`, `_wreck_boat` and `_wreck_cart`; the picker never resolved them. It does now when the game has such vehicles. Test `study-c.test.ts` "#173". |
| #195 grass tufts on an ice shelf | **fixed before**, on main | `fb9596ba` (six cold gathering blocks). |
| Round C records (stream B's note): a horse to buy shown by car keys; a car badge read as a car | **fixed now** | `df051c6d`: four travel-token icons and the rule that an item of kind vehicle asks for its vehicle kind's token; a `badge` group in the kind lexicon. Test `study-c.test.ts` "round C, two items". |
| #163 a safehouse bed inside a cottage drawn as a whole log cabin | **not fixed** | The safehouse object takes building art, which is right on a street and wrong inside an interior; the picker cannot tell where the object stands. It needs the generator or the renderer to mark an indoor safehouse (then the slot can ask for a bed). |
| #165 a village district's open ground is indoor floorboards | **not fixed** | The open-world generator paints open ground with the biome's `floor` material and the same key is the floor of interiors; swapping the picture would put grass indoors. It needs an outdoor-ground slot from the generator. |

## The measure on round C's seven published games

The list: every slot the seven documents under `docs/study/2026-12-16/` call the wrong picture, 107 slots with a key (compiled by a sub-agent from the documents and checked against each bundle; `docs/feedback/streams/i-art/roundc-wrong.json`; the eighth game, last-ferry, failed to build and has no art findings). Before = the stored game (all 107 wrong, none of them reported by the picker except where noted in the file). After = today's picker on the stored specs (`i-art/roundc-after.json`).

| Game | Listed wrong | Picture changed | Changed, still reported | Same picture, now reported | Same picture, unreported |
|---|---|---|---|---|---|
| kitchen-titans | 44 | 40 | 4 | 0 | 0 |
| redline-canyon | 23 | 9 | 1 | 2 | 11 |
| oasis-keepers | 19 | 16 | 1 | 1 | 1 |
| dry-gulch | 11 | 7 | 1 | 1 | 2 |
| paper-fox | 4 | 0 | 2 | 0 | 2 |
| sunken-library | 3 | 2 | 0 | 1 | 0 |
| tide-knight | 3 | 0 | 1 | 2 | 0 |
| **all seven** | **107** | **74** | **10** | **7** | **16** |

**Before: 107 wrong, unreported. After: 16 keep their wrong picture unreported; 17 more are reported as a poor or wrong-kind fit (which puts an entity in the picture queue); 74 have another picture.** "Changed" is not "right" for every one: reading the 74 by name, about six are still doubtful (Cornelius Vane the rail baron is now the Iron Sheriff, Kit Arno the race driver a fur trapper, the Patrol Spotter a frontier deputy, Rafa a wizard elder: a person, not a well-digger). The count is of resolved assets on stored specs, not of frames seen in a player.

## What I ran

- Built on the integration head by merge (last merged before the gate; no conflicts).
- `packages/pipeline` (whole), `packages/assets` and the evals match suite on the final tree: 207 files, 1,714 tests pass, 8 skipped, 0 fail. That includes `identity.test.ts` (holds; no prompt or schema was changed, nothing re-recorded) and the library lock test (3,223 files; no library file changed in place).
- Typecheck of `@gen/pipeline` and `@gen/assets`: 0 errors. `@gen/spec` was not touched.
- No game, edit or page load on the live site. No headless browser. One read-only sub-agent (compiling the list of wrong slots from the documents); no worker wrote code.
- Pictures: 3 station vehicles and 4 travel-token icons, 4 requests, $0.17, all in `library/ledger.jsonl`, looked at and locked; no request was declined. Spend $28.17 of $50 (ledger $69.44); this wave $0.17 of its $15.

## Left

- The 16 slots that keep their wrong picture unreported (listed in `i-art/roundc-after.json`): three of Canyon Heat's cars (a sedan drawn by a pickup, a coupe by a dune buggy, a dump truck by a pickup: the library's kinds are close but not these), its two shared sprites, "Stagecoach Road" as a train depot, the Swift Mustang's car-keys icon, the Crumple Pup (a paper dog drawn by a real hound: the look's material is not read), the Rubber Stamp (a clerk holding a stamp carries the word).
- Reported but with no picture path: landmarks.
- #163 and #165 (above).
- None of this was looked at in a player today; the checks are on resolved assets of stored specs.
