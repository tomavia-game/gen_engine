# Pearls in the Snow (`hotel-heron`, round A)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/4gixj8nngmt8qhwy` (unpublished: opens in the creator's browser only) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/4gixj8nngmt8qhwy/draft/916f52e407/bundle.json` |
| Job / game / seed | `6dgdwnx5jn7si66z` / `4gixj8nngmt8qhwy` / `110167165` |
| Kind | top view, 2D render, regional game (genre `story_adventure`, layouts top_town, top_dungeon, top_overworld), five regions, no open world |
| Made | 2026-12-14, 07:05:36 to 07:07:53 UTC, 137 s from start to done (134 s of build after the sheet, including 5 s of plan review), $1.04 (291,314 in, 24,238 out, 2 images: the title card and the Bell Hound sprite) |
| Models | default |

![title card](img/hotel-heron-00-titlecard.webp)

## The request

**Prompt.** A detective mystery with no fighting at all. I am an inspector snowed in at a seaside hotel where the owner's pearl necklace has vanished. Walk the hotel from above, question six guests, search their rooms for clues, catch people in lies by showing them what I found, and at the end accuse one of them in the dining room. The ending depends on whether I accuse the right guest.

This is the round's edge-of-the-engine prompt: the engine has no mystery genre, no interrogation and no evidence system, and the request says so in plain words ("no fighting at all", "catch people in lies by showing them", "the ending depends on").

**Sheet.** Intake summary: "A snowed-in seaside hotel mystery where you question six guests, search rooms for clues, expose lies, and make a final accusation that decides the ending."

| Question | Intake preselected | Sent |
|---|---|---|
| view | top | top |
| genre | story_adventure ("A story with choices") | story_adventure |
| structure | town_and_dungeons | town_and_dungeons |
| camera (open worlds only) | chase | chase |
| size (open worlds only) | M | M |
| progression | story | story |
| length | standard ("About ten to fifteen minutes with a proper ending") | standard |
| narrative | rich | rich |
| tone | mysterious | mysterious |
| features (open worlds only) | interiors, secrets, bystanders, companions, animals | same |
| notes | (empty) | (empty) |

Not offered: **combat** (the config's `none`) and **difficulty** (the config's `relaxed`). The sheet asks neither for any `story_adventure` (hotel-heron-13). Intake did read "no fighting" from the prompt: the shipped player has no weapon.

No notice: `Job.notice` is absent (hotel-heron-14).

18+: intake found the theme "police" (an inspector) and the creator did not confirm; nothing in the game depends on it (hotel-heron-17).

**Plan review.** Used and approved unchanged (`plan-0.json`, shown at 07:06:27 after 48 s, approved 1 s later). The plan as shown:

- Pitch: "Question six hotel guests, search their rooms, and accuse the pearl thief in the Dining Room." Loop: "Search rooms for clues, then show a clue to the guest it contradicts. Each caught lie unlocks a new room."
- Places: Grand Lobby (learn to show clues), Guest Wing (rooms, the Night Porter, "each caught lie unlocks the next door"), Frozen Garden (gulls, the Bell Hound, "the Wet Ticket and Storm Lantern"), Cold Cellar ("Sneak in the dark with your lantern past steam valves and find the frozen pearls"), Dining Room ("Gather all six guests and accuse one; your proof decides the ending").
- Cast with a secret each: Lady Vane borrowed the pearls for a photo, Captain Holt checked his boat, Dr. Pell hides a gambling debt, Mr. Finch (the culprit) swapped the pearls for glass and froze the real ones in the cellar, Mrs. Oduya protects a friend, Mr. Bram lies about the cellar key to hide his cake.
- Six story parts ending "In the Dining Room you accuse one guest; the truth or a mistake ends the night." The reveal notes add "Accuse the wrong guest and the thief walks free."

A good plan for the prompt. What shipped against it is below: of the six secrets only Finch's survives as a fact the game acts on, and the last line of the plan is not true of the game (hotel-heron-01).

## How generation went

| Stage | Seconds | Notes shown to the creator |
|---|---|---|
| Reading your idea (intake) | 2.5 | |
| Designing the game (brief) | 43 before the review, 0.007 after | "Building the plan you approved" |
| Plan review | 5.5 (waiting for the approval) | |
| Planning the world (skeleton) | 18.1 | Building the world |
| Writing, casting and painting (fill) | 15.6 | Writing dialogue, encounters and text; Checking the game's text. Shown as running until the very end, beside Playtesting and Packaging (as in cannery-row-17) |
| Choosing the art (assets) | 40.4 | Finding art (in parallel from 07:06:49) |
| Playtesting (verify) | about 16 | Checking the game; Playing the game |
| Fixing what the playtest found (repair) | 21.3 | "Fixing 2 problems (round 1)" at 07:07:05 (a model round on static errors), "Adjusting the game (seed+3)" at 07:07:21 (the third new world seed), Playtested |
| Packaging (publish) | 25.1 | Final look (`needs_shots` for 22 s; no screenshots are sent through the API, so the visual check was skipped) |

Spend: $0.18 at the plan review, $0.62 after the skeleton, $1.04 by the end of fill; the playtest and repair rounds after that cost nothing in model calls.

`Job.changes`, verbatim:

> Cut to make the game playable: The Storm Lantern grants light to search the dark Cold Cellar.
>
> A quest was cut to make the game playable: "Catch Captain Holt's Lie".

The creator was told these two. Not told: the shipped spec still fails verify (`checklist.fail`, "light is never available", an error that `blocking()` in `packages/pipeline/src/stages/fixes.ts` deliberately never blocks on); the Cellar Key and the Wet Ticket became clues to nothing when the quest went; and the build's text pass then rewrote the goal, the quest title and the win line into fragments (hotel-heron-04). "seed+3" means the first world and two rerolls failed the bot before the third passed; seed 2 below shows how (hotel-heron-09).

