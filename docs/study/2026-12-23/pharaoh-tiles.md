# The Scribe and the Sun (`pharaoh-tiles`, round F)

| | |
|---|---|
| Play page | https://gen-engine-ten.vercel.app/g/3vtkf3v6r7q2ia2n (published, in the gallery) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/3vtkf3v6r7q2ia2n/v1/bundle.json` (kept in `bundles/pharaoh-tiles.json`) |
| Job / game / seed | `74pq66mwgcmstp5e` / `3vtkf3v6r7q2ia2n` / `637136993` |
| Kind | top view, 2D, stealth_puzzle, regional, simulation version 3 |
| Made | 2026-12-23, about 18:43 UTC, 279 s from start to done, $1.07 (217,265 tokens in, 18,821 out, 8 images) |
| Models | default |

## The request

**Prompt.** A puzzle game for children about ancient Egypt, with no fighting. I am a young scribe exploring a pyramid with my cat. Push stone blocks onto plates, light torches in the right order, match hieroglyphs to their meaning, and collect seven golden scarabs. Each room teaches me one true fact about Egypt. The last room opens the hall of the sun.

**Sheet.** Genre stealth_puzzle (preselected), progression collection, length standard, difficulty relaxed, narrative some, tone mysterious (preselected: cozy), controls WASD. Not offered: view, structure, combat. 18+: not asked. Notes: none.

**Plan review.** Shown once and approved unchanged. It promised "Teaches pushing blocks onto plates", hieroglyph switches, torches lit in order, and "Each solved room gives a Scarab and a true fact".

## How generation went

| Stage | Time | Note |
|---|---|---|
| intake | 3.0 s | |
| brief | 45 s | |
| skeleton | 18 s | "Every room teaches you one true fact about Egypt" |
| fill | 16 s | |
| assets | 130 s | 8 images |
| verify | 100 s | |
| repair | 86 s | "Adjusting the game (simplify, counts)", then "(seed+1)" |
| publish | under 1 s | |

`Job.changes`, verbatim:

- A quest was cut to make the game playable: "Bring Blue Paint to Tia".
- 5 locked ways were opened to make the game playable: "Dark Tombs", "Hall of the Sun", "Great Pyramid Door", "Glyph Door" and "Sun Gate" no longer need a key, a skill or a task first.
- "Sand Gate" was made simpler to make the game playable: it lost its puzzle and its maze.
- "Hall of Writing" was made simpler to make the game playable: it lost its 2 puzzles and its maze.
- "Dark Tombs" was made simpler to make the game playable: it lost a treasure, its 2 puzzles and its maze.
- "Hall of the Sun" was made simpler to make the game playable: it lost its 2 puzzles and its choice.
- You asked for no fighting: the Sand Beetle and two other creatures that could hurt you were taken out.
- Guards can still hurt you if they catch you: sneaking past them is the game.
- "Jackal Statue" hits softer than written (much less damage each hit): the playtest found it too hard for the difficulty you chose.
- The game is shorter than asked: about 5 minutes for a first play, against the 12 minutes you chose.

The playtest line says the beginner test player fell once in the Dark Tombs and finished in about 5 minutes. `visualCheck` did not run (`skipped: "behind"`).

## What was asked against what was made

| Asked | In the game |
|---|---|
| A puzzle game | No. All 7 puzzle beats and 3 mazes were cut; walk, open chests, use the disc |
| Push blocks onto plates | No block, no plate |
| Light torches in the right order | One torch, no order |
| Match hieroglyphs to their meaning | One sign and two switches, beside a door that opens by hand |
| Seven golden scarabs | Six needed, nine in the world, "7" in half the texts |
| One true fact per room | One in the whole game (wavy lines mean water) |
| The last room opens the hall of the sun | The hall is open from the start |
| With my cat | Miu stands at the Sand Gate, drawn as a shopkeeper cat |
| Ancient Egypt | On the title card. In play: a desert camp, East Asian temple halls, a gothic crypt |
| No fighting | Yes. Spikes and statues still hurt |
| For children, relaxed | Easy to follow, but the spikes knock beginners down |

**Fact check.** Every sign, line, toast and item text was read.

| Taught | True? |
|---|---|
| "This glyph means water... the wavy lines" | True (the ripple sign) |
| "Water means the river" | Not a fact; muddles the line above |
| Title card scroll pairs ibis with lotus, ankh with falcon | Not real pairs; it is a picture, but it looks like the lesson |

