# Stream D, wave 4 (2026-12-16)

Built on the integration head `d0205c09` (Milestone 3 live). One row per issue: fixed before (the commit, on main), fixed now (commit and test), or not fixed (why and what it needs).

| Issue | State | Commit and test, or why not |
|---|---|---|
| #126 boss bar and caption over the player (side view) | **fixed before** | `a2f225ff` (Milestone 2, on main) with `9911c958` for tall windows. `packages/runtime/scripts/boss-hud-check.mjs` on today's tree: 10 of 10 steps (1280x800, phone 844x390, 960x1080): the player is clear of every HUD box at six places across the boss room, ten boxes up at once and none intersect. Before: `docs/study/2026-12-14/img/clockwork-mouse-03-bossbar-over-player.webp`. After: `docs/feedback/streams/d-wave4/126-after-desktop-1280x800.webp`, `126-after-phone-844x390.webp`. Not seen again in rounds B or C. |
| #194 a grass tuft fills the first-person view | **fixed before** (stream B) | `6e4bf353` (on main): scenery cards thin out at the lens (`CARD_NEAR_FADE`, `SCENERY_NEAR_FADE` in `render3d/billboard.ts`), unit tests in `billboard.test.ts`, browser check `scripts/firstperson-check.mjs` with its recorded numbers in `docs/feedback/streams/b-visuals/firstperson/check.json`. Before: `docs/feedback/streams/b-visuals/firstperson/before_first_tuft.webp`. After: `after_first_tuft.webp` (same folder; overhead and chase before and after are there too). **Not re-run by me today**: the pictures and numbers are stream B's of 14 Dec. |
| #50 text promises what the game lacks | **fixed in part now** | See "The promise check" below. Four detectors now repair by default (`MECHANIC_REPAIR_ON`: buy, ability, kill, set); `set` is new (a reward for a set of an item nothing reads); four false findings removed. Tests: `verify/src/mechanics-set.test.ts`, `pipeline/src/text/mechanics.test.ts`. |
| #164 the hunger hint in a game with no hunger; taming food offered as a snack | **fixed now** (the hint) | `f5c5b0d5`: `foodHint` in `sim/src/open/wild/logic.ts`; `food-hint.test.ts`. A hint's words only: no target, no objective and no bot behaviour changes. Not fixed: the taming food still sits in the quick slot (pressing the item key eats it); that needs a "bait" item kind or a quick-slot rule, a play change. |
| #218 "Find the Scrap in Ferry Terminal" | fixed 16 Dec, on main | `b193176d`, `verify/src/item-place.test.ts`. The game is made again tomorrow. |
| #232 four and a half hearts at full health | fixed 16 Dec, on main | `6152e667`, `runtime/src/ui/play/hearts.test.ts`. |
| #224 permadeath down card offers "Try again" | fixed 16 Dec, on main | `6152e667`, `runtime/src/ui/screens/dead.test.ts`. Render test only, not seen in a browser. |
| #115 "Tame" not a verb; a shop called unaffordable in a rich game | **fixed before** | `d97147e1` and, for the shop, `dac1022c` (Milestone 2, on main); `verify/src/text-open.test.ts`. The tracker has no fix recorded. |
| #140 open-world HUD boxes overlap or cut their text | **fixed before**, in part | `b92c4662` (Milestone 2, on main). What is left is listed with sizes in `d-controls-hud.md` (A3 to A7). |
| #141 the tracker cuts long quest titles | **fixed before** | `4b211b81` (Milestone 2, on main); `runtime/src/ui/wrap.test.ts`. |
| #133 the chest prompt shows an internal id | **fixed before** (stream L) | `5af841fa` (on main); `runtime/src/ui/labels.ts`, `interactTarget`. |
| #162 a person by the mount takes the interact key | **not fixed** | Not started. It is which of two things the interact key takes, in the sim: a play change that needs the replay gate. |
| #153 a companion's orders take the action keys | fixed before, in part (stream C) | `7f7b4867` keeps the city's offers ahead of a companion's orders. The orders still sit in the centre prompt stack (this stream's leftover). |

## The promise check (#50): what it catches, what it misses, what changed

**What it is.** `mechanicPromiseHits` (verify) flags a sentence that promises what the spec does not do, by eight detectors; each finding is certain or not. The pipeline's text pass repairs certain findings of the detectors switched on, and reports the rest as warnings.

**What it catches on round C** (12 bundles of 8 games, `docs/study/2026-12-16/data/`), against what the study wrote down under #50 (about 20 sentences in 7 games):

