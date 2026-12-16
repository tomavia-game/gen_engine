# Stream C, wave 4 (16 Dec 2026)

## 1. Rules behind simulation version 3

Each rule is read from the game (`(spec.meta.sim ?? 1) >= <constant>`, the constants beside `SIM_BOSS_BODY` in `packages/spec/src/spec.ts`), never from a global switch. `SIM_VERSION` is not changed here. A game without the field, or at 1 or 2, plays as it was verified: the recorded state hashes of both reference open worlds are unchanged.

| Rule | Constant (= 3) | Where it is read | Test |
|---|---|---|---|
| A land vehicle the player drives tops out at least 1.5 times the sprint speed (#131) | `SIM_DRIVE_FLOOR` | `sim open/vehicles/top.ts` `driveFloor` | `open/vehicles/floor.test.ts` (and: no floor below version 3) |
| A given vehicle parks 2 tiles clear of doorways | `SIM_DOOR_CLEAR` | `sim open/vehicles/api.ts` `kerbSpot` | `open/vehicles/doorpark.test.ts` (and: the old spots below version 3) |
| A boss's body is harmless during a phase change | `SIM_BOSS_CALM` | `sim boss/machine.ts` | `parity/boss.test.ts` (its fights are version 3 games) |
| The vehicle the guide's step points at takes the Interact press over a person standing nearer (#162) | `SIM_STEP_VEHICLE` | `sim open/vehicles/player.ts` `otherInteractCloser` | `open/vehicles/enter.test.ts` |

`FEEL.bossCalm` is gone and `VEHICLE.minOverSprint` and `VEHICLE.doorClear` hold their built values (1.5 and 2) again; the version decides whether they apply. Under version 2 the body rule already makes a phase change harmless, so `SIM_BOSS_CALM` changes nothing a version 2 game does not have; it keeps the rule its own name.

### The bar: every stored study bundle at version 2 and at version 3

`pnpm --filter @gen/pipeline exec tsx scripts/replay.ts docs/study/*/bundles --sim N` (the new `--sim N` option sets `spec.meta.sim` on each stored game before it is verified). Twenty bundles.

| | Pass | Fail |
|---|---|---|
| Version 2 | 11 | 9 |
| Version 3 (the four rules above) | 11 | 9 |

No game that passes at 2 fails at 3: 19 of 20 verdict lines are identical. The one line that changes is a game that fails at both: `2026-12-14/bundles/ringside-couriers.json` (seed 1321390350, failing on four static codes) also loses its stealth escort "Nell's Way Out" at version 3 (`playtest.open_mission_failed`: seen by security after a retry). That is the doorway parking rule, as on 14 Dec (the given vehicle stands two tiles further from the door). It meets the bar as set, and I name it because it is a story mission a bot won at 2: if the bar is to be "no mission lost", `SIM_DOOR_CLEAR` is the rule to hold back.

**One rule failed the bar and stays off:** the regional talk spacing (#139 for regional games: the top-view player steps back from the person they talk to, as open worlds already do). With it as a fifth version 3 rule, `2026-12-16/bundles/paper-fox.json` (seed 1392889390) goes from PASS at 2 to FAIL at 3 (`inject.quest_stage`, `human.run_lost`: the step back shifts where the bot stands after each talk and its one-life run is lost); without it the same game passes at 3. It is taken out again: regional games keep `TOP.npcSpace` 0 at every version.

## 2. The eleven open issues

| Issue | State | Commit, test or reason |
|---|---|---|
| #131 The Beer Truck is no faster than running | fixed now, for games of version 3 | this commit: the floor of 1.5 times the sprint speed is a version 3 rule; `open/vehicles/floor.test.ts`. Stored games keep the speeds they were verified with. |
| #162 A person standing by the mount takes E | fixed now, for games of version 3 | this commit: the vehicle the step points at takes the press when in reach; `open/vehicles/enter.test.ts` ("#162, simulation version 3"). |
| #139 The player walks into the person they talk to | fixed before for open worlds (`7412e3da`, `dc266679`); not fixed for regional games | `player/space.test.ts`. As a version 3 rule for regional games it failed the bar (paper-fox passes at 2 and fails at 3 with it), so it stays off there. |
| #90 "Drive to" for a goat you ride | fixed before (`4cbfe7e9`); the part still owed fixed now | this commit: a drive stage the model left without a line takes the game's own verb (`rideWords` in `pipeline compile/compile.ts`; `compile/ride-words.test.ts`). Not fixed: model-written dialogue is not checked for the verb; round C's finding on the same issue (a horse's card shows km/h and a Condition bar, first person holds a steering wheel) is the HUD's and the renderer's. |
| #130 The Revolver has no rounds | fixed before | `0c1a2633` (a gun arrives loaded, a new gun replaces a dry one in hand); `open/crime/arsenal.test.ts`. |
| #134 The knockout card does not fit what happened | fixed before | `19f4e48f` (the card fits the cause; an arrest is reported once with what it cost); `guide/death.test.ts`. |
| #153 A companion's orders take the action keys | fixed before | `7f7b4867` (the city's offers keep T and U), `2653037b` (the companion's to-do line names the choice, not a key); `runtime input/prompts.test.ts`, `open/tutorial/glue.test.ts`. |
| #154 A key press restarted the game from the end card | fixed before | `3595c328` (the end card takes only a fresh press made after it was seen); `runtime ui/screens/endGate.test.ts`. |
| #157 "No ammo needed" for a counted throwable | fixed before | `aec19352`, `2653037b` (one list of thrown kinds for the sim and the HUD); `runtime ui/open/ammo.test.ts`. |
| #158 The rider is not drawn on a mount with library art | not fixed | It is drawing work: the 3D renderer hides the player's figure while riding and draws the mount's art without one. Showing the figure on the mount needs to be looked at in a browser in all three cameras, which was not run in this wave; no change is better than one nobody saw. |
| #208 A boss's phase-1 bark is never shown | fixed now | the HUD shows the first phase's line as the boss's first line when the fight opens, unless it repeats the intro (`runtime ui/notices.ts`; `ui/notices.test.ts` "#208"). HUD only: the simulation sends the same events, so no stored game plays differently and no version is needed. |

## 3. Why "Nell's Way Out" is lost with doorway parking (round A courier city, seed 1321390350)

Measured by playing the story chain with the bot at version 3 and with doorway parking on (version 4), same seed.

- **It is not the parking spot and not a longer walk.** The mission gives no vehicle and the bot boards none in it (0 s driven at both versions). Its on-foot steps are the same to the tenth of a second at both versions: 14.1 s from the street to Brakka, 9.4 s from the hangout's door to Glass Plaza.
- **What differs is when the escort starts.** With the parking rule the vehicles of the earlier missions stand elsewhere, and the chain reaches this mission 22.9 s earlier on the world's clock ("Catch the Hauler" takes 87.7 s instead of 110.8 s, "Borrowed Wheels" 32.9 s instead of 31.1 s). The escort stage begins at 310.4 s instead of 333.3 s. At that moment a Spire Security patrol is on the bot's line: it is seen 9.3 s into the stage, and again 7.1 s after the retry puts it back at the stage's start with the patrol still there. At version 3 the same walk at the later time meets nobody and takes 28.7 s.
- **So it is the bot.** On an escort that fails when seen, the bot walks the straight line whatever a patrol is doing; it does not wait for one to pass or go round its sight. A person reads the patrol and waits. The six-seed run of 14 Dec says the same from the other side: with the rule on, five seeds of six win this mission.
- **Nothing in `kerbSpot` to change.** No spot is in a guard's view here, so the preference the lead offered (clear of doorways and not nearer a hostile's sight) would not have moved this result. The rule is left as it is, held at `SIM_DOOR_CLEAR`; the fix that would let it go on is the stealth escort skill's margin (wait out a patrol on the route before stepping into its sight), which is the open-world bot's.