What of the prompt did not arrive: an ending that depends on the accusation (hotel-heron-01); questioning (hotel-heron-02); catching more than one lie, and catching it yourself (hotel-heron-02); rooms that a caught lie unlocks (hotel-heron-06); the pearls themselves (hotel-heron-05); "no fighting at all" holds for the player but not for the hotel (hotel-heron-08); the inspector (hotel-heron-11); a hotel (hotel-heron-12).

## What was asked against what was made

| Asked | Made | Verdict |
|---|---|---|
| A detective mystery | One linear quest of eight stages: talk to Mrs. Hale, take the Torn Glove to Lady Vane, take the Fake Pearl to Mrs. Hale, pick up the Ledger Page, walk to the Ice Room, choose. No step asks the player to work anything out | lacks it |
| No fighting at all | No weapon, no kills possible; two Bell Hounds and a Storm Gull in the garden, a spike room and a flame jet in the cellar can still hurt (3 hearts, respawn) | weaker (hotel-heron-08) |
| Inspector snowed in at a seaside hotel | Inspector Wren; snow, a frozen garden, a boathouse; drawn as an aviator in a medieval castle and crypt | has it in text, not in pictures (hotel-heron-11, -12) |
| The owner's pearl necklace has vanished | Mrs. Hale's necklace; the Pearl Necklace item exists but nothing gives it, and the "Frozen Pearls" chest gives nothing | weaker (hotel-heron-05) |
| Walk the hotel from above | Top view, five areas: Grand Lobby, Guest Wing, Frozen Garden, Cold Cellar, Dining Room | has it |
| Question six guests | Six guests exist (Lady Vane, Captain Holt, Dr. Pell, Mr. Finch, Mrs. Oduya, Mr. Bram). None is questioned: each has one or two fixed lines, five of which begin "Head on to the ... next". Only Lady Vane and Mr. Bram are needed at all | lacks it (hotel-heron-02) |
| Search their rooms for clues | Two rooms (Lady Vane's, Mr. Finch's), one chest each; the Torn Glove in the linen closet; the Wet Ticket at the boathouse, two Cellar Keys in the garden. Holt, Pell, Oduya and Bram have no rooms | weaker |
| Catch people in lies by showing them what I found | One lie: handing the Torn Glove to Lady Vane plays "Delivered Torn Glove." and the toasts "Lady Vane lied. Her door is open." / "Lady Vane's lie is broken. Her room is open."; Lady Vane says nothing about it. The Fake Pearl goes to the owner, not a liar. The Ledger Page and the Wet Ticket are shown to no one | weaker, close to lacking (hotel-heron-02) |
| Each caught lie unlocks a room (plan) | The doors open with the interact key from the first minute, and stand inside the rooms rather than in their doorways | lacks it (hotel-heron-06) |
| Accuse one of them in the dining room | A three-way choice in Mr. Bram's conversation (Finch, Vane, Bram), open once the Ice Room is reached; Holt, Pell and Oduya cannot be accused; the labels name the answer | weaker (hotel-heron-01) |
| The ending depends on whether I accuse the right guest | Every choice wins with "Mr. Finch is caught. The pearls are home." | lacks it (hotel-heron-01) |
| Rich story, mysterious tone | Six secrets in the plan; none is in the game's text except Finch's | weaker (hotel-heron-02) |
| Standard length (10 to 15 minutes) | `meta.minutes: 14`; the bots finish in 1:22 | lacks it (hotel-heron-15) |
| Relaxed (config; not offered) | `meta.difficulty: standard`, Cold Cellar difficulty 6 | the sheet did not ask (hotel-heron-13) |

## Playthrough

### In Node with the bots

