# Stream I, wave 5 (17 Dec 2026): #273, three of four heroes drawn against their looks

Branch `claude/dazzling-turing-xmvez6-art`, built on integration head `1ff8ece2` by merge (and merged again with `989f7209` before the push; the full gate ran before that second merge, the picker, plan and identity tests and the typechecks after it). One task, no sub-agent, no new library picture, nothing on the live site, no judge call.

## The cause

The stored round D specs reproduce all three wrong heroes with the picker alone, no model: the fault is in the deterministic ranking, not in the matching model.

1. **A person fitted any person.** The kind check (`assets/kind.ts`) held a person to species and sex only. Inside "a woman" the text score and the `hero` role decided, so a shared garment or colour word won: the line cook's description has "woman", "red neckerchief" and a hat (text 4.5), the Detective's has "long coat, hat, magnifying glass" (4.0); the Ranger Girl has "girl" (3.7) and nothing in the library says "beekeeper"; the Dwarf Miner has "miner", "helmet" (10.8) and nothing read "human" against "dwarf".
2. **The trade was read from too little.** The picker's trade bonus read the look's first phrase only, and only police and criminals ("slim woman" and "tiny round girl" name nothing). The title "Inspector" was matched against asset names only, and the Detective is not named "Inspector". The visual plan's trade rule (`visuals/trade.ts`, stream B) also reads only the head of the first phrase, and speaks after the pick.
3. **The subject rule of #176 reads the title and the tagline only** (`themeWords` in `assets/slots.ts`), and only as a bonus of at most 4 points before the archetype halving. "Pearls in the Snow", "Sting Operation" and "Sump Light" carry no word that shares six letters with "detective", "beekeeper" or "miner". The rule did what it was written to do; it is not a reading of the look.
4. **Why no picture was asked for.** The image queue takes a slot only when its pick is flagged wrong kind, poor or missing (`assets/spend.ts`). None of the three picks was flagged: each scored above the poor line and carried the `hero` role. So the hero never entered the queue, although it is first in its order. The allowance was not the limit: Sting Operation made six sprites and a title card and none for its hero; Sump Light made one sprite.

## The fix

- **One trade table, read by the picker** (`assets/trade.ts`). Stream B's table of trades in groups of near-synonyms moved here (a module that imports nothing of the pipeline; `visuals/trade.ts` re-exports it and is otherwise unchanged), with eight groups added (beekeeper, ninja, samurai, viking, boxer, hacker, cowboy, astronaut), a few words, the painter and musician groups split, and a list of tools and clothes that belong to one trade (a magnifying glass, a ladle, a bow, a pickaxe, a wrench, scrubs, a velvet dress). A look is read whole, with the title of the name where the title is one trade ("Inspector", "Sheriff", "Chef", "Nurse"; not "Dr." or "Captain"). Art is read by its name and its own tags, and by its description for tools. Vague callings (a guard, a scout, an explorer) and what a character did rather than looks like (a thief) are not read.
- **The rules** (`assets/kind.ts`, for the hero and named characters who are people):
  - art of the look's trade ranks first;
  - art that shows another trade and none of the look's is not the kind, exactly like another species: it is not offered to the matching model while anything else fits, and if it is all there is, it is flagged `wrong_kind` with the reason ("an inspector drawn by Tiny Line Cook (a cook)");
  - the hero whose trade no art shows is drawn by a person of no trade and flagged `wrong_kind` ("a beekeeper drawn by Parka Heroine (the library has no beekeeper that fits)"), which puts it first in the image queue. Named characters are not flagged for this, so the allowance still goes to the hero, the bosses and the enemies first;
  - a person of the look's own trade is not called poor for a low text score.