Nothing else about Egypt is stated, so nothing else can be false. "Master Senu can finally rest" in the win text reads as a death; odd for children.

## Playthrough

### In Node with the bots

9 of 9 runs won (`data/pharaoh-tiles/botplay.md`). Page seed: 2:26 low, 2:41 mid, 2:40 high, one fall each. Seed 1: 2:21, no falls. Seed 2: 2:53 to 3:21, two or three falls. All 11 falls were spikes or a flame jet, none an enemy.

### In the real player

**The scripted player reached the ending by play, with no injected jump** (won at sim 460.7 s; end card 7:04, 5 knocked down, 760 damage, 10 items).

- **Title.** Lovely and on theme (`img/pharaoh-tiles-07-title-card.webp`).
- **First frame.** The hero stands in the middle in a pool of light. The goal is top right, its edge under the gallery note. Nobody to talk to is in view. The banner warns of Sand Beetles that do not exist. It does not look like Egypt, and the hero is not a child (`img/pharaoh-tiles-01-first-frame.webp`).
- **Sand Gate.** Senu gives the quest beside a tent and a grid of brick squares. North through a free-standing wooden door.
- **Hall of Writing.** Jackal Key in a chest. Tia thanks the player for paint nobody brought. The glyph door opens by hand (`img/pharaoh-tiles-02-hall-of-writing.webp`).
- **Dark Tombs.** Lamp from a chest, then scarabs. Five falls at one spike field; the script is clumsy at a low frame rate and a free lane runs beside it, but the bots fell there too.
- **Back south** for the rest. At 5 of 6 the guide pointed at the sealed scarab; a chest opened on the way gave the sixth.
- **Hall of the Sun.** Use the disc, victory. Counter 7/6 (`img/pharaoh-tiles-06-hall-of-the-sun-7-of-6.webp`).

A tour from the five saved states also ended in a win, but not by play alone: the harness counts 6 injected jumps (the five state loads and one stage). It got stuck twice at the sealed scarab with "no walkable way to the marker" (`img/pharaoh-tiles-04-sealed-scarab-stuck.webp`) and had to be moved on.

## Issues

Full bodies, evidence and fixes: `issues/pharaoh-tiles.json`.

### pharaoh-tiles-01: "A puzzle game for children" ships without one puzzle: The Scribe and the Sun lost all 7 puzzle beats, 3 mazes and 5 gates, and its title still says to push blocks
- **Severity / area:** blocker / pipeline
- **Seen:** The prompt asks to push stone blocks onto plates, light torches in order and match hieroglyphs. The finished game has no block and no plate. It has one torch, and two glyph switches beside a door that opens by hand. Play is: walk to chests, walk round spikes, use the Sun Disc. The title card still says "Read ancient signs, push blocks and light torches", and the intro says "its doors are locked".
- **Expected:** A game whose request and genre are puzzles keeps at least one working puzzle in most regions, or the build fails honestly. It must never publish "a puzzle game" with none.
- **Cause:** Confirmed in code.
- `packages/pipeline/src/stages/core.ts`, `CHALLENGE`: puzzles and mazes are left out on purpose ("they come and go with gates (openFix), which is a separate promise"). For `stealth_puzzle` the core is therefore only `["hazards"]`: the spikes are protected and the puzzles are not.
- `packages/pipeline/src/stages/fixes.ts`, `openFix`: one rung deletes every gate and filters out every `key_door` and `puzzle` beat of every region at once, not only the failing one. `trimFixKeeping` then drops the mazes as optional.
- `coreLost()` on the result returns `[]` (shown by `repro/core.ts`).

Not known: which check failed first and started the ladder. The timeline shows only "Adjusting the game (simplify, counts)" and "(seed+1)". The live build record (`"record": "74pq66mwgcmstp5e"` in the logs request) would say.
- **Why the build did not catch it:** The checklist line "Push-block and pressure-plate puzzles appear in the pyramid." was written with `check: "manual"`, and `packages/verify/src/checklist.ts` returns true for every manual line. `structure.core_lost` looks only at `CHALLENGE`. #67 fixed the same rung for locks and #38 for climbing; puzzles were left out of both.

