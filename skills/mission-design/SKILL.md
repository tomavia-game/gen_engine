---
name: mission-design
description: Use when writing the missions of an open-world game: each mission's title, description, giver, act, reward, stages, objective types (including tail, discover, tame, job and buy), timers, fail conditions, stealth, begin actions and calls. One verb per stage, three to five stages for a story mission, a title that names what is different about this job, and a description that is one plain sentence of why.
---

# Mission design

## Principle

A mission is a short job with a clear shape: someone asks, the player does a few things in named places, and something changes. The engine writes the live instruction, the method and the waypoint for every stage from its objective. The mission's own text is therefore little: a name, a reason, and what the person asking has to say about it. It never contradicts the objective.

## What it decides

- Title, description, kind (`story`, `side`, `activity`, `finale`), act, giver (an npc) or place (a landmark), requirements, money reward tier, reputation changes, whether it repeats.
- The stages, each one objective: `steal`, `escape`, `chase`, `tail`, `race`, `escort`, `destroy`, `drive`, `gather`, `craft`, `build`, `deliver`, `collect`, `reach`, `discover`, `tame`, `job`, `buy`, `talk`, `choice`, `defeat`.
- Each stage's timer tier, fail condition, begin action and call.

## Hard rules

1. **One verb per stage.** "Steal the Bread Van" is one stage; driving it to Dvorak Motors is the same `steal` stage (its `to`). "Lose the Harbour Police" is the next stage (`escape`). Never pack two actions into one line.
2. **Three to five stages for a story mission,** one or two for a side mission or activity, two to four for the finale. More than five stages is two missions.
3. **Choose the objective by the fantasy.**
   - Take a vehicle: `steal` (ref the vehicle, to the landmark it goes to), with a begin action `spawn_vehicle` at the landmark where it waits.
   - Get away from the law: `escape` (n 1 means cleared), after a stage whose begin action is `add_wanted` 1 to 3.
   - Catch someone: `chase` (ref the vehicle or enemy, to the landmark it flees toward), with a begin action `spawn_vehicle` and fail `target_escapes`.
   - Follow someone without being noticed: `tail` (ref an npc placed in a district, or the vehicle the stage's begin action spawns; to the landmark they head for). No timer: being too close too long or losing them fails the stage by itself.
   - Protect someone: `escort` (ref the npc, to a landmark), fail `npc_dies`.
   - Smash things: `destroy` (ref an object id prefix shared by the targets, n the count).
   - Go fast: `race` (ref the start landmark, to the finish, n checkpoints 4 to 8) or `drive` (to a landmark).
   - Look around: `discover` (ref a place kind such as `tower`, or `secret` for hidden stashes, n how many), only when the world has them.
   - Animals: `tame` (ref the animal, n), only when its food can be had by then.
   - City work: `job` (ref a side job, n runs) and `buy` (ref a property), only when the job is open and the price is affordable from story money or a job by then.
   - Survival work: `gather` (ref the item, n), `craft` (ref the item), `build` (ref the block, n, at home).
   - Story beats: `talk`, `reach`, `deliver`, `choice` (waits for a flag a dialogue choice sets), `defeat`.
4. **Timers only on routes.** A stage timer (tier 1 generous to 5 tight) belongs on `race`, `drive`, `steal`, `chase`, `deliver` and `escort` stages, and on a `destroy` stage only when the targets are close together. Never on `tail`, `gather`, `craft`, `build`, `talk`, `discover`, `tame`, `job`, `buy` or `defeat`. A timed stage gets fail `time_out`. Use tier 2 or 3 unless the mission is an activity built around speed.
5. **Fail conditions the player can see coming.** `npc_dies` for escorts, `vehicle_wrecked` for the vehicle the stage is about, `target_escapes` for chases, `time_out` with a timer. At most one fail condition per stage, two for a finale.
6. **Stealth is taught before it is tested.** A stage with fail `spotted` says so in its line ("without being seen"), and the player has the `sneak` ability before it (from the start, or given by an earlier mission). Put at most one stealth stage and one tail in a mission, and follow them with something loud or quiet, never another stealth stage.
7. **Begin actions set the stage up, and are safe to run twice** (they run again on retry): spawn the target vehicle, give the race car, raise the wanted level. One begin action per stage, plus at most one call.
8. **A call is news, not the step.** A stage's call is one line in the voice of a living giver, an ally or the rival: "That van belongs to my cousin, so please bring it back without any holes in it." The engine shows the step.
9. **Text leaves the instructions to the engine.**
   - Title: a name for the job, not an order: "Bread for the Night Shift".
   - Description: one sentence of why, never the stages again: "The bakery owes Mrs Dvorak for a new gearbox, and it has a van."
   - Stage line: a verb and the target's exact name, with no place and no reason: "Steal the Bread Van", "Follow the Courier without being seen", "Tame a Ridge Goat". Keep a count.
   - The giver's offer: one to three whole sentences in the game's voice, with a reason or a price and one detail that belongs to them. They promise only the reward the mission gives.
10. **References are ids that exist:** vehicles, npcs, landmarks, items, blocks, enemies, animals, jobs and properties from the game. A target a stage needs must exist or be spawned by its begin action. Nothing a story mission needs sits inside a generated building.
11. **Optional systems stay optional.** A story stage names a side job, a property, an animal or a secret only through its own objective (`job`, `buy`, `tame`, `discover`). Never make a required stage depend on growing a crop or catching a fish alone.
12. **Rewards are tiers and things.** Money reward tier 1 (a small job) to 5 (the finale); reputation changes in tiers -3 to 3; item rewards are the next gun, tool, armour or key.

## Checklist

- [ ] Each stage has exactly one objective and one verb?
- [ ] Three to five stages for a story mission, one or two for side content?
- [ ] Timers only on route stages, each with a `time_out` fail; never on a tail?
- [ ] Every fail condition is something the player can see and avoid; `sneak` given before any `spotted` stage?
- [ ] Every vehicle, npc or animal the stage needs exists or is spawned by its begin action?
- [ ] `job`, `buy`, `tame` and `discover` only where the game has what they need by then?
- [ ] Calls are one line of news or a taunt, never the step?
- [ ] Title names something particular to this job, description is one sentence of why, stage lines are verb and target?

## Examples

- Before (one stage): "Get the van, lose the cops and bring it back."
  After (two stages): `steal` "Steal the Bread Van" (begin `spawn_vehicle` bread van at the Customs Shed, to Dvorak Motors, fail `vehicle_wrecked`); `escape` "Lose the Harbour Police" (begin `add_wanted` 1).
- Before: "Follow the courier, and don't let him see you, in under a minute."
  After: `tail` "Follow the Courier without being seen" (ref courier, to fish_market, no timer); then `talk` "Talk to Mrs Dvorak".
- Before: a timer on "Make a stone pick".
  After: no timer; "Make a Stone Pick" (`craft`, ref the stone pick).
- Before: a `buy` stage in the first mission, for a place that costs more than the story has paid.
  After: in act two, after a side job opens: "Buy the Net Loft" (`buy`, ref net_loft, price tier 2).
- Before (call): "Go to the Exchange and chase the runner."
  After (call): "He has my account book under his jacket. If you get it back, you don't owe me anything."
- Before (description): "Reach the Grand Hotel in Bank Hill, then talk to the porter at the Grand Hotel."
  After (description): "The police captain can't be seen asking for this, so he has asked his barber to."