- **A stated folk** (`assets/figure.ts`): a look that says "human", "dwarf", "elf", "gnome", "orc" or "halfling" is not drawn by art of another folk. A miner whose look states none is still the Dwarf Miner.
- **A named character's story role is not its look** (`SlotNeed.look`): the search text of a named character ends with its role ("shopkeeper", "suspect and thief"); the trade is read from the look tags alone.
- **The stand-in line** (`visuals/act.ts` `standInLine`, called from `planReport`): when the game ships with a hero flagged as the wrong kind and no picture made for it, the job's notes get one line: "the hero is a stand-in: a beekeeper drawn by Parka Heroine (the library has no beekeeper that fits); the game's image allowance (6) went to slots ranked above it". The words are the report's own (asset names and fixed words), never model text.
- Gender: the sex check was already there (`figure.ts`, with pronouns from the game's own sentences, #57). The peddler written as "she" and drawn as the Clerk came from an edit; the edited bundle is not stored, so I could not replay that pick. A test on the stored spec with a peddler whose look says "she" holds that no man's sheet is picked.

Files of other streams touched: `visuals/trade.ts` (the table moved out, re-exported), `visuals/trade.test.ts` (one expectation: the chef for a librarian is now the picker's wrong kind, no longer only poor), `visuals/kind.ts` (`pickerVerdict` passes the stand-in reason), `visuals/act.ts` (`standInLine`). All stream B's.

## What the three games resolve to now

| Game | Hero | Stored | Now |
|---|---|---|---|
| hotel-heron | Inspector Wren | `chr_line_cook` | `chr_detective`, not flagged |
| hive-wardens | Tansy, beekeeper | `chr_ranger_girl` | flagged, first in the image queue; stand-in `chr_fb_parka_heroine` |
| flooded-mine | Tamsin Coyle, human miner | `chr_dwarf_miner` | flagged, first in the image queue; stand-in `chr_jungle_explorer` |
| last-ferry | Ines Varga | `chr_fb_ferry_mechanic` | the same |

Also in hotel-heron: Odile Crane (plum velvet dress) is no longer the washerwoman (now `npc_queen`), Dr. Ormond with a doctor's bag is `chr_m_doctor`. Lady Marrow ("elegant woman, tall feathered hat") is still the stable hand: her look names no trade and "elegant" alone moved a lounge singer to a noblewoman in another game, so the word was taken out again.

The stand-ins are weak pictures (a polar explorer with an ice axe for a beekeeper). They are what the library has that shows no other trade; the point of the flag is that the picture is made. With images off or the allowance spent, the stand-in ships and the note says so.

## Heroes of the stored games (the table the lead asked for)

All 24 bundles under `docs/study/*/bundles`. "Head" is today's picker on integration head `1ff8ece2`; "fix" is this branch. Both are the offline picker on the stored spec; no stored game was changed. Whether each bundle is still the published version of its game I did not check.

| Bundle | Hero's look | Stored | Head | Fix | Fix differs from head | Fix differs from stored |
|---|---|---|---|---|---|---|
| 2026-12-14 / cannery-row | lean man | `chr_m_driver` | `chr_fb_period_wheelman` | `chr_fb_period_wheelman` | no | yes |
| 2026-12-14 / clockwork-mouse | small silver clockwork mouse | `chr_mouse_knight` | `chr_clockwork_mouse` | `chr_clockwork_mouse` | no | yes |
| 2026-12-14 / drowned-archive | young woman librarian | `chr_m_courier` | `chr_archive_librarian` | `chr_archive_librarian` | no | yes |
| 2026-12-14 / hotel-heron | slim human inspector | `chr_sky_pilot` | `chr_m_detective` (poor) | `chr_m_detective` | flag only | yes |
| 2026-12-14 / pumpkin-watch | straw scarecrow | `chr_farm_girl` | `chr_scarecrow_guardian` | `chr_scarecrow_guardian` | no | yes |
| 2026-12-14 / ringside-couriers | slim young courier | `chr_m_courier` | `chr_m_courier` | `chr_m_courier` | no | no |
| 2026-12-14 / sky-shepherd | small shepherd child | `chr_farm_girl` | `chr_farm_girl` | `chr_farm_girl` | no | no |
| 2026-12-14-b / cannery-row | lean man | `chr_fb_frontier_drifter` | `chr_fb_frontier_drifter` | `chr_fb_frontier_drifter` | no | no |
| 2026-12-14-b / clockwork-mouse | small brass clockwork mouse | `chr_clockwork_mouse` | `chr_clockwork_mouse` | `chr_clockwork_mouse` | no | no |
| 2026-12-14-b / drowned-archive | young human librarian | `chr_chef` | `chr_archive_librarian` | `chr_archive_librarian` | no | yes |
| 2026-12-14-b / ice-shelf | woman in red parka with fur hood | `chr_space_cadet` | `chr_fb_parka_heroine` | `chr_fb_parka_heroine` | no | yes |
| 2026-12-14-b / pumpkin-watch | scarecrow | `chr_scarecrow_guardian` | `chr_scarecrow_guardian` | `chr_scarecrow_guardian` | no | no |
| 2026-12-14-b / ringside-couriers | slim young woman | `chr_fb_ferry_mechanic` | `chr_m_courier` | `chr_m_courier` | no | yes |
| 2026-12-16 / dry-gulch | lean cowboy | `gen:player` | `chr_fb_frontier_drifter` | `chr_fb_frontier_drifter` | no | drawn for it |
| 2026-12-16 / kitchen-titans | small round cook | `chr_line_cook` | `chr_line_cook` | `chr_line_cook` | no | no |
| 2026-12-16 / oasis-keepers | Desert scout girl | `chr_desert_nomad` | `chr_desert_nomad` | `chr_desert_nomad` | no | no |
| 2026-12-16 / paper-fox | small orange origami paper fox | `chr_origami_fox` | `chr_origami_fox` | `chr_origami_fox` | no | no |
| 2026-12-16 / redline-canyon | young slim driver | `chr_m_driver` | `chr_m_driver` | `chr_m_driver` | no | no |
| 2026-12-16 / sunken-library | young girl | `chr_sky_pilot` | `chr_archive_librarian` | `chr_archive_librarian` | no | yes |
| 2026-12-16 / tide-knight | small red hermit crab | `chr_hermit_crab_knight` | `chr_hermit_crab_knight` | `chr_hermit_crab_knight` | no | no |
| 2026-12-17 / flooded-mine | Stocky human miner | `chr_dwarf_miner` | `chr_dwarf_miner` | `chr_jungle_explorer` (flagged: needs a picture) | **yes** | yes |
| 2026-12-17 / hive-wardens | tiny round girl | `chr_ranger_girl` | `chr_ranger_girl` | `chr_fb_parka_heroine` (flagged: needs a picture) | **yes** | yes |
| 2026-12-17 / hotel-heron | slim woman | `chr_line_cook` | `chr_line_cook` | `chr_detective` | **yes** | yes |
| 2026-12-17 / last-ferry | wiry woman | `chr_fb_ferry_mechanic` | `chr_fb_ferry_mechanic` | `chr_fb_ferry_mechanic` | no | no |

**Against head: 3 of 24 heroes get another picture (the three of #273, all round D), and 1 loses a false "poor" flag (the first hotel-heron: its inspector was already a detective).** Against what is stored: 12 of 24 differ, 9 of them from fixes before this one (waves 1 to 4), which a republish of art would also bring. Of the 12, two would ask for a new picture (the beekeeper, the miner).

Named characters in the same 24 bundles: 121, of which 35 have a look that names a trade; 21 get another picture against head:

| Bundle | Character | Look | Head | Fix | The look's trade |
|---|---|---|---|---|---|
| 2026-12-14 / cannery-row | ike_lunt | thin pawnbroker | `chr_fb_bookkeeper` | `chr_m_food_vendor` | pawnbroker |
| 2026-12-14 / drowned-archive | maren | older woman archivist | `npc_hermit_woman` | `npc_scribe_woman` | archivist |
| 2026-12-14 / drowned-archive | ivo | stooped old scribe | `npc_wizard_elder` | `chr_fb_ferryman` | scribe |
| 2026-12-14 / pumpkin-watch | old_tobin | ghostly lantern on a crooked wooden pole | `npc_hermit_woman` | `npc_farmer` | farmer |
| 2026-12-14 / sky-shepherd | granny_wren | elderly shepherd woman | `npc_old_ranger` | `chr_fb_stable_hand` | shepherd |
| 2026-12-14 / sky-shepherd | tamsin | round trader woman | `chr_fb_market_woman` | `npc_nomad_trader` | trader |
| 2026-12-14 / sky-shepherd | pip | small windmill keeper child | `npc_child` | `chr_sky_pilot` | mechanic |
| 2026-12-14 / sky-shepherd | old_moss | hermit with long grey beard | `npc_wizard_elder` | `npc_old_ranger` | none (follows another change) |
| 2026-12-14 / sky-shepherd | rook | tall young shepherd | `npc_fur_trapper` | `chr_fb_farmhand` | shepherd |
| 2026-12-14-b / cannery-row | nell_vance | tall woman | `chr_fb_cloche_shopper` | `chr_m_dockworker` | docker |
| 2026-12-14-b / drowned-archive | ivo | tall calm scribe | `npc_wizard_elder` | `npc_scholar` | scribe |
| 2026-12-14-b / ice-shelf | mika | short woman in oily orange overalls | `chr_fb_climber` | `chr_fb_race_mechanic` | mechanic |
| 2026-12-16 / dry-gulch | sheriff_amos_brand | tall man | `npc_fur_trapper` | `npc_inspector` | sheriff |
| 2026-12-16 / dry-gulch | lu_fenn | cheerful person | `chr_fb_homesteader` | `npc_fur_trapper` | none (follows another change) |
| 2026-12-16 / redline-canyon | pip_moreno | teen driver | `chr_fb_night_commuter` | `npc_racer_woman` | driver |
| 2026-12-17 / hive-wardens | granny_comb | elderly round woman | `npc_hermit_woman` | `chr_fb_ranch_hand` | beekeeper |
| 2026-12-17 / hotel-heron | odile_crane | tall older woman | `chr_fb_washerwoman` | `npc_queen` | noblewoman |
| 2026-12-17 / hotel-heron | vela_hart | young woman | `npc_queen` | `npc_scribe_woman` | none (follows another change) |
| 2026-12-17 / hotel-heron | dr_ormond | thin man | `chr_fb_pilgrim` | `chr_m_doctor` | doctor |
| 2026-12-17 / hotel-heron | nell_ashby | quiet young woman | `npc_scribe_woman` | `chr_fb_market_woman` | painter |
| 2026-12-17 / last-ferry | dani_varga | young woman | `chr_fb_ranch_hand` | `chr_m_doctor` | nurse |

Reading the 21 by name: about eleven are plainly better (an archivist is a scribe and no hermit, a docker a dock worker, a sheriff the inspector, two doctors, a mechanic, a racer, the hotel owner). Three follow another character's change (one asset, one character). Three are neither better nor worse (a ghostly lantern whose tags say farmer, a windmill child, the beekeeper granny, for whom the library has nothing). Four are doubtful: the pawnbroker was the bookkeeper and is now a food vendor (the table files a bookkeeper with librarians), the painter was the scribe woman and is now a market woman (a scribe is another trade; the library has no painter), the old scribe is a ferryman, the trader woman a nomad trader.

## What I ran

- `packages/pipeline` (whole), `packages/assets`, the evals match suite, on the final tree: 230 files, 1,863 tests pass, 10 skipped, 0 fail. `elements/identity.test.ts` holds with no hash re-recorded: no prompt, schema or compiled spec changed (the picker is not part of them).
- `pnpm --filter @gen/pipeline typecheck`: 0 errors. `@gen/spec` not touched. `@gen/assets` not touched.
- New tests: `packages/pipeline/src/assets/study-d.test.ts`, 18 cases on the stored round D specs; the stored (wrong) picks are asserted first, and the probe of the tree before the fix gave the same three wrong heroes (the "Head" column above).
- Not run: the replay gate and the open-world acceptance run (no simulation, generator, check, bot or balance change; picks are not part of verification), the browser flows (no change to `apps/web`, `packages/runtime` or `packages/server`), a real generation.
- Spend: $0. No image, no judge call, no model call.

## Not proven

- No game was generated on this fix, so the flagged hero reaching the image model, the picture passing the judge of kind, and the note appearing in a real job's notes are proven only by unit tests on the stored specs (`spendQueue` puts the hero first; `standInLine` on the report).
- The matching model's part: tests hold that a refused candidate is not on its shortlist, not what it answers.
- The edit path of flooded-mine (the peddler "she"): the edited bundle is not in the repository.
- Nothing was looked at in a player.
- The word lists are a judgement. Over the 24 stored bundles they move 21 of 121 named characters; on other games a word may misfire (a "bow" that is a ribbon on a character sheet, a "velvet" coat on a pirate).

## Left

- A beekeeper and a human miner are not in the library; drawing them was outside this task (no new library images).
- Lady Marrow and looks like hers (rich clothes, no trade word).
- The stand-in for a hero with no fitting art is chosen by text score among people of no trade; it does not prefer a child for a child or the game's biome.

## Lead's review before the merge (17 Dec, 03:36 UTC)

Read: the whole diff of `assets/trade.ts`, `kind.ts`, `figure.ts`, `offline.ts`, `slots.ts` and `visuals/act.ts`, `kind.ts`, `trade.ts`, and the two tables above. Merged by fast-forward onto `989f7209`.

- No `@gen/spec`, library, stored bundle or study file changes (the diff outside `packages/pipeline` is this page, `docs/PIPELINE.md`, the package README and the root-cause entry). A published game keeps the pictures it was stored with: picks are part of the bundle.
- The picker serves every model choice, so this changes which library picture a NEW game gets on the default models too. That is the purpose; the prompts, schemas and compiled spec of a default game are held by `elements/identity.test.ts`, which passes with no hash re-recorded.
- One change of mine: the tool word "velvet" now maps to the word "noble" (same group), so a stand-in line about a man in a velvet coat does not read "a noblewoman drawn by ...".
- Run on the merged tree: `pnpm --filter @gen/pipeline typecheck` clean; `packages/pipeline/src/assets`, `src/visuals` and the identity test: 38 files, 366 tests pass, 2 skipped.
- Accepted as a judgement, not proven: the word lists (the four doubtful named characters above stay as they are; a named character is never flagged for its trade, so they cost no image), and everything under "Not proven". The first real check is the next game made on the live site whose hero names a trade: the note `the hero is a stand-in: ...` in its build record, or a hero drawn for the game.
