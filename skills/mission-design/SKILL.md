---
name: mission-design
description: Use when writing the missions of an open-world game: each mission's title, description, giver, reward, stages, objective types, timers, fail conditions and begin actions. One verb per stage, two to four stages, plain text that says what, where and what you get.
---

# Mission design

## Principle

A mission is a short job with a clear shape: someone asks, the player does two to four things in named places, and something changes. The engine writes the live instruction and the waypoint for every stage from its objective, and the mission's own text must agree with it. A player who reads the offer card knows what they will do, where, and what they get, before they accept.

## What it decides

- Title, description, kind (`story`, `side`, `activity`, `finale`), giver (an npc) or place (a landmark), requirements, money reward tier, reputation changes, whether it repeats.
- Two to four stages, each one objective: `steal`, `escape`, `chase`, `race`, `escort`, `destroy`, `drive`, `gather`, `craft`, `build`, `deliver`, `collect`, `reach`, `talk`, `defeat`.
- Each stage's timer tier, fail condition and begin action.

## Hard rules

1. **One verb per stage.** "Steal the Bread Van at Pier Nine" is one stage; "drive it to Tilly's Garage" is the same `steal` stage (its `to`). "Lose the Dock Patrol" is the next stage (`escape`). Never pack two actions into one line.
2. **Two to four stages.** A finale may have two (reach, then defeat). More than four stages is two missions.
3. **Choose the objective by the fantasy.**
   - Take a vehicle: `steal` (ref the vehicle, to the landmark it goes to), with a begin action `spawn_vehicle` at the landmark where it waits.
   - Get away from the law: `escape` (n 1 means cleared), after a stage whose begin action is `add_wanted` 1 to 3.
   - Catch someone: `chase` (ref the vehicle or enemy, to the landmark it flees toward), with a begin action `spawn_vehicle` and fail `target_escapes`.
   - Protect someone: `escort` (ref the npc, to a landmark), fail `npc_dies`.
   - Smash things: `destroy` (ref an object id prefix shared by the targets, n the count).
   - Go fast: `race` (ref the start landmark, to the finish, n checkpoints 4 to 8) or `drive` (to a landmark).
   - Survival work: `gather` (ref the item, n), `craft` (ref the item), `build` (ref the block, n, at home).
   - Story beats: `talk`, `reach`, `deliver`, `defeat`.
4. **Timers only on routes.** A stage timer (tier 1 generous to 5 tight) belongs on `race`, `drive`, `steal`, `chase`, `deliver` and `escort` stages, and on a `destroy` stage only when the targets are close together. Never on `gather`, `craft`, `build`, `talk` or `defeat`. A timed stage gets fail `time_out`. Use tier 2 or 3 unless the mission is an activity built around speed.
5. **Fail conditions the player can see coming.** `npc_dies` for escorts, `vehicle_wrecked` for the vehicle the stage is about, `target_escapes` for chases, `time_out` with a timer, `spotted` or `wanted` only for stealth stages whose text says "without being seen". At most one fail condition per stage, two for a finale.
6. **Begin actions set the stage up, and are safe to run twice** (they run again on retry): spawn the target vehicle, give the race car, raise the wanted level. One begin action per stage.
7. **Text says what, where and what you get.**
   - Title: an imperative or a short name for the job, under 40 characters: "Wheels of Your Own", "Steal the Bread Van".
   - Description: one or two plain sentences naming the target, the place and the reward: "Steal the bread van at Pier Nine in Gull Docks and drive it to Tilly's Garage. Tilly pays you and gives you a pistol."
   - Stage lines: a verb, the target's exact name, the place: "Steal the Bread Van at Pier Nine", "Lose the Dock Patrol", "Bring the crate to Tilly".
8. **References are ids that exist:** vehicles, npcs, landmarks, items, blocks and enemies from the game. A target a stage needs must exist or be spawned by its begin action.
9. **Rewards are tiers and things.** Money reward tier 1 (a small job) to 5 (the finale); reputation changes in tiers -3 to 3; item rewards are the next gun, tool or key.

## Checklist

- [ ] Each stage has exactly one objective and one verb?
- [ ] Two to four stages?
- [ ] Timers only on route stages, each with a `time_out` fail?
- [ ] Every fail condition is something the player can see and avoid?
- [ ] Every vehicle or enemy the stage needs exists or is spawned by its begin action?
- [ ] Title, description and stage lines name the target and the place?
- [ ] The description says what the player gets?

## Examples

- Before (one stage): "Get the van, lose the cops and bring it back."
  After (two stages): `steal` "Steal the Bread Van at Pier Nine" (begin `spawn_vehicle` bread van at Pier Nine, to Tilly's Garage, fail `vehicle_wrecked`); `escape` "Lose the Dock Patrol" (begin `add_wanted` 1).
- Before: a timer on "Make a stone pick".
  After: no timer; "Make a stone pick at your workbench" (`craft`, ref the stone pick).
- Before (description): "Things are heating up downtown."
  After: "Chase the Velvet Runner from Mirror Plaza and wreck it before it reaches Beacon Point. Tilly pays well for the ledger it carries."
- Before: an escort with fail `wanted`.
  After: escort "Take Pell to Heron Hall" with fail `npc_dies`.