| Game | The study's sentence | Caught? |
|---|---|---|
| dry-gulch | "You learn to sneak." (the player starts with it) | yes, certain (`ability`); **repaired from now on** |
| kitchen-titans | Whisk Boots: "Chef Gristle gives them to you after you beat the Dough Golem." (a chest) | yes, certain (`source`); not repaired (see below) |
| kitchen-titans | Recipe Card: "Find all 3 ... and Odd trades the set for a heart." | **yes, new today**, certain (`set`); **repaired from now on** ("Collectible." stays) |
| oasis-keepers | Sun Shard: "Collect all 5 Sun Shards to earn an extra heart from Tilla." | **yes, new today**, certain; **repaired from now on** ("The Sun Shard counts toward your collection. Enemies drop it.") |
| tide-knight | Tide Star: "Find all 8 Tide Stars and bring them to Granny Kelpie for a reward." (not in the study's list) | **yes, new today**, certain; **repaired from now on** |
| kitchen-titans | "three giant kitchen monsters" (two bosses); the Golem's "Take the Whisk Boots"; "Dash past the steam" (hall cut) | no |
| oasis-keepers | "Gather wood, clay and stone to grow your oasis"; "Tub the camel will follow one anywhere" (Tub cut); "Use the Old Well ... bring Palm Wood" (step cut); "They shield you from the storm" | no |
| dry-gulch | "ride to your Old Stable to clear your stars" (costs 60, the player has 0); "Hold sneak to stay hidden"; districts that "open up" when none was closed | no |
| paper-fox | "beat the Crumple Pup King" (nobody of that name); "The Shredder summons Confetti" after the summon was cut | no |
| redline-canyon | "The patrol towed the Rust Runner."; "Tess's Diner is shut"; an ending that can never fire | no |
| sunken-library | "I will heal you once" (the rule reads a flag nothing sets); "The water drains." | no |

So: 5 of the round's false promises are caught, 3 of them by today's new detector, and 4 of the 5 are now repaired in a game that ships (the Whisk Boots' source is not); about 15 are not caught. What is missed falls into four kinds, none of them a one-rule fix: a person or thing named in text that was cut before the final game (short names such as "Odd" and "Tub" escape the stale-name pass); a count of things in the tagline or synopsis; an effect in the world that no rule makes ("the water drains", "they shield you"); and a promise whose rule exists but can never fire (verify already warns `flag.never_set` and `rule.never_fires`, and the text is not tied to the warning).

**What changed today.**

1. **Four detectors repair by default** (`MECHANIC_REPAIR_ON` in `pipeline/src/text/mechanics.ts`): `buy`, `ability`, `kill`, and the new `set` (point 2). An independent reader judged all 60 certain findings on the 158 stored specs against the specs themselves (`d-wave4-verdicts.md`): buy 11 of 11 true, ability 4 of 4, kill 2 of 2 (both in one game: thin). For these a false sentence is now rewritten or cut in the game that ships ("You get the sneak skill and Tommy's thanks." loses the skill; a "buy" for something nobody sells is dropped or pointed at its real source). This changes the default path for a game that has such a finding; `identity.test.ts` holds without re-recording (its game has none).
2. **A new detector, `set`**: an item's text promising a reward for collecting a set of it, in a regional game where nothing reads the item (`setHits`, `SET_REWARD`). 12 stored games have one. A second independent reading judged all 12 against the specs and the engine (the second part of `d-wave4-verdicts.md`): 12 true, no bad repair; a collectible does nothing in a regional game beyond being counted, and the end card's "Secrets N" or "Items N" is not a reward for a set. So it is switched on: the false sentence goes, the rest of the text stays, and a text that was only the promise is rebuilt from what the item does (`honestItemText`). The reader's caution: in six of those games the same promise also stands in other text (the reward item's own description, a character's line), which this detector does not touch.
3. **Four false findings removed**, each with a test on its stored game: three gifts the reader found true (an upgrade or ability granted in the same conversation is the item being handed over; a quest that ends on a talk with a character pays its reward in that talk; a line speaks for its own conversation), and "Cook it" on a notebook page about raw food. Gift went from 5 certain to 2.
4. The guard reason no longer says "nothing attacks them" (a neutral pylon can be worn down; what is true is that losing one changes nothing).

**Why five detectors stay off**, from the reader's verdicts (8 of 60 were true with a repair that loses something):

- `source` (7 true, 1 bad repair): the replacement "Find it in a chest in ..." must state the chest's gate when it has one, and say "them" for a plural name.
- `guard` (8 true, 3 bad repairs): when a dropped sentence named the thing, later sentences that point back with she, he, her or him must go too; a sentence with other true content ("through nine waves") must be cut to the guard words, not dropped.
- `enemy` (5 true, 2 bad repairs): cut the enemy from a list and keep the warning; a following sentence that depends on the dropped one must go with it.
- `effect` (9 true, 2 bad repairs, 1 false now mended): cut the false clause and keep a true conjunct; a leftover that still calls the currency experience must be rewritten.
- `gift` (2 true, 3 false now mended): its hits were not judged again after the correction.

So the lead's rule "a promise the game cannot back is rebuilt from what the game does, never left" holds today for four detectors and not for the other five: their findings are still left as warnings, because their repair as written would take true things away.

## What I ran

Recorded in the hand-in message with the numbers. Browser: `boss-hud-check.mjs` (clockwork, three sizes). No model call, nothing on the live site.

## Second task (12:20 UTC): the two uncaught kinds a rule can read

Both are read from the final game alone, so they could be measured on the 158 stored specs. Both now repair by default (`MECHANIC_REPAIR_ON`: buy, ability, kill, set, dead, absent). `identity.test.ts` holds without re-recording.

| Kind | Detector | Findings on the 158 stored specs | Independent reading | State |
|---|---|---|---|---|
| (a) a person or thing that was cut and is still named | `absent` (`absentHits`, verify `mechanics.ts`): a sentence that sends the player to someone or somewhere by name ("Buy it from Pell.", "Talk to Moss at ...", "Opens the way to Map Tower.", "Tub the camel will follow one anywhere."), where every word of the name is missing from every name and title in the spec; then every other sentence in the game that names it | 14 certain in 5 games (10 by form, 4 by the second pass, all 4 in one game), and 1 not certain in a sixth (a sentence of the world's story: "Halcyon Corp pays the police") | Third reading: 10 of 10 claims true, 2 repairs incomplete (the same missing place left standing in the next sentence) and a possessive form missed. Fixed by the second pass. Fourth reading, on every text after that change: 6 of 6 in the affected game true, the other four games' texts read sensibly: safe to switch on | **repairs by default** |
| (b) a promise whose rule can never fire | `dead` (`deadHits`): a dialogue choice sets a flag nothing reads, and a rule waits for a flag of the same stem that nothing sets (two names for one choice, as in The Sunken Library: `chose_forgive_corvin` set, `chose_forgive` read). The bracketed result in the choice's label and the reply's sentences that promise something are the findings | 6 certain in 4 games | Third reading: 6 of 6 true, repairs harmless | **repairs by default** |

What the repairs do: the false sentence is dropped, or the bracket is cut from a choice's label ("Ask her to fight beside you (she heals you in the Vault)" becomes "Ask her to fight beside you."); a "buy it from X" in an item's text is replaced by the item's true source when the game has one ("The Regulator drops it."); an item text left empty is rebuilt from what the item does. An instruction to go to someone who is not in the game is never kept as "the text's only instruction".

What they do not do, said plainly:

- **The Sunken Library's own line stays.** "Thank you. In the fight with the Great Blot, I will heal you once." is found, certain, and not repaired: dropping the sentence leaves "Thank you.", which the text checks reject as saying nothing, so the change is taken back and the finding stays a warning. The real mend there is in the game, not the text (make the rule read the flag the choice sets); that is a compile repair and a play change, not done.
- **`dead` ties a sentence to a dead rule only through a choice.** 40 of the 158 specs have a rule that never fires or reads a flag nothing sets; 4 of them have the two-names shape. For the others (a rule waiting on a reputation never reached, a choice that was never written) no sentence is tied to the rule, and verify's `rule.never_fires` and `flag.never_set` warnings are all there is.
- **`absent` misses a name that something else carries by accident.** The fourth reader found, in the same game, "bring them to Miss Margery" and "Talk to Miss Margery at Margery's Desk" not flagged: an upgrade called "Margery's Thanks" keeps the word in the game's names. Round C's "Odd trades the set for a heart" is caught by `set`, not by `absent` (its form is the warning-only one).
- Leftovers the readers saw that no detector covers: a rule that gives "Corvin's Gilt Leaf" on the forgive path (the rule tests the never-set flag the other way round), "Leave Pip (keep her Kelp Buns)" which changes nothing, "Opens the way to Rooftop Dome" for the start region.

Item 2 of the task (the repairs of `source` and `guard` made careful) was not started: this task's two independent readings were both spent on `absent` (the first found its repair incomplete, the second judged the mended one), and a careful repair that nobody else has read would have to stay switched off by the rule this work follows.

Checks on the final code (`e01478e7` and this doc commit): typecheck of verify and pipeline clean; verify and pipeline suites 344 files (342 pass, 2 skipped), 2,654 tests, 2,641 pass, 12 skipped, 1 todo, 0 failed.
