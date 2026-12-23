# The Lantern Girl (`museum-night`, round F)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/g27hhkah6dq2dmqn` (published) |
| Bundle | `https://d1zhf2wxpvvme5.cloudfront.net/games/g27hhkah6dq2dmqn/v1/bundle.json` |
| Job / game / seed | `99drg7h9wcthrfcw` / `g27hhkah6dq2dmqn` / `1025527966` |
| Kind | top view, 2D, `stealth_puzzle`, regional (four regions), game default camera |
| Made | 2026-12-23, 18:48 UTC, 135 s from start to done, $1.22 (298,807 tokens in, 22,496 out, 7 images) |
| Models | default |

## The request

**Prompt.** A stealth heist at night in a grand museum. I am a retired thief stealing back a painting that was taken from my family. Sneak past guards with torches, cameras and laser beams, find key cards, open the vault, and get out through the roof. I never fight anyone. At the end I choose to keep the painting or give it to the public.

**Sheet.** Sent: progression story, length standard, difficulty standard (preselected: relaxed), narrative rich, tone mysterious, controls "usual". Not offered: view, structure, combat. 18+: themes crime and police found, not confirmed. Notes: none.

**Plan review.** Approved unchanged. It promised guards with torches, "Security Cameras sweep beams on a rhythm you must time", a Vault Lantern for the dark vault, four regions and the keep-or-give choice.

## How generation went

| Stage | Seconds |
|---|---|
| intake / brief | 3.9 / 35 |
| skeleton / fill / assets | 18 / 15 / 39 |
| verify / repair / publish | 22 / 21 / 37 |

Repair showed "Fixing 3 problems (round 1)", then new seeds and simplifications. `Job.changes`, verbatim:

1. You asked for "Security Cameras sweep beams on a rhythm you must time"; the game has no enemy of that kind.
2. The way to "Glass Roof" no longer needs the The Lantern Girl: it was opened to make the game playable.
3. "Grand Galleries" was made simpler to make the game playable: it lost its maze.
4. "Lower Vault" was made simpler to make the game playable: it lost its maze.
5. "Steal back The Lantern Girl" lost a step to make the game playable: "Choose the fate of The Lantern Girl".
6. You asked for no fighting: the Floor Polisher and three other creatures that could hurt you were taken out.
7. Guards can still hurt you if they catch you: sneaking past them is the game.
8. "Night Guard" hits softer than written (much less damage each hit): the playtest found it too hard for the difficulty you chose.

Verify run again on the published bundle is not ok: 2 errors (`checklist.fail` for the cameras, `inject.quest_stage` timeout on the Red Key step) and 14 warnings. Its 3 playtests all won.

## What was asked against what was made

| Asked | Made |
|---|---|
| A grand museum at night | Weaker. The galleries read as an old library or hotel; the first area is a green flower garden with windmills and a thatched cottage; the vault is a dungeon with prison beds |
| Retired thief, family painting | Yes. Margo, the grandmother's portrait and Pip on the radio are clear and coherent |
| Guards with torches | Weaker. Guards stand still, show no light and notice you from behind |
| Cameras | No. Cut by the no-fighting rule; the text still names them |
| Laser beams | Weaker. One beam in a dead end beside the corridor; nothing on the way crosses a laser |
| Key cards | Yes, but each lies in two places |
| Open the vault | Weaker. The painting also lies in a plain chest outside the vault |
| Out through the roof | Yes |
| No fighting | Yes |
| Keep the painting or give it away | **No.** "Keep" does not end the game; only "Give" does |
| 10 to 15 minutes | No. The bots need 3 min, the build's test player 5 (#94) |

## Playthrough

### In Node with the bots
Play seed: won at low / mid / high in 2:59 / 3:19 / 3:20 with 4 / 5 / 5 falls, every fall on spikes; the side quest was never done. Seeds 1 and 2 (other worlds of this spec, not the published one) stop in the Grand Galleries block puzzle. Without the shipped balance: 3 / 7 / 7 falls, 15 of 17 on spikes and 2 by a guard. Source: `data/museum-night/botplay.md`.

### In the real player
**One run following the guide, 25 min wall, 1297 sim s: the ending was not reached.** The title card is excellent. The [first frame](img/museum-night-01-first-frame.webp) shows Margo clearly on a lawn among roses; the big card is the side quest, not the heist, and the "in the gallery" banner lies over the tracker.