### pharaoh-tiles-02: "Each room teaches me one true fact about Egypt" was never made in The Scribe and the Sun, and the creator is not told
- **Severity / area:** major / pipeline
- **Seen:** The only thing about Egypt in the whole game is one sign, "This glyph means water. Pull the switch with the wavy lines.", and its toast, "Right glyph! The Glyph Door is open. Water means the river." The Sand Gate, Dark Tombs and Hall of the Sun teach nothing. The approved plan said "Each solved room gives a Scarab and a true fact", and the page said "Every room teaches you one true fact about Egypt" while building. Nothing on the finished page says this was dropped.
- **Expected:** One short true fact per region, shown when the room is solved, or a plain line to the creator that the facts were left out.
- **Cause:** Confirmed for the silence, guess for the missing writing.
- The checklist holds `c_manual_6` "Each solved room shows one true fact about ancient Egypt." with `check: "manual"`; `packages/verify/src/checklist.ts` passes every manual line, and nothing turns a manual line into a change line.
- `c_has_ability_light` stands for "Light torches in the right order", but only checks that the hero has the light ability.
- Guess: no stage is told to write the facts. The puzzle beats that would have carried them may also have been cut by the ladder (f-pharaoh-tiles-01).
- **Why the build did not catch it:** Manual checklist lines are never evaluated and never reported as unchecked.

### pharaoh-tiles-03: an ancient Egyptian pyramid is drawn as an East Asian temple: pagoda roofs, red lanterns, armoured guardian statues, a samurai and a Victorian librarian in The Scribe and the Sun
- **Severity / area:** major / assets
- **Seen:** The title card shows a child scribe in linen with a grey cat before an Egyptian hall. Play then starts with an adult in a long brown coat in a desert camp. The Hall of Writing and Hall of the Sun have green curved pagoda roofs, temple bells, red lanterns and armoured East Asian guardian statues. Tia, an apprentice, is a samurai with a sword. Master Senu is a green gnome. Miu the small grey cat is an orange cat in a shopkeeper's apron. The Golden Scarab is a pink gem, the Blue Paint a burning pot, and the Great Pyramid Door a wooden medieval door standing free beside a stone well. There is no pyramid anywhere.
- **Expected:** Sandstone halls, painted columns, a pyramid at the entrance, a child scribe and a grey cat. At the least, no scenery from another culture.
- **Cause:** Confirmed in code.
- `packages/assets/src/taxonomy/biomes_b.ts` writes the `temple` set as "tall red temple gate with curved roof" and pagodas, while the vocabulary the model reads calls `temple` neutrally altars, braziers and carved walls. The model picks `temple` for an Egyptian hall and gets an East Asian one.
- `packages/pipeline/src/assets/slots.ts`, `THEME_RULES`: no rule for Egypt, pyramid or pharaoh, so nothing redirects the set.
- The library has desert and sandstone ruin art, a sarcophagus and a small obelisk, but no Egyptian scenery set.
- **Why the build did not catch it:** `visualCheck` was `{"ran": false, "skipped": "behind"}`, so no model looked at the game. The offline fit judges one slot at a time and has no notion of culture or period. #55 (open) covers single wrong picks; this one is a whole biome set.

### pharaoh-tiles-04: the guide sends the player to a Golden Scarab sealed in blocks they cannot break, in The Scribe and the Sun's opening area
- **Severity / area:** major / worldgen
- **Seen:** Beside Senu's Tent stands a 5 by 5 pile of brick squares with a Golden Scarab inside. If the player holds 5 of 6 scarabs in the Sand Gate, the card says "Pick up a Golden Scarab at the Sand Gate." and the marker points into the pile. The hero has no weapon and cannot break it. Pushing, dashing and every key do nothing. The guide does not mention that scarabs in chests elsewhere would also do.
- **Expected:** No breakable screen in a game whose hero cannot break anything, and the guide never targets what the player cannot reach.
- **Cause:** Confirmed in code.
- `packages/worldgen/src/top/overworld.ts`, `hideTrail`: fills a 5 by 5 square with `Tile.Breakable` for every secret, whatever the player's weapon. `dungeon.ts` does the same for secret side rooms.
- `packages/sim/src/guide/plan.ts`, `acquire`: takes the nearest loose copy by straight distance, with no reach check, and prefers it to any chest.
- The hero's weapon `reed_pen` is of kind `none`, and only attacks, bombs and pounds break the tile.
- **Why the build did not catch it:** The world check treats breakable tiles as walkable. The progression solver and the bot's path-finder know they are walls for an unarmed hero, but the quest is still winnable with the other scarabs, so nothing is reported. The bot simply takes another one.