Source: `study-runs/a/hotel-heron/botplay.md` (`scripts/study/botplay.ts`, play-page seed 110167165 and seeds 1 and 2, bundle balance `night_porter.damage x1.25`), plus a replay of seed 2 with `packages/verify/scripts/playtest.ts --seed 2 --log --trace`, three probes written for this doc that drive the sim by hand (`createSim` with the bundle's world and balance, the player moved with `inject({ pos })`, conversations driven with `dialogue_advance` and `dialogue_choice`), and ASCII maps of every area on both seeds built with `buildWorld(spec, seed)`.

| Seed | Skill | Outcome | Sim time | Deaths | Damage |
|---|---|---|---|---|---|
| 110167165 (play) | low, mid, high | won | 1:22 | 0 | 0 |
| 1 | low, mid, high | won | 1:25 | 0 | 0 |
| 2 | low, mid, high | softlock in the Cold Cellar's spike room | 2:48 | 5 | 550 |

The three skills play the same run tick for tick: there is nothing to fight, so skill changes nothing.

The mid-skill run on the play seed, step by step (`traces/mid-s110167165.jsonl`, decision log):

| t | Where | What happened |
|---|---|---|
| 0.0 s | Grand Lobby | Quest "Find the Ledger Page at the Room of Mr." starts: "Talk to Mrs. Hale in the Grand Lobby." |
| 2.0 s | Grand Lobby | Mrs. Hale's first line; the quest advances twice in the same tick, past "Find the Torn Glove in the Guest Wing", to "Bring the Torn Glove to Lady Vane at the Lobby Fireplace" while the player holds no glove (hotel-heron-10) |
| 7.6 to 13.7 s | Guest Wing | Picks up the Torn Glove at the Linen Closet, walks back |
| 19.4 s | Grand Lobby | Talks to Lady Vane: glove delivered, the two lie toasts, stage "Open Vane's Jewel Box in Guest Wing to get the Fake Pearl" |
| 25.5 to 31.3 s | Guest Wing | Opens Lady Vane's Door and the Jewel Box: Fake Pearl |
| 42.5 s | Grand Lobby | Fake Pearl to Mrs. Hale, toast "Mr. Finch's door is open." |
| 47.9 to 60.7 s | Guest Wing | Opens Finch's Case: Ledger Page. Nothing is done with it; the next stage is "Reach the Ice Room in the east of the Cold Cellar" |
| 61.9 to 72.7 s | Frozen Garden | 10 s across the garden, past the hounds, unhurt |
| 72.7 to 85.9 s | Cold Cellar | 13 s through the dark cellar and the spike room, unhurt; reaching the Ice Room sets `pearls_found` |
| 85.9 to 86.8 s | Dining Room | Talks to Mr. Bram, picks the first choice (Finch): won |

Seed 2 (`softlock`): the bot enters the Cold Cellar at 72.7 s and walks into the hazards room (room `r3` at 21,31, 13 x 9 tiles, sixteen spike tiles and a flame jet). From 77.5 s it oscillates between about (29.8, 39.0) and (32.5, 37.5), cutting the corner of the spike rows at x 29 to 32, y 36 to 37 toward the exit at the room's north-east, losing 10 hp per touch; it dies at 89.5 s, respawns at the cellar's entrance, walks back to the same spot and dies again four more times. The map shows a clean way round: the whole of row 35 and column 33 are free. The death text is "The spikes knocked you down in the Cold Cellar. Go around the spikes, or dash over them." On the play seed the same room has its spikes in two short rows with the middle open (twelve spike tiles), and the bot crosses it untouched. See hotel-heron-09.

What the bots' wins do not show, found with the probes:

1. **Any accusation wins.** From `states/area-dining_room.json`, talking to Mr. Bram and choosing each of the three answers in turn: all three end `mode: won` with the banner "Mr. Finch is caught. The pearls are home." and the end text "You named Mr. Case closed." (hotel-heron-01).
2. **Rooms are open from the start.** From a fresh start, in the Guest Wing: Lady Vane's Door, Mr. Finch's Door and the "Cellar Door" all open with one press of interact before Mrs. Hale has been spoken to; the Fake Pearl and the Ledger Page are in the inventory 2.7 s into the game (hotel-heron-06).
3. **Searching first softlocks the game.** Pick up the Fake Pearl before talking to Mrs. Hale, then talk to her: "Delivered Fake Pearl." Later stage 4, "Find the Fake Pearl in Lady Vane's room", can never complete: the pearl was handed over, the Jewel Box is open and empty, the guide has no target. Two minutes later the stage is unchanged (hotel-heron-03).
4. **Only two guests are needed.** The whole quest talks to Mrs. Hale (the owner, not a guest), Lady Vane (to hand over the glove) and Mr. Bram (to choose). Holt, Pell, Finch and Oduya can be ignored; the suspect who did it is never spoken to.

### In the real player

**TODO (part 2):** not played yet. `scripts/study/play-live.mjs` is still being built; this section is written when it is ready. What to look at, in order:

1. Title card and briefing: the goal line "Decide what to do.", the intro starting "Recover it before the guests leave.", the quest title "Find the Ledger Page at the Room of Mr." in the tracker.
2. The cast on screen: can a person tell Mrs. Hale (Princess) from Lady Vane (Queen, hue -60); the inspector as a goggled aviator; Mrs. Oduya as a bearded fisherman.
3. The Grand Lobby: is Mrs. Hale at the Front Desk as the intro says (the world puts her near the start, the desk is 17 tiles away); the tracker skipping "Find the Torn Glove"; what a lobby drawn with battlement walls, a cannon and a dropped helmet looks like.
4. The Guest Wing: where Lady Vane's and Mr. Finch's doors stand (the map puts each in the middle of its room, on a through corridor); whether a person walks round them; the "Cellar Door" by the Linen Closet that leads nowhere.
5. Delivering the Torn Glove: what Lady Vane's "lie is broken" moment looks like (two toasts, her unrelated line).
6. The early-clue softlock (hotel-heron-03) reproduced by keyboard from the title.
7. The Frozen Garden: the hounds and the gull, whether a person with no weapon is hurt; the Wet Ticket and the two Cellar Keys.
8. The Cold Cellar: how dark "dark" is without the lantern; the spike room and the green-fire flame jet; the Frozen Pearls chest (a skull chest full of gold) and what opening it does.
9. The Dining Room: Mr. Bram's accusation, each of the three choices, what the screen shows when "The guest is innocent ... The case is lost." and the win banner arrive in the same tick, and the end card text.
10. Console errors, HUD overlaps.

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### hotel-heron-01: The accusation decides nothing: all three choices win with "Mr. Finch is caught", and the choice labels give the culprit away
- **GitHub:** [#36](https://github.com/tomavia-game/gen_engine/issues/36)
- **Severity / area:** blocker / pipeline (with verify)
- **Evidence:** `dialogues[6]` (`mr_bram_talk`), node `pick`: "Accuse Mr. Finch (the pearls go back to Mrs. Hale)" sets `chose_finch`, `accused`; "Accuse Lady Vane (the thief may escape)" and "Accuse Mr. Bram (the thief may escape)" set `chose_wrong_guest`, `accused`. Quest stage 8 is `choice accused`, so any answer completes the quest; `win` is `quest find_the_pearls`, and rule `finch_caught` (`quest_done`) shows the banner "Mr. Finch is caught. The pearls are home." and wins with "You named Mr. Case closed." Nothing reads `chose_wrong_guest` or `chose_finch` (verify's own warnings `flag.unused` at `dialogues[6].nodes[2].choices[0..1].do[0]`). The `wrong` node ("The guest is innocent. Mr. Finch slips out into the snow with a smile. The case is lost.") plays in the same tick as the win. Probe: choices 0, 1 and 2 from `states/area-dining_room.json` all end `mode: won`, same banner, same end text. Only three of the six guests can be accused, and the host of the accusation (Bram) is one of them. The plan's reveal note promised "Accuse the wrong guest and the thief walks free"; the prompt says "The ending depends on whether I accuse the right guest."
- **Reproduce:** game `4gixj8nngmt8qhwy`, seed 110167165, `states/area-dining_room.json`; walk to Mr. Bram, interact, advance, pick "Accuse Lady Vane".
- **Expected:** a wrong accusation ends the game differently: the vocabulary has the `lose` action (the choice's `do`, or a rule on `chose_wrong_guest`), and the win rule should require `chose_finch`. Labels should not say which answer is right; every guest should be accusable.
- **First guess at the cause:** the model wrote the two endings as dialogue nodes only and tied the win to "a choice was made"; compile has no rule that a `choice` stage whose options set different flags must lead to different outcomes, and regional games have no ending system (`set_ending` and `open.story.endings` are open-world only), so "the ending depends" can only be built with `lose`, which the brief prompt does not suggest (guess). The `(the thief may escape)` labels look like the model following the "choice with visible consequence" card literally.
- **Why the build did not catch it:** the brief's checklist line "The final accusation in the Dining Room is a choice that changes the ending" is checked by `has_choice`, which passes when any choice exists (as in cannery-row-05). `flag.unused` is a warning. The bot picks the first choice and wins; no bot tries the others.

### hotel-heron-02: Nobody is questioned and almost no lie is caught: guests are signposts, one lie is broken by a toast, two clues lead nowhere
- **GitHub:** [#64](https://github.com/tomavia-game/gen_engine/issues/64), [#70](https://github.com/tomavia-game/gen_engine/issues/70)
- **Severity / area:** major / pipeline
- **Evidence:** every suspect's first line is a direction: Lady Vane "Head on to the Guest Wing next, darling inspector."; Captain Holt "Grunt. Head on to the Cold Cellar next, Wren. I stayed in all night."; Dr. Pell "Head on to the Frozen Garden next, my friend. ..."; Mr. Finch "Head on to the Frozen Garden next, dear Inspector. ... I am happy to help."; Mrs. Oduya "Head on to the Cold Cellar next, dear. ..."; Mr. Bram "You have come a long way, chief. The Dining Room is the last stop." (the template `directionLine` in `packages/pipeline/src/text/templates.ts` word for word). None of them has a choice, a line that changes with a clue held (`has_item`), or a reaction to being caught. Of the plan's six secrets only Finch's is acted on; Vane's (borrowed for a photo), Pell's, Oduya's and Bram's never appear. The one lie caught: delivering the Torn Glove to Lady Vane gives the toasts "Delivered Torn Glove.", "Lady Vane lied. Her door is open." and "Lady Vane's lie is broken. Her room is open." in one tick (rule `vane_lie_broken` and the stage's `then` both say it), while Lady Vane's next line is still "... I never touched that safe." The Fake Pearl is shown to the owner. The Ledger Page item says "Show it to Mr. Finch in the Guest Wing" and no stage or line uses it; the Wet Ticket says "Show it to Captain Holt", Holt says "Show me the Wet Ticket if you think I lied.", and his quest was cut. The culprit is never confronted.
- **Reproduce:** `inspect.md`, "Conversations"; in play, talk to each guest before and after picking up a clue.
- **Expected:** each guest gives a statement; showing the clue that contradicts it (a dialogue choice with `if has_item`, or a `deliver` stage to that guest) gets a different line, a confession of the small secret, and the flag the plan's loop needs; Finch is confronted with the Ledger Page.
- **First guess at the cause:** two pushes in the same direction. The writing rules (`skills/writing-directive-dialogue`: "Every conversation must tell the player something they can act on") and the text pass replace or lead a line that carries no instruction with `directionLine`/`stepLine` (`enforcePlainText` in `templates.ts`, the `text.filler_line` branch), and a suspect's testimony reads as filler to that check (guess for which lines were replaced: the authored text is not stored). And the story_adventure recipe offers `talk`, `deliver`, `reach`, `choice`, `defeat` with one "Choice" shape, nothing for "a statement contradicted by an item"; the authoring schema has no interrogation idiom, so the model builds it as deliver stages and toasts.
- **Why the build did not catch it:** `plainTextIssues` rewards the signposts; `min_npcs 6` counts NPCs, not conversations; `has_objective deliver` passes on one deliver; nothing compares the plan's cast secrets or the items' "Show it to ..." with what the game does.

### hotel-heron-03: Searching the rooms before being asked softlocks the game: the Fake Pearl is handed to Mrs. Hale early and "Find the Fake Pearl" can never complete
- **GitHub:** [#37](https://github.com/tomavia-game/gen_engine/issues/37)
- **Severity / area:** blocker / sim
- **Evidence:** probe from a fresh start: into the Guest Wing, open Lady Vane's Door and Vane's Jewel Box (Fake Pearl at 1.5 s), back to the lobby, talk to Mrs. Hale: "Delivered Fake Pearl." and the quest advances to "Bring the Torn Glove to Lady Vane". Take the glove to Lady Vane: stage 4, "Find the Fake Pearl in Lady Vane's room", begins with an empty inventory, the chest already open, guide `target: null`; two minutes of sim later it has not moved. The same happens when every clue is taken first (the prompt's own order: "search their rooms for clues"). The Torn Glove has the same shape (collect stage 2, deliver stage 3) but stage 2 is skipped by Mrs. Hale's `advance_quest` (hotel-heron-10), so it does not lock.
- **Reproduce:** game `4gixj8nngmt8qhwy`, seed 110167165, from the title: walk north into the Guest Wing, open Lady Vane's Door (interact) and the Jewel Box, walk back, talk to Mrs. Hale, then fetch the Torn Glove from the Linen Closet and give it to Lady Vane.
- **Expected:** the collect stage counts an item already handed over for a later stage of the same quest, or a hand-in waits until the stages before it that collect that item have passed.
- **First guess at the cause:** `tryDeliver` and `deliveryWanted` in `packages/sim/src/logic/quests.ts` take a quest item for any later `deliver` stage ("a player may hand over now what a later stage will ask for"), while `OBJECTIVE_IMPLS.collect` counts only what is held (`inventory` plus `gained`), not `q.got` or `g.d.delivered` (confirmed in code). The doors that should have kept the pearl out of reach until stage 4 are not locked (hotel-heron-06).
- **Why the build did not catch it:** the bot follows the guide, which never sends it to a chest before its stage; no verify check plays quest items out of order or looks for "collect X" before "deliver X" in one quest with X reachable earlier.

### hotel-heron-04: The text pass cut the game's key lines into fragments: goal "Decide what to do.", quest title "... at the Room of Mr.", win "You accused Mr. Mrs. Hale ...", "You named Mr. Case closed."
- **GitHub:** [#65](https://github.com/tomavia-game/gen_engine/issues/65)
- **Severity / area:** major / pipeline
- **Evidence:** `text.goal` "Decide what to do."; `quests[0].title` "Find the Ledger Page at the Room of Mr." (shown in the tracker the whole game); `win.text` "You accused Mr. Mrs. Hale can finally sleep, and the hotel is safe."; rule `finch_caught` win text "You named Mr. Case closed." (the end card text the probe sees); `text.intro[0]` "Recover it before the guests leave." (an "it" with nothing before it); the synopsis is intact. `inspect.md` reports 0 plain-text issues.
- **Reproduce:** `bundle.json` `spec.text`, `spec.win`, `spec.quests[0].title`, `spec.rules[3]`.
- **Expected:** a goal that names the goal ("Find Mrs. Hale's pearls and name the thief in the Dining Room"), a whole title, whole end lines.
- **First guess at the cause:** `refreshText` in `packages/pipeline/src/text/stale.ts`: the Pearl Necklace (nothing gives it, hotel-heron-05) and the Storm Lantern and `light` (lost with the cut) are `unkeptNames`/`lostNames`, so `dropStale` removes every sentence naming them. Its splitter `t.split(/(?<=[.!?])\s+/)` breaks after "Mr." and "Mrs.", so "You accused Mr. | Finch ... pearls ... | Mrs. Hale can finally sleep ..." loses its middle piece (guess for the exact authored text; the shape fits every fragment). Lines emptied this way fall back to templates: the goal to `goalTemplate`, which phrases the main quest's last stage (`choice accused` gives "Decide what to do"), and the title to `questTitleTemplate`, "Find the Ledger Page at the Room of Mr. Finch" (45 characters) clipped by `clip()` to `PLAIN_LIMITS.questTitle` 44 at the last space (confirmed by length). The same splitter is in `text/final.ts`, `templates.ts` (`trimToSentences`, `itemEffect`), `stages/consistency.ts` and `verify/src/text.ts`.
- **Why the build did not catch it:** `plainTextIssues` checks length, filler and verbs, not sentences that end in an honorific, a dangling pronoun or a goal with no object; the comprehension tester saw "Goal shown on the title screen: Decide what to do." and passed it.

### hotel-heron-05: The pearls are never found: the "Frozen Pearls" chest gives nothing, the Pearl Necklace cannot be had, and Mr. Bram says "you have the pearls"
- **GitHub:** [#98](https://github.com/tomavia-game/gen_engine/issues/98)
- **Severity / area:** minor / pipeline
- **Evidence:** object `frozen_pearls` (chest, Ice Room) has `item: ""` and `flag: "pearls_found"`; a chest's `flag` does nothing in the sim (`OBJECT_IMPLS.chest.use` gives `o.item` only), so opening it gives nothing. `pearls_found` is set by stage 7 (reach the Ice Room) instead. Item `pearl_necklace` ("The stolen necklace. Find the real pearls frozen in the Ice Room of the Cold Cellar.") has no source (`item.unobtainable` warning). Mr. Bram: "Chief, you have the pearls. Stand at the Accuse Altar by the Long Table and pick the thief." There is no Accuse Altar.
- **Reproduce:** `states/area-cold_cellar.json`, open the Frozen Pearls chest; then talk to Bram.
- **Expected:** the Ice Room's chest gives the Pearl Necklace, and the stage is "Collect the Pearl Necklace".
- **First guess at the cause:** the model used `flag` on a chest (a field the schema documents for switch, plate and torch); compile neither moves the item into `item` nor warns. The unsourced necklace then poisons the text (hotel-heron-04).
- **Why the build did not catch it:** `item.unobtainable` is a warning; no check says "a chest with a flag and no item".

### hotel-heron-06: "Each caught lie unlocks a new room" is not built: the rooms' doors open with one key press from the first minute, and stand inside the rooms
- **GitHub:** [#66](https://github.com/tomavia-game/gen_engine/issues/66)
- **Severity / area:** major / pipeline (with worldgen)
- **Evidence:** objects `vane_room_door` and `finch_room_door` are doors with no `gate`; rules `vane_lie_broken` and `fake_pearl_proof` `open` them at stages 3 and 5. A gateless door is the player's to open (`OBJECT_IMPLS.door.canUse` in `packages/sim/src/objects/index.ts`), and the game's own hint says so on first approach: "Press {interact} to open Lady Vane's Door." Probe: both doors open, and the Fake Pearl and Ledger Page are taken, 2.7 s into a new game. On the play seed's map the doors stand at their landmark points (59.5, 33.5) and (59.5, 20.5), inside rooms `r3` and `r6`, whose rows y 34 and y 20 are open corridor from wall to wall, so a player can walk past the door to the chest without opening it (to confirm in the real player). The "Cellar Door" (also gateless) stands in the Linen Closet's wall in the Guest Wing and leads nowhere; the Cold Cellar is reached through the Frozen Garden.
- **Reproduce:** seed 110167165, from the title, walk into the Guest Wing and press interact at Lady Vane's Door.
- **Expected:** a door that a rule opens on a story beat is locked until then (gate `flag`), and placed in the room's doorway.
- **First guess at the cause:** compile does not give a gate to a door that a rule or a stage opens (guess); worldgen places an authored object at its `at` landmark point rather than on the room's entrance (guess from the map). The brief's loop line is not a checklist entry, so nothing checks it.
- **Why the build did not catch it:** verify's progression solver sees no gate, so nothing is out of order; the bot follows the guide.

### hotel-heron-07: What the cut left behind: two Cellar Keys that open nothing, "the Cold Cellar needs the Cellar Key", a dark cellar with no lantern, a Wet Ticket for a lie that no longer exists
- **GitHub:** [#49](https://github.com/tomavia-game/gen_engine/issues/49), [#96](https://github.com/tomavia-game/gen_engine/issues/96)
- **Severity / area:** minor / pipeline
- **Evidence:** `cellar_key` is placed twice in the Frozen Garden (a pickup by the frozen fountain and the treasure chest `frozen_garden_chest_o4`) and no gate names it (`item.key_unused`); Mrs. Oduya: "The Cold Cellar needs the Cellar Key, dear."; item text "Opens the door to the Cold Cellar from the Frozen Garden". The way into the cellar is ungated. Region `cold_cellar` has `lighting: dark`, two `teach light` beats and the rule hint "It is dark."; the Storm Lantern has no source (`item.unobtainable`) and the player has no `light` ability (`checklist.fail`, error, still in the shipped spec). Holt: "Show me the Wet Ticket if you think I lied."; the Wet Ticket lies at the boathouse. The Snow Globe text says "Find all 5 Snow Globes for a bonus line at the end"; three are placed and no rule gives a bonus line.
- **Reproduce:** `inspect.md`; play the Frozen Garden and the Cold Cellar.
- **Expected:** when a quest is cut, its clues, keys and lines go with it or are re-pointed; when the light source is cut, the dark lighting and the teach beats go too, or the lantern is placed where the plan put it.
- **First guess at the cause:** the lantern was most likely the reward of "Catch Captain Holt's Lie" (the plan puts the Wet Ticket and the Storm Lantern together in the garden), so cutting the quest cut the light (guess: the authored spec is not stored). The degrade step and `refreshText` remove what names a removed thing, but keys, gates and lighting that only made sense with it stay (`packages/pipeline/src/stages/repair.ts`, `degrade`, and `text/stale.ts`).
- **Why the build did not catch it:** `checklist.fail` never blocks (`blocking()` in `stages/fixes.ts` excludes it by design) and the creator was told one line; `item.key_unused` and `progress.teach_order` are warnings.

### hotel-heron-08: The threats the text names are not there and the ones that are there are not named: no Night Porter, no Steam Valves, no Cellar Mice; spikes and a green-fire skull jet in a hotel cellar
- **GitHub:** [#50](https://github.com/tomavia-game/gen_engine/issues/50)
- **Severity / area:** minor / pipeline (with worldgen)
- **Evidence:** the Guest Wing banner "Search the rooms. The Night Porter patrols the hall.", Lady Vane "Slip past the Night Porter when his back is turned.", Dr. Pell "wait for his lamp to turn"; the Cold Cellar banner "Steam Valves and Cellar Mice guard the Ice Room." The built world (seed 110167165 and seed 2) has no enemy spawn in the Guest Wing or the Cold Cellar: worldgen places enemies at combat beats, and neither region has one (verify's `region.layout_beats` warning). Auto-balance still tuned `night_porter.damage x1.25`. The brief's checklist line "The Night Porter guards hallways you must sneak past" passes because `uses_archetype` counts an enemy listed in a region (`packages/verify/src/checklist.ts`), not one placed. What is there: two Bell Hounds and a Storm Gull in the Frozen Garden, and in the cellar a hazards room of spikes and a flame jet drawn as a skull breathing green fire (`obj_flame_jet_crypt`). With no weapon, these can only be avoided; "no fighting at all" holds for the player but the cellar is a dungeon.
- **Reproduce:** `buildWorld(spec, 110167165)`, `areas.guest_wing.spawns` and `areas.cold_cellar.spawns`.
- **Expected:** a no-fighting mystery has watchful people to slip past (a porter who patrols) rather than spikes; banners name what is there.
- **First guess at the cause:** the story_adventure recipe's "mystery" region is a top_dungeon with combat, treasure and hazard beats, and the model mixed a stealth intent (a patrolling guard) into beats that place no enemies; nothing reconciles named enemies with placed ones.
- **Why the build did not catch it:** the checklist and `plainTextIssues` read the spec, not the built world; the bot took no damage.

### hotel-heron-09: On seed 2 all three bots die five times in the Cold Cellar's spike room and softlock; the build needed three rerolls of the world
- **GitHub:** [#99](https://github.com/tomavia-game/gen_engine/issues/99)
- **Severity / area:** minor / verify (with worldgen)
- **Evidence:** `botplay.md`, seed 2, low, mid and high: softlock at (31.3, 38.3), 5 deaths, 550 damage, "no progress for 90s". The replayed trace (`playtest.ts --seed 2 --trace`) shows the bot moving between (29.8, 39.0) and (32.5, 37.5) every half second, losing 10 hp a step, through the spike cells at x 29 to 32, y 36 to 37, while row 35 and column 33 of the room are free. The job's repair note "Adjusting the game (seed+3)" means the first world and two rerolls failed verification before the shipped seed passed. Players only meet seed 110167165 (the browser rebuilds the world from the spec's seed), where the room is crossed untouched.
- **Reproduce:** `pnpm --filter @gen/verify exec tsx scripts/playtest.ts <bundle.json> --seed 2 --log --balance '{"night_porter.damage":1.25}'`.
- **Expected:** the bot walks round the spikes; a hazard room keeps a clean lane the bot and a person can see.
- **First guess at the cause:** `packages/verify/src/dynamic/nav-top.ts` gives `Tile.Hazard` a path cost of 12, so the route may cross spikes, and the steering cuts the corner into them and is knocked back into the same cells (guess); the top_dungeon hazards beat in `packages/worldgen/src/top/beats.ts` scatters spikes near the exit on some seeds.
- **Why the build did not catch it:** it did, on other seeds, and rerolled; the rerolls hide a bot that cannot cross a passable room. No check reports "bot died repeatedly on a hazard with a free lane".

### hotel-heron-10: Mrs. Hale's first line advances the quest twice: "Find the Torn Glove" never shows, and the tracker asks to bring a glove the player does not have
- **GitHub:** [#35](https://github.com/tomavia-game/gen_engine/issues/35), [#70](https://github.com/tomavia-game/gen_engine/issues/70)
- **Severity / area:** minor / pipeline
- **Evidence:** `mrs_hale_talk` node `first` has `advance_quest find_the_pearls`; stage 1 is `talk mrs_hale`. Bot log at 2.0 s: "advanced: Pick up the Torn Glove in Guest Wing." then "advanced: Bring the Torn Glove to Lady Vane at the Lobby Fireplace" in the same tick. Her line itself repeats its instruction: "Find the Torn Glove at the Linen Closet. Inspector, find the Torn Glove in the Guest Wing. It will help you catch a lie."
- **Reproduce:** seed 110167165, talk to Mrs. Hale.
- **Expected:** one advance per conversation; the collect stage is shown.
- **First guess at the cause:** compile keeps an `advance_quest` in the dialogue of the person a `talk` stage names; the text pass prefixes the step line to a line that already said it (`templates.ts`, "Put an instruction at the front of a line").
- **Why the build did not catch it:** the guide still routes the bot to the glove; no check for "talk stage target's dialogue also advances the same quest".

### hotel-heron-11: The inspector is drawn as a goggled aviator with a wrench (the library's two detectives were in the shortlist), the owner and the actress are a princess and a queen, the birdwatcher a bearded fisherman; the title card copies the goggles and wrench
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#57](https://github.com/tomavia-game/gen_engine/issues/57), [#63](https://github.com/tomavia-game/gen_engine/issues/63)
- **Severity / area:** major / pipeline (asset choice)
- **Evidence:** ![cast](img/hotel-heron-01-cast.webp) `player` (look "slim human inspector, long grey wool coat, red scarf, flat cap, notebook in hand") = `chr_sky_pilot`, an aviator girl with goggles and a wrench, text score 2.2; the slot's alternatives were `chr_m_detective` (trench coat) and `chr_detective` (deerstalker and magnifying glass). Mrs. Hale = `npc_princess` (pink dress, tiara); Lady Vane = `npc_queen` (crown, gown, hue -60): two blonde royals for an anxious hotel owner and an actress. Mrs. Oduya = `npc_fisherman`, a bearded man in a sou'wester. Dr. Pell = `npc_librarian` (`chr_m_doctor` was an alternative). The cast mixes chibi pictures (princess, queen, librarian, fisherman, baker) with adult-proportioned ones (captain, office worker). The title card ([img/hotel-heron-00-titlecard.webp](img/hotel-heron-00-titlecard.webp)) is a fine period hotel parlour with six guests, but its inspector wears flying goggles and holds a wrench beside the notebook: the player's sprite was its reference. The one generated sprite, the Bell Hound, is exactly what its tags say.
- **Reproduce:** `assets.json` slots `player`, `npc:*`; pictures in `library/character/`.
- **Expected:** a detective for the detective (the library has two), an adult woman for each woman, one style for one cast.
- **First guess at the cause:** `rankPool` in `packages/pipeline/src/assets/offline.ts` (role and kind bonuses outweigh look-tag relevance, as in cannery-row-06); the species and sex check in `figure.ts` does not catch "bearded man for Mrs."; the title-card prompt takes the chosen player sprite as its reference, so a wrong player pick spreads to the card (guess).
- **Why the build did not catch it:** the player slot scored 2.2, just over the "poor" line of 2; NPC slots are not flagged; the visual check was skipped.

### hotel-heron-12: The hotel is a medieval castle and a crypt: battlement walls for the front desk, safe and fireplace, cannons and helmets in the lobby, bone chest, bone portal and bone pressure plate in the cellar; the Torn Glove is a pair of claws and the Hot Cocoa a stew
- **GitHub:** [#55](https://github.com/tomavia-game/gen_engine/issues/55), [#58](https://github.com/tomavia-game/gen_engine/issues/58), [#59](https://github.com/tomavia-game/gen_engine/issues/59)
- **Severity / area:** minor / pipeline (asset choice; assets for hotel interiors)
- **Evidence:** ![places](img/hotel-heron-02-places.webp) Regions use biomes `castle` (lobby, dining room), `library` (guest wing), `dungeon` (cellar). `landmark:front_desk`, `landmark:empty_safe`, `landmark:lobby_fireplace` = `prop_castle_battlement_wall` (stone wall with suits of armour); `prop:castle:rock` = Cannon, `prop:castle:small` = Dropped Helmet, `prop:castle:structure` = Castle Gate; `landmark:grandfather_clock` = Wood Checkpoint (a stone shrine); `landmark:ice_room` = Dungeon Crate; `landmark:cake_shelf` = Bone Pressure Plate; `object:frozen_pearls` = Bone Chest (opens full of gold); `object:dining_portal` "warm lit stairway up, red carpet" = Bone Portal (green swirl); `landmark:boathouse` = Watchtower; `item:torn_glove` "torn white satin evening glove" = Climbing Gloves with steel claws; `item:hot_cocoa` = Stew; `item:snow_globe` = Spirit Orb. `landmark:long_table` = Banquet Table fits.
- **Reproduce:** `assets.json`; `library/prop/castle/`, `library/prop/objects/`.
- **Expected:** hotel furniture (a desk, a safe, a fireplace, a clock, stairs) or at least nothing martial or skeletal.
- **First guess at the cause:** the library has no hotel or manor interior set; the model picks the nearest biome (`castle`), and object types draw from the biome's set (`objtype:*:dungeon` is the crypt set). Item ranking matched "glove" and "hot" on single words (same cause as cannery-row-07).
- **Why the build did not catch it:** landmarks and objects are not flagged unless their text score is below 2.

### hotel-heron-13: The sheet never asks about fighting or difficulty for a story adventure, and "no fighting" shipped as standard difficulty
- **GitHub:** [#100](https://github.com/tomavia-game/gen_engine/issues/100)
- **Severity / area:** minor / pipeline (design's question guidance)
- **Evidence:** `state.json` `answersNotOffered`: no question "combat", no question "difficulty". `spec.meta.difficulty: standard`, Cold Cellar difficulty 6, although the combat option "No fighting" implies `difficulty: relaxed` and the story_adventure recipe's difficulty is `relaxed`.
- **Reproduce:** intake of the prompt; `intake.json` questions.
- **Expected:** a creator can choose the difficulty of a story game; a game with no fighting defaults to relaxed.
- **First guess at the cause:** `designSheet` in `packages/design/src/onboarding.ts` takes the first `QUESTION_GUIDANCE` rule that lists the genre; for `story_adventure` that is the "Gentle words" rule (`skip: ["combat", "difficulty"]`), whatever the prompt says. `axesFromChoice` in `packages/pipeline/src/authoring/axes.ts` uses `choice.difficulty`, which always holds the axis fallback `standard`, so `implies.difficulty` from "No fighting" is never read (confirmed in code).
- **Why the build did not catch it:** the sheet's tests check that skipped questions are skipped.

### hotel-heron-14: No notice that this is at the edge of what the engine makes
- **GitHub:** [#101](https://github.com/tomavia-game/gen_engine/issues/101)
- **Severity / area:** minor / pipeline (intake)
- **Evidence:** `Job.notice` absent; the plan review promised "Accuse the wrong guest and the thief walks free" and "Each caught lie unlocks a new room", neither of which the engine builds here.
- **Reproduce:** intake of the prompt.
- **Expected:** a short notice like the tower-defense one: the engine makes this as a story adventure; questioning is talking and choosing, clues are items you hand over, there is no evidence board or deduction, and the ending is a win or a loss.
- **First guess at the cause:** `unsupportedRequest` in `packages/pipeline/src/stages/unsupported.ts` knows eight kinds (tower defense, match-3, cards, rhythm, racing, strategy, fighting, sports); mystery, detective and deduction are not among them, and the mechanism is all-or-nothing (it moves the genre), with no "partly supported" notice.
- **Why the build did not catch it:** nothing compares the prompt's verbs ("question", "catch in lies", "accuse") with what the brief could build.

### hotel-heron-15: The game is a minute and a half long; the sheet promised ten to fifteen
- **GitHub:** [#94](https://github.com/tomavia-game/gen_engine/issues/94)
- **Severity / area:** minor / pipeline
- **Evidence:** `meta.minutes: 14`, sheet "About ten to fifteen minutes"; all bots finish in 1:22 on the play seed, of which 0.9 s in the Dining Room. A person reading every line and walking without the guide's shortcuts will take longer, to be measured in the real player.
- **Reproduce:** `botplay.md`.
- **Expected:** the quest chain holds enough for the length asked (six guests questioned, a clue each).
- **First guess at the cause:** the main quest is eight stages with two cut (Holt's quest) and no side quests although `narrative: rich` promises them; compile does not compare the chain's expected length with `meta.minutes` (guess).
- **Why the build did not catch it:** `playtest.region_trivial` is an info note; no check compares the bot's time with the length asked.

### hotel-heron-16: Small text faults: two toasts for one lie, an Accuse Altar that does not exist, "Gather all six guests" with one guest in the room, Mrs. Hale "at the Front Desk" standing elsewhere, Mr. Bram hosting his own accusation
- **GitHub:** [#120](https://github.com/tomavia-game/gen_engine/issues/120)
- **Severity / area:** polish / pipeline
- **Evidence:** "Lady Vane lied. Her door is open." (stage `then`) and "Lady Vane's lie is broken. Her room is open." (rule) in the same tick; Bram "Stand at the Accuse Altar by the Long Table" (the conversation happens wherever Bram stands; no altar object); Dining Room banner "Gather all six guests, then accuse the thief." (only Bram is in the room); intro "Talk to Mrs. Hale at the Front Desk." (Hale at 28.5, 34.5, the Front Desk at 12.5, 21.5); "Accuse Mr. Bram" is said to Mr. Bram.
- **Reproduce:** `inspect.md`; `buildWorld` anchors for `grand_lobby`.
- **Expected:** one toast; lines that match the room.
- **First guess at the cause:** model text; the text pass checks names, not places.
- **Why the build did not catch it:** no check matches "at the X" in a line against where the person stands.

### hotel-heron-17: An 18+ theme ("police") was found in a cosy detective story
- **GitHub:** [#121](https://github.com/tomavia-game/gen_engine/issues/121)
- **Severity / area:** polish / pipeline (intake)
- **Evidence:** `job.mature: { themes: ["police"], confirmed: false }` for a prompt with no police, only "an inspector"; the sheet will have asked the creator to confirm their age for it.
- **Reproduce:** intake of the prompt.
- **Expected:** no mature theme for a detective with no violence.
- **First guess at the cause:** `detectThemes` keyword backup or the intake model reading "inspector" as police (guess).
- **Why the build did not catch it:** nothing; it toned down nothing that was there.

## What worked well

- The plan review read the prompt well: six guests with a secret each, a culprit with a motive and a method, clues that point at people, and a culprit's room unlocked by proof. Had the game kept the plan, it would be close to what was asked.
- "No fighting" reached the player: no weapon, nothing to attack, no kills in any run.
- Six guests with names and voices ("darling inspector", "Grunt.", "dear Inspector"), and the right person is the jeweller with glass beads in his case.
- The title card: a warm, period hotel parlour in the snow with six guests round a tea table and a fire. Only the inspector's goggles and wrench are wrong.
- The generated Bell Hound sprite is exactly the shaggy white hound with a brass bell its tags describe.
- The engine's own guide line for each stage is clear and names the place ("Open Vane's Jewel Box in Guest Wing to get the Fake Pearl. Take the north exit from the Grand Lobby."), even where the model's stage line is vague.
- On the play seed the game cannot be lost by a bot: no deaths, no damage, every area crossed cleanly.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | 3 of 3 on the play seed; 6 of 9 over seeds 110167165, 1, 2 (seed 2: all three softlock) |
| Bot: simulated minutes to finish (mid) | 1.4 (1:22) |
| Bot: falls (low / mid / high) | 0 / 0 / 0 on the play seed; 5 / 5 / 5 on seed 2 |
| Real player: sim minutes played, share reached without an injected jump | TODO (part 2) |
| Console errors / failed requests / HUD findings | TODO (part 2) |
| Issues: blocker / major / minor / polish | 2 / 4 / 9 / 2 |