- 0 to 47 s: Swan Chest, then Pip. The fountain is a [gazebo beside a row of windmills](img/museum-night-04-swan-fountain-windmills.webp); the guard beside the chest is a knight in armour.
- 77 s: Grand Galleries. The guide swaps between "Push the block onto the Statue Plate" and "Use the switch" while walking, because there are two Red Key Cards.
- To about 500 s: 12 falls, all on spikes. This is the scripted player being clumsy: a clear lane two tiles wide runs through the room (#99).
- 510 to 1297 s: Lower Vault. The marker is on the plate; standing there turns the step to "Reach the Vault Door", stepping off turns it back ([frame](img/museum-night-07-plate-loop.webp)). A person who reads the line would push the block (#181).

**Saved states, 11 min wall, 609 sim s.** Loaded, not reached by play: beside Curator Ines on the last stage, picked "Keep": [she says "Take it home"](img/museum-night-02-keep-chosen.webp) and [the game goes on asking for the other answer](img/museum-night-03-keep-game-goes-on.webp) for the rest of the state (about 130 sim s). Loaded at the roof entrance (a state made by the bot): walked to the Rope Line in 13 sim s, picked "Keep", same result. The two Lower Vault states ended in the plate loop.

The "Give" ending, the vault room and the Lantern Case were seen in Node only.

## Issues

### museum-night-01: choosing to keep the painting does not end the game
- **Severity / area:** major / verify
- **Evidence:** the final stage is `choice chose_give_painting`; "Keep" sets `chose_keep_painting` and `painting_choice_made`. `repro/choice.ts`: four "Keep" answers leave `mode: playing`, stage 7 of `main_heist` active; one "Give" wins. Same in the real player, images 02 and 03.
- **Reproduce:** load `repro/keep-choice.json`, talk to Curator Ines, pick "Keep The Lantern Girl for my family".
- **Expected:** both answers end the game, each with its own closing line.
- **Cause:** confirmed: with the stage on `painting_choice_made`, `checkChoices` (`packages/verify/src/choices.ts`) raises the error `choice.decides_nothing` and its hint says to let "only the right option" finish the stage (`repro/check.ts`). It treats every final choice as an accusation. That the repair model followed this hint is inferred from change line 5; the repair log was not read.
- **Why the build did not catch it:** the changed spec has no choice issue, and the bots always pick the option that sets the flag.

### museum-night-02: every key card and the painting lie in two places; the painting is in a chest outside the vault
- **Severity / area:** major / worldgen (#261, open)
- **Evidence:** `repro/painting.ts` lists the spawns. Painting: easel behind the Vault Door (30.5,5.5) and chest `lower_vault_chest_o15` (44.5,20.5) in an open room outside it. Opening that chest at stage 4 gives the painting and the banner "You have The Lantern Girl. Climb to the Glass Roof." while the tracker still says "Reach the Vault Door". Red Key: chest o8 (26.5,34.5) and the Lantern Case (42.5,20.5). Blue: 19.5,29.5 and 55.5,41.5. Gold: 9.5,20.5 and 20.5,8.5; the second lies behind the door that needs it.
- **Reproduce:** `node_modules/.bin/tsx study-runs/f/museum-night/repro/painting.ts`.
- **Expected:** one of each, in the place the story names, reachable before its door.
- **Cause:** confirmed: each region has a `treasure` beat with `ref: <item>` as well as a written object with the same item. `roomBeat` (`packages/worldgen/src/top/beats.ts`) always builds the beat's chest; the item supply in `packages/pipeline/src/compile/compile.ts` adds missing copies and never removes a surplus.
- **Why the build did not catch it:** nothing counts copies of a key item; a second copy only makes the solver's work easier.

### museum-night-03: a stealth game with nothing to sneak past
- **Severity / area:** major / sim
- **Evidence:** `repro/laser.ts`. A guard at its post does not turn once in 30 s. It comes for you when you stand 4 tiles behind its back (after 3 ticks) as it does from the front (34 ticks). Guards have `light: 0`. A guard's hit takes about 2 of 80 health; no alarm, no being sent back. No guard at all in the Lower Vault, one in the galleries. The one laser (39.5,49.5) is in a nook under the corridor: walking past takes no damage ([image](img/museum-night-06-gallery-dead-end-laser.webp), left edge). Yet Pip says "Watch each Night Guard's torch. Sprint past when the light turns away", and the synopsis and lose text name cameras and a red beam.
- **Reproduce:** `node_modules/.bin/tsx study-runs/f/museum-night/repro/laser.ts`.
- **Expected:** guards that look somewhere and can be passed behind their backs, or text that does not promise it.
- **Cause:** confirmed: `guard` (`packages/sim/src/ai/archetypes/guard.ts`) engages on a circle round its post plus a clear line, with no facing; nothing turns it. `calmPeace` (`packages/pipeline/src/stages/calm.ts`) removes the camera (`turret`) although the brief's own checklist asks for it and the genre recipe suggests it.
- **Why the build did not catch it:** `uses_archetype guard` is met by a guard standing somewhere; the missing camera is an error (`checklist.fail`) that ships, and `text.promise_unkept` is a warning.

### museum-night-04: the balance blames the guards for spike falls
- **Severity / area:** minor / verify
- **Evidence:** bots without balance: 15 of 17 falls on spikes, 2 by a guard. Shipped: `night_guard.damage` x0.35 and change line 8. The spikes are unchanged and the bots still fall 4 to 5 times.
- **Reproduce:** `botplay.md`, the runs without balance.
- **Expected:** only damage by enemies eases enemies; hazard falls ease the hazards.
- **Cause:** confirmed: `balanceRegions` (`packages/verify/src/dynamic/balance.ts`) uses `r.deaths` and `r.damage` of any source and lowers every enemy of the region.
- **Why the build did not catch it:** the balance is the check.

### museum-night-05: the plate step loops
- **Severity / area:** minor / sim (#181, open). About 780 sim s in the first run and both Lower Vault states. Image 07. Cause as in #181.

### museum-night-06: places are drawn as other things
- **Severity / area:** minor / pipeline (#59, closed: its fix does not reach these)
- **Evidence:** `assets.json`: `landmark:fountain_of_swans` = Gazebo, `rope_line` = Nightclub, `skylight_hatch` = Hospital Wing, `vault_door` = Cell Bars, `lantern_case` = Guest Room Door, `portrait_hall` = Reception Desk, `easel_room` = Guard Post. The [Service Door cottage](img/museum-night-05-service-door-cottage.webp) is drawn over the player.
- **Reproduce:** the play page, first two minutes.
- **Expected:** the fountain is a fountain (the library has five); a landmark with no matching picture is a plain sign or a made picture.
- **Cause:** confirmed for the fountain: `rank` (`packages/pipeline/src/assets/offline.ts`) looks for the named thing only in the region's own biome (meadow has none), then takes any building of the biome. `unnamedSight` knows the pick is wrong and only reorders.
- **Why the build did not catch it:** the art plan counts "poor" art for characters, enemies and items only.

### museum-night-07: the gallery banner covers the tracker until it is closed
- **Severity / area:** minor / web
- **Evidence:** every frame of both runs; it hides the left edge of the quest tracker and the top of notices (images 01, 03, 06).
- **Reproduce:** the creator's first visit; start without closing the banner.
- **Expected:** it goes when play starts, or sits clear of the HUD.
- **Cause:** confirmed: `PlayClient.tsx` closes `noteOpen` only on the button.
- **Why the build did not catch it:** the flows do not check the player's HUD against the page's banner. (Guess.)

### Noticed, not filed
- The "alarm" (Blue Key) sets the lighting to `dusk`, brighter than `night`, and the next area resets it.
- Change line 2: "needs the The Lantern Girl" (`needs` in `changes-lost.ts` puts "the" before a name that has one).
- "Find all 5 pages": two Sketch Pages are placed and nothing reads them (#50). The Vault Lantern is never needed.
- "The way on answers to something in this room." on five signs, two of them outdoors (#262).
- Hollis, a night watchman, is a police inspector; Curator Ines (black bob, plum coat) a braided village woman (#57).
- The first big card is the side quest.
- 13 requests answered 403 during the runs (`/api/telemetry` and page prefetches): the site's browser check against this machine, not the game.

## What worked well

The title card, Margo's own sprite, a story whose people and places agree, tracker lines that name the thing and the place, the look of the galleries, 135 s to build, and a change list that owns up to the missing cameras.

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | yes / yes / yes |
| Bot: simulated minutes to finish (mid) | 3:19 |
| Bot: falls (low / mid / high) | 4 / 5 / 5 |
| Real player: sim minutes played, share reached without an injected jump | 21.6, 4 of 8 stages; plus 10.2 from saved states |
| Console errors / failed requests / HUD findings | 13 / 13 / 0 |
| Issues: blocker / major / minor / polish | 0 / 3 / 4 / 0 |