### pharaoh-tiles-05: Tia thanks the player for paint they never brought and tells them to use a Cat Bell they do not have (The Scribe and the Sun): a cut quest leaves its "done" line as the first thing said
- **Severity / area:** minor / pipeline
- **Seen:** First meeting: "Thank you, Meri! Next, head to the Dark Tombs with the Jackal Key. Use the Cat Bell to fetch pickups." Nothing was brought and there is no Cat Bell. Her real first lines and her choice can never appear. Blue Paint lies in the same hall with no use.
- **Expected:** Her first-meeting line, without the paint request.
- **Cause:** Confirmed in code: `packages/pipeline/src/compile/prune.ts`, `pruneOnce`. When a condition names a cut quest it removes only the condition, not the start it guards. A start that waited for "quest done" becomes unconditional, and as it stands first it hides the others.
- **Why the build did not catch it:** Verify reports `dialogue.start_shadowed` for `tia_talk` but only as a warning, and nothing acts on it after the ladder. Related: #245, #96.

### pharaoh-tiles-06: every fall in The Scribe and the Sun is on spikes, but the build softens the Jackal Statue and tells the creator the statue was too hard
- **Severity / area:** minor / verify
- **Seen:** The creator of a relaxed children's game reads: "Jackal Statue hits softer than written (much less damage each hit): the playtest found it too hard". The spikes, which cause every fall, are unchanged and never mentioned. All nine bot runs were won, but 6 of 9 fell to spikes or flame jets, up to 3 times a run (Dark Tombs, and Hall of Writing on another seed).
- **Expected:** What caused the falls is what gets eased (fewer spike fields or softer spikes for a relaxed game), and the line names it.
- **Cause:** Confirmed in code: `packages/verify/src/dynamic/human/stage.ts`, the loop over `run.regions`: a region with too many falls has the damage of all its own enemies multiplied, whatever caused the falls, and the reason given is the fall count.
- **Why the build did not catch it:** The region record counts falls without their source. After easing, nothing checks that the falls went down. Related: #99 (bot and spikes), #172 (hazards named in a no-fighting game).

### pharaoh-tiles-07: the three sprites drawn for The Scribe and the Sun are never seen (two removed creatures and an item placed nowhere) while the hero keeps a poor picture
- **Severity / area:** minor / pipeline / existing #61
- **Seen:** The hero is drawn as an adult librarian in a coat, not the child scribe of the title card. The game's three custom sprites went to the Dart Mask, the Watching Eye and the Date Snack. None appears in play.
- **Expected:** The hero first, then what is really placed.
- **Cause:** Partly confirmed: sprites are ordered while the spec is still being changed, so creatures removed later were already paid for. Guess: why the hero, which comes first in the order `packages/pipeline/src/assets/resolve.ts` describes and was classed poor in the re-run, was passed over. The re-run used the offline picker; the live model match may have judged it fit.
- **Why the build did not catch it:** Nothing compares the generated sprites with the shipped world.

### pharaoh-tiles-08: seven scarabs or six? The Scribe and the Sun's title, goal and win text say 7, Senu and the tracker say 6, the counter ends on 7/6 and the world holds 9
- **Severity / area:** minor / pipeline
- **Seen:** Title goal: "Gather 7 Golden Scarabs". Senu: "find 6 Golden Scarabs". The tracker: 0/6. The counter reads 7/6 near the end (`docs/study/2026-12-23/img/pharaoh-tiles-06-hall-of-the-sun-7-of-6.webp`). The win card says "You collected 7 Golden Scarabs" to someone who collected 6. The prompt asked for seven.
- **Expected:** Seven everywhere, as asked.
- **Cause:** Confirmed for the text: `packages/pipeline/src/text/final.ts`, `countedPaths` covers dialogue, quest descriptions and the intro, but not tagline, synopsis, goal, win and lose text, item text or stage text. Confirmed for the count: `countFix` in `packages/pipeline/src/stages/fixes.ts` lowers `n` to what an earlier world held, and nothing raises it again when a later rung or the next seed places more.
- **Why the build did not catch it:** `fixQuotedCounts` settles only the paths it knows. #284 covers the counter reading over its goal.

