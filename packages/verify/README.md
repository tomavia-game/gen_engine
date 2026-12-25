# @gen/verify

<!-- paths: packages/verify/src -->

Proves a game spec sound before it ships. `verify(spec, options)` runs named stages in order and returns a possibly fixed spec and a `VerifyReport`: issues with stable codes, playtest results, balance multipliers, checklist results.

## Stages

| Stage | Does |
|---|---|
| `static` | Fixes in code first, then checks of references, structure, dialogue, fairness, quests, rules, text, win and lose, and a progression solver that proves the win is reachable without dead ends |
| `checklist` | The design brief's requirement checklist. "No fighting" passes only when nothing in the game is a fight (`peace.ts`) |
| `world` | Builds the world per seed and counts the real copies of every item against gates, stages and prices (`dynamic/count.ts`) |
| `playtest` | A goal-directed bot plays the whole game with the real sim on a freshly built world |
| `signature` | For a game with a signature power: the places passed with it, its finale, and that each of those places is shut without it |
| `inject` | Boss phases, gates and quest stages checked from injected situations, on a time budget. What the budget leaves unrun is reported, never a verdict |
| `choices` | Plays every option of a deciding choice and requires at least two distinct outcomes |
| `balance` | Measures damage with the mid-skill bot, derives the balance multipliers and confirms them with a replay |
| `human` | Fights each boss and plays the whole game as the chosen difficulty's test player |
| `runs` | For a run-based game, plays each other run's world whole |

The dynamic stages are skipped with `staticOnly`. A stage that throws becomes a `verify.stage_failed` issue and never aborts verification.

## Layout

| Folder or file | Holds |
|---|---|
| `static.ts` and the modules beside it | Fix and check passes. `codes.ts` lists every issue code with its severity |
| `text.ts`, `text-style.ts`, `signs.ts`, `habits.ts`, `foes.ts` | Plain-text checks (`plainTextIssues`). For a game with a text style also its limits, the signs of machine writing (`signs.ts`, the only list of them), habits counted over the whole game, and goals that defeat somebody harmless ([docs/PIPELINE.md](../../docs/PIPELINE.md#game-text)) |
| `promises.ts`, `mechanics.ts` | Promises the text makes that the game does not keep; stale names |
| `solver/` | The abstract progression model and search |
| `dynamic/` | The bot (`bot.ts`, `brain.ts`, `combat.ts`, `nav-side.ts`, `nav-top.ts`) and the dynamic stages |
| `dynamic/human/` | The test player: a layer on the bots, not a new bot |
| `open/` | Open-world static checks and the solver's open part |
| `dynamic/open/` | Open-world bot skills and per-mission playtests |
| `elements/` | The sim proof of a gameplay element |
| `outrank.ts` | When every whole playthrough won, turns the solver's disagreement into a warning |

## Invariants

- **Only the dynamic stages import the sim and the generator.** The static layer stays usable without them.
- **Issue messages are written for a repair model.** They name the place, the objective and the reason, and cite spec paths the pipeline's repair uses to choose what to rewrite. A code is stable: stored reports hold it.
- **Balance never fails a game the main run won as played.** When the confirming run is lost, raised keys step back to the main run's numbers.
- **The guide is trusted and tested.** A bot that only follows the guide's target must win (`dynamic/guide.test.ts`), so guide text that points nowhere is caught. The bots also act on the words of the guide's `instruction`, so that sentence is not reworded for the screen: the short line is `brief`. The test player stops to read `reason`, the how-lines, mission offers and failure text for a time set by their word count: reword one with the same number of words, or run the replay gate. `guide-targets.test.ts` holds the reference games' targets.
- **Strings fixed in code pass the checker too.** `fixed-text.test.ts` reads them out of the source of the simulation, the design sheet, the player and the site, and fails on a sign from `signs.ts`.
- **No playtests is never a pass.**
- **A crash is not a verdict.** `playtest.bot_error`, `playtest.open_bot_error` and `verify.stage_failed` say our code threw; the pipeline tries another world and then stops as a fault of ours.
- **A check that says "impossible" about a game the bot finished is wrong** until proven otherwise. The item count (`dynamic/count.ts`) runs on regional games and on open worlds, where it accepts missions.
- **Seeded, no clock.** The same game and seed give the same verdict. Budgets are the only wall-clock reads, and the report says what a budget left unrun.
- Vitest's module transform slows the bots several fold, so the acceptance tests run their script in a child process.

## The signature power

- `src/signature.ts` repairs a signature whose use, limit, price, twist or second power does not fit (`signature.misfit`, `signature.region`).
- `dynamic/sites/run.ts` (`SiteRunner`) plays a site's `plan` when the bot walks into one and gives the route back afterwards. `registerSitePlayer(power, play)` lets a power play its own sites instead. It keeps count of tries, and the test player plays the same plan at its own reaction speed.
- `dynamic/sites/pour.ts` plays the plans of pour sites with the bot's own navigation. Both navigations wait for a burning or charged cell and walk round it (`dynamic/stuff.ts`), and the bot steps out of one that starts to smoulder under it.
- `dynamic/sites/without.ts` plays every required site with the power switched off and every ability the game can give: once by the plan and once by running, jumping and dashing at the goal. A power that works by landing or on a beat is switched to a button first (`unpowered`), so it cannot go off by itself. A site that opens is `signature.bypass`.
- The `signature` stage fills `VerifyReport.signature` and fails a won game below `SIGNATURE_FLOOR` (`signature.floor`) or without its finale (`signature.finale`). A site the player met from behind opens by itself and is not counted. `signature.hard` is a warning: the test player needed many tries.
- `src/dynamic/fixtures/powers/` holds three small games written for this. `sites.test.ts` wins each one and shows that it cannot be won with the power off. `together.test.ts` does the same for a heist with a power and a lasting change in every region, by every way in.

## Open worlds

- **Static** (`open/`): districts and seals, missions (givers, requirement loops, one finale, stage refs, timers, fails), the recipe graph and tool ladder, supply (`supplyEstimate`), the economy, ammo, the content limits (`contentLimitHits`, for every game), and text that promises what the missions lack (`open/consistency.ts`).
- **The paced search** follows the mission chain one mission at a time, as a player takes them, and gives the mission plan (`open/plan.ts`): for each mission on the winning path, the state at its start as a ready `Injection`.
- **Playtests** (`dynamic/open/playtest.ts`): each story mission and the finale is played from its planned start; a survival game also runs its tool ladder from a fresh start. A stage the bot never saw active is reported as unplayed.
- **Bot skills** (`dynamic/open/`): roads and driving, escaping pursuit, gathering, crafting, building, stealth, tails, nights, exploration, animals, side jobs, and the retry drill.
- **Handling** ([docs/FEEL.md](../../docs/FEEL.md)): with `spec.feel` the bot aims down sights after a shot and uses a few safer habits on routes and tails, and in side view and top view it allows for the model's slide, time in the air and dash. It never hops, slides or climbs over on purpose. Without the field it decides exactly as before (`dynamic/open/feel.identity.test.ts`, `dynamic/feel2d.identity.test.ts`).
- **Bosses** are balanced inside the playtest stage from their per-mission runs (`dynamic/open/balance.ts`).

Every path is behind `spec.open`: a game without it gets exactly the issues it got before.

## The test player

The bots decide what to do; `dynamic/human/` changes how well and how fast it gets done, so "the bot finished it" becomes "the player this game was made for can finish it". `relaxed` is proved with a newcomer, `standard` with an average player, `tough` with a practised one (`PROFILE_FOR`; numbers in `HUMAN`, `HUMAN_PASS`, `HUMAN_OPEN`).

- **Hands and head** (`human/human.ts`): late starts, a person's press rate, mistimed and wrong presses, lapses, pauses to read; familiarity with each kind of warning, learned across attempts.
- **Per boss** (`human/fight.ts`, `human/judge.ts`): a chain of attempts by one person from the situation the main run met the boss in. It passes inside the difficulty's window of tries and seconds; outside it, health and damage are steered and the best measurement kept.
- **Adds** (`human/adds.ts`): when a boss's summons and the arena's enemies deal most of the damage, a cut goes to them first.
- **Bosses the main run never met** are fought from an injected situation (`human/unmet.ts`).
- **The whole game** is then played once as that profile. A game with one life is judged on the whole run: a fall anywhere ends it, so the place is eased and the run played once more, and a run the test player still cannot finish does not ship (`human.run_lost`).
- **Numbers found too hard never ship**, and a boss nobody measured ships no harder than written.
- The creator reads one line, `Job.playtest.line`, built from `TEST_PLAYER` words. It says what was run and never that a person can beat the game.

**Calibration from real play** (`human/calibrate.ts`): the pipeline passes the play-data calibration from its host as `options.human.calibration`. Verify reads no files. Each rule is monotonic (people slower or worse than the profile make it slower or worse), needs a minimum of samples and is clamped (`HUMAN_CALIBRATION`). With no data the profile is unchanged.

## Commands

```bash
pnpm --filter @gen/verify typecheck
pnpm vitest run packages/verify
pnpm --filter @gen/verify playtest side_emberwake --seed 1 --log        # one playthrough with the bot's decision log
pnpm --filter @gen/verify playtest path/to/spec.json --verify            # the whole verify() on a spec file
pnpm --filter @gen/verify exec tsx scripts/acceptance.ts side_emberwake 1,2,3
pnpm --filter @gen/verify exec tsx scripts/text-measure.ts side_emberwake --density full,lean,bare --human --seconds 300 --out DIR   # words read, messages a minute, text on screen at once
GEN_OPEN_ACCEPTANCE=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts
GEN_OPEN_ACCEPTANCE=1 GEN_ACCEPT_FEEL=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/open.acceptance.test.ts   # also every handling model
```