### pharaoh-tiles-09: the Golden Sun Disc can be lit before any scarab is found, and the game then ends in a different place without its last scene (The Scribe and the Sun)
- **Severity / area:** minor / pipeline
- **Seen:** With every way opened, the disc works from the start: "The Golden Sun Disc is lit. Sunlight fills the pyramid." with 0 scarabs, and the quest goes on as if nothing happened. When the sixth scarab is found later, the victory card appears at once, wherever the player is.
- **Expected:** The disc answers only when the scarabs are found ("Find 6 Golden Scarabs first").
- **Cause:** Confirmed in code: `openFix` in `packages/pipeline/src/stages/fixes.ts` removes every gate that is not a boss gate, including the one guarding the last objective ("Sun Gate" is in the change list). The objective counts an object already used, so the last stage passes the moment it begins.
- **Why the build did not catch it:** The bots follow the quest in order and never try the ending early.

### pharaoh-tiles-10: The Scribe and the Sun warns of Sand Beetles, Watching Eyes, locked doors and keys that are not in the game
- **Severity / area:** minor / pipeline / existing #50
- **Seen:** The first banner says to watch for Sand Beetles; none exist. Later texts speak of Watching Eyes that guard the halls, Jackal Statues in a hall that has none, a Jackal Key that opens the Jackal Door (it opens by hand), Miu who fetches pickups (who stays at the Sand Gate and only talks), and torches to light in order (there is one).
- **Expected:** Text names only what the shipped game has.
- **Cause:** Guess: the text refresh after the ladder (`packages/pipeline/src/text/stale.ts`) and the peace pass (`packages/pipeline/src/stages/calm.ts`) leave region banners and item texts that name a removed creature or an opened lock. Where the lines slip through was not traced.
- **Why the build did not catch it:** The checks see most of these (above) but only warn.

### pharaoh-tiles-11: the "Your game is in the gallery" note covers the top of the game and part of the goal card until closed, through the whole of The Scribe and the Sun
- **Severity / area:** minor / web
- **Seen:** After the build, the creator's first game is played under a white note at the top centre. It covers the left edge of the goal card and, in the pause menu, the title. It stays through play to the victory card unless the creator presses x.
- **Expected:** The note closes itself when play starts, or sits outside the game's frame.
- **Cause:** Confirmed in code: `apps/web/components/play/PlayClient.tsx`, the `creatorNote` element: it is laid over the player and stays until closed, by design.
- **Why the build did not catch it:** The browser flows check that the note appears, not what it covers during play.

### pharaoh-tiles-12: purple fans of dark lines spread from every small rock and bush in the desert of The Scribe and the Sun
- **Severity / area:** polish / runtime
- **Seen:** In the Sand Gate each clump of palms, rocks or bones sits in a purple blot with straight dark lines fanning out, like a broken shadow.
- **Expected:** A soft edge or contact shadow.
- **Cause:** Guess, not tried: `packages/runtime/src/render2d/terrain/top.ts`, `buildNaturalWalls`, strokes each clump's outline three times in the shadow colour, up to 3.5 tiles wide with round joins. On a clump only one or two tiles wide such a stroke is wider than the shape, so its transparent pieces overlap in a fan.
- **Why the build did not catch it:** `visualCheck` did not run ("behind"), and no check looks at terrain drawing.

## What worked well

- The title card: warm, on theme, and it shows the promised hero and cat.
- The guide named the next step at every point, and the game could be finished without help.
- The change list was honest about the lost puzzles, the opened doors and the short length.
- Signs answer a wrong glyph kindly: "Try again. Read the Glyph Sign for the right picture."
- No fighting was kept: nothing asks the player to attack.

## Not checked

- Which check failed first and started the repair ladder (it needs the live build record).
- The cause of the console errors: `/api/telemetry` answered 403 twice in the full run.
- Touch, other screen sizes, sound, and the creator's edits.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | 3 of 3 / 3 of 3 / 3 of 3 |
| Bot: simulated minutes to finish (mid) | 2:41 on the page seed |
| Bot: falls (low / mid / high), page seed | 1 / 1 / 1 |
| Real player: sim minutes played, share reached without an injected jump | 7.7, all of it (full run) |
| Console errors / HUD findings (full run) | 2 / 0 |
| Issues: blocker / major / minor / polish | 1 / 3 / 7 / 1 |
