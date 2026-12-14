# Review: stream C (mechanics) at 57337ecc, its 27 commits

Read-only. I read every commit in mechanics-commits.txt with `git show` (all sim, spec and runtime source hunks, the
boss test, look.test, waves-boss.test), and at 57337ecc: boss/machine.ts, helpers.ts, registry.ts, hooks.ts,
patterns/charge.ts, dash_combo.ts, bomb_lob.ts (head), combat/damage.ts contactDamage, game.ts tick loop,
ai/helpers.ts tells, open/crime/arsenal.ts, objects/index.ts interactPass, vehicles api/stats/top/entity,
player/space.ts, runtime prompts.ts, endGate.ts, ammo.ts, the stream doc. Nothing was run (no tests, no typecheck).
Not read: rams.ts, motion-flow.mjs, OpenHud/WeaponWheel JSX beyond the diff, the study round B files, arsenal.test,
doorpark/floor/space tests in detail.

## 1. The body rule

**Where contact damage is decided.** One place for every view: `contactDamage` (combat/damage.ts:216-250) hurts the
player with `e.dmg` for any hostile with `e.dmg > 0` (l.223), skipping Hidden (l.224), with the side-view band and
half-width floors for bosses (l.227, l.229, from another stream). Bosses of all views, open world included, set
`e.dmg` only in `updateBoss` (game.ts:375 calls it for every `kind === "boss"`; no open-world code writes a boss's
dmg: `scaleToDistrict` in open/core/stream.ts:259-268 reads `spec.enemies` only). The rule is the last write of the tick:

```ts
// boss/machine.ts:234
if (FEEL.bossBodyInAttackOnly && !bodyAttacking(g, e)) e.dmg = 0;
// machine.ts:247-252: true only when b.st === "attack" and patternFor(atk.pattern).body
```
plus `restContact` (helpers.ts:117: `FEEL.bossBodyInAttackOnly ? 0 : b.boss!.contact`) at every rest write, and
`bodyStrike` (helpers.ts:123-125) called only after `tellReady` in charge.ts:49-52 and dash_combo.ts:63-67.

**Switch:** `bossBodyInAttackOnly: true as boolean` (feel.ts:44). It is a global constant: every game, published or
new, side, top and open world, plays under it. Nothing keys it on a spec field or a game version. NOTE (by design,
but the lead should know it is a live rule change for every published boss).

**States where the body still hurts with the switch on:** only `charge` state `dash` (charge.ts:51-77) and
`dash_combo` state `dash` (dash_combo.ts:65-87). Checked and harmless: dormant (machine.ts:182), intro (l.192, l.200),
transition with bossCalm off (l.234 zeroes; `bossCalm: false`, feel.ts:32), idle/stalk/recovery (l.234), a body
pattern's tell, stun and slow (charge.ts:67, 75; bodyAttacking true but dmg already 0), dash_combo pause (l.81).
A phase change mid-charge: `enterPhase` -> `endAttack` -> `restContact` (l.271, l.147). Reset/fall: l.332, l.341.
Spawned on the player or held: `spawnBoss` sets 0 (l.62). Enraged: tells stay `max(FAIR.minTell, ...)`
(helpers.ts:22). Stun: bosses are never shock-stunned (combat/elements.ts:40); chill only slows. A charge whose tell
vanished ends with no strike (`if (!tg) return true`, charge.ts:39; dash_combo.ts:53). Every strike follows
`tellReady` = `el >= dur`, `dur >= FAIR.minTell` (ai/helpers.ts:197, 210). Time floor: **holds**.

**MAJOR 1a - the strike can hit where the tell drew nothing, made reachable by the new "passable" body.**
The tell is a line starting at the boss's centre (`bossTellStart(g, b, atk, "line", b.x, band.y, len, band.w, dir)`,
charge.ts:30; dash_combo.ts:36). On the tick the tell completes, `bodyStrike` raises `b.dmg` while the boss has not
moved (`halt`, charge.ts:37), and `contactDamage` runs the same tick. A player standing inside the rear half of the
body (behind the line's start), which the rule now invites ("harmless and passable"), is hit with no telegraph over
their position. In top view there is no band or half-width limit (`harmBand` is Infinity when `!g.side`,
helpers.ts:89). The test that claims "a player behind the line's start is never hit" places the player outside the
body (`d.x - c * (boss.w / 2 + 1.5)`, body.test.ts ~l.213), so it does not cover this. Fix: start the line at the
body's back edge, or have bodyStrike skip players behind the centre on the first strike tick.

**MINOR 1b - charge runs past its drawn line.** The tell's `r = p.len` is where the centre stops, but the dash runs
to `p.dist >= p.len + 1` (charge.ts:72), so the front edge reaches `len + 1 + w/2`: about 2.8 tiles past the drawn end
for a top-view boss of scale 2 (`w = 1.8 * scale`, machine.ts:35). The test codifies it
(`expect(over).toBeLessThanOrEqual(boss.w / 2 + 1 + tick)`, body.test.ts ~l.236) and ARCHITECTURE.md says so. Not a
regression (the old body hurt everywhere), but the rule's claim "hurts only inside a telegraphed attack" is not true
in space. dash_combo draws `p.len + b.w * 0.5` and is exact.

**Patterns made harmless:** none. All 19 non-passive patterns keep a non-body damage source (strike, shots, zones,
waves, bombs, minions); body.test.ts:267-284 asserts every pattern but enrage still hurts a player standing still.
Movements (boss/movement.ts) never wrote dmg. A phase whose attacks are only `enrage`/`shield_phase` would now be
harmless, but compile adds a `fan` (pipeline/src/compile/compile.ts:1358-1359). NOTE: I did not check whether
games published before that guard can hold such a phase.

**Enemies and minions:** untouched; minions are `kind "enemy"` (spawnMinion -> spawnEnemy, helpers.ts:40) and go
through `updateEnemy`. Tested (body.test.ts:286-295). Holds.

**MAJOR 1c - the rule is on with no evidence it was proven on.** The commit (26a25bf7) says the sim suite, the
recorded runs in verify/dynamic/human and the element library "pass unchanged with it off". Nothing in the 27
commits shows those, the open acceptance run or the Bit Bounce fixture (verify/.../fixtures/bitbounce.v1.json, used
by pipeline rebalance tests) were run with it on, and no test measures the 62-83% claim. The stream doc's own rule
(c-mechanics.md:195: every on-foot change that can alter a regional bot's playthrough is behind a switch and off)
is contradicted, and the doc never mentions the body rule (grep "body" finds nothing on it). The lead should run
verify/dynamic/human, pipeline elements/library.test.ts, rebalance tests and the open acceptance before merging.

## 2. Fairness floors

No FAIR/OPEN_FAIR value changed (tuning.ts diffs in §5). `atkTell`, `startTell`, `tellReady`, `endAttack`'s
`Math.max(FAIR.minRecovery, ...)` (machine.ts:227), `spawnMinion`'s cap: untouched. Busted still goes through
`respawn` (busted.ts, grace kept). **Holds**, except the spatial gap in 1a.

## 3. Determinism

Added in sim: `Math.atan2` in api.ts:216 (the line existed before, only renamed into `spot`), `Math.hypot` in
modes.ts (a helper), `**` and `Math.sqrt` in player/space.ts, `Object.keys` over object literals (registry.ts
BODY_PATTERNS, vehicles/entity.ts KINDS: insertion order, deterministic), `WeakMap`/`Map` caches keyed by spec, never
iterated (stats.ts). No Math.random, Date, performance.now in sim or worldgen; worldgen untouched. `magOf` mutates
state (now adds rounds, arsenal.ts:97) but every caller is inside the tick (arsenal.ts:109-239); `arsenalView` reads
`c.mags` directly (l.290). `performance.now` is used only in runtime (Menus.tsx, nav.tsx). **Holds.**

## 4. Rule changes in packages/sim not behind a field old games lack

| Change | Scope | Effect on a published game | Harder? |
|---|---|---|---|
| Body rule (feel.ts:44, global) | every boss | bodies harmless outside charge/dash_combo dashes | easier; see 1a |
| Fall in a wave arena keeps boss hp and phase (machine.ts:329-356) | regional + open, boss in a wave region | retry continues the fight | easier |
| Gun arrives loaded, top-up, draw over a dry gun (arsenal.ts:36-37, 97, 178-192) | `open.arsenal` games | more rounds; new gun drawn over a dry one | no; stream doc l.236 says the city finale was lost ~half the time with it; re-applied after a0372d28 (difficulty merge "for #130"), doc still says HELD BACK (MINOR, stale doc) |
| Guide target always wins E in reach (objects/index.ts:1065) | open worlds | nothing else in reach can take E while the guided entity (or, failing it, any active quest's target, l.1071-1077) is in reach | in principle: an object needed beside a target NPC that is not the next step is unusable until the player steps out of the NPC's reach (MINOR) |
| Given vehicle parks away from doors (api.ts:213-226) | open worlds | vehicle may stand on a farther lane | a timed "get in and drive" stage starts a few tiles farther (MINOR) |
| Drive floor 1.5x sprint, accel and turn scaled (top.ts:25-27, stats.ts:59-74, entity.ts:44) | open worlds, player's land vehicle | slow vehicles faster while driven | commit c3bb1697 says 1.6/1.7 flipped a stealth stage of a stored game and a city tail; 1.5 passes on the set tried. A knife edge, not proof for every stored game (MINOR) |
| Player eases back from talk partner (space.ts:36-51, modes.ts:59) | open worlds (`npcSpaceOpen` 0.95) | player moved up to ~0.95 tile during dialogue, via grid collision only | could step onto a hazard or across a trigger edge; not checked (MINOR) |
| spawn_item never in a wall (logic/index.ts:240) | open worlds | item at the feet | easier |
| Arrest/death text, `deathTitle`, notes (death.ts, busted.ts, respawn.ts, notes.ts) | text and events | toasts differ; `core.arrested` saved field | no |
| startFight shows the kept phase (machine.ts:118) | display | none | no |

Nothing above can make a published game unwinnable except the narrow E-press case, and only in principle.

## 5. Contract (spec)

Per-commit diffs of tuning.ts and sim.ts: added `VEHICLE.minOverSprint` (1.6, then 1.5 in c3bb1697; new in this
stream, absent on origin/claude/dazzling-turing-xmvez6), `VEHICLE.doorClear: 2`, `TOP.npcSpace: 0`,
`TOP.npcSpaceOpen: 0.95`, `TOP.npcPush: 4`, `SimState.deathTitle?: string`. Readers: sim only (top.ts:26, api.ts:236,
space.ts:17/49, modes.ts:207/257) and runtime deathText.ts:14. Nothing renamed, removed or changed in value that
existed before. **Additive; holds.** Not called out as a spec change anywhere I found (NOTE for the report).

## 6. Recorded hashes (combat/look.test.ts)

7f054fe3: 4204001532 -> 1772990777, cause "Interact ... and doorway parking"; 2ac04b8c: -> 2875241135, "a gun arrives
loaded"; 4fd9af73 adds the to-do text cause (#76, merged in d19ed119) and says the value is those four and nothing
else, the body rule moves neither hash. Every re-record is explained beside the value (look.test.ts:26-35). Against
§4: the drive floor (efbc48df), talkSpace (7412e3da), spawn_item (1c7d4696) and the arrest notes changed open-world
code without a re-record, so they claim no effect on the 900-tick replay; plausible (no driving, talking or arrest in
it) but I could not run it. The "checked by taking stream C's three out" claim is unverifiable read-only. No hidden
change found. **Holds**, with that caveat.

## 7. Input and HUD

- **MINOR 7a** - prompts.ts:180 `options.unshift(...city)` puts buy/start/stop ahead of a person's acts. The
  companion to-do line says "Walk up to them and press {option}" (open/life/todo.ts:55-58) for a companion with
  dialogue or a shop. Standing at a property for sale or a job sign beside such a companion, T now buys or starts the
  job, and the companion's act moves to U or to no key at all (third option: button only). The line then names the
  wrong key. Narrow.
- **MINOR 7b** - ammo.ts:17 `THROWN = ["thrown_bomb"]`, but the sim's arsenal treats boomerang as thrown too
  (arsenal.ts:36). A boomerang with `ammo` shows "7/10 | 24" rounds on the card, where the sim counts things carried
  and gives no free magazine. The header says the HUD follows arsenal.ts; it does not here.
- End gate (endGate.ts, Menus.tsx useEndGate): only on the end card, mounted when shown (ui/index.tsx:323); a mouse
  click bypasses it; pad/touch confirm passes after 1.5 s and 10 frames; it reads timestamps, not key codes, so
  remapping is unaffected. Holds. NOTE: if the input layer ever emitted a keyboard confirm outside the keydown
  dispatch, `key.current` is already null and the confirm is treated as a pad press (weaker guard, not a lock-out).
- Death card heading and "Knocked down N times" (deathText.ts), end stats (endStats.ts), busted card: plain and
  accurate; the goal and next step are untouched. noRoundsLesson (hints.ts) names a shop or "Pick up" plainly.

## 8. Tests

body.test.ts covers side and top: idle, stalk, recovery, transition, intro, rule on and off; each body pattern's
strike only after `el >= dur >= FAIR.minTell`; wind-up harmless; charge stun/slow harmless; every non-body pattern
leaves `boss.dmg === 0` and still hurts; enemies keep contact; a walk-and-jump player. Removing the rule fails the
"on" idle/stalk/recovery/transition cases and the first `toBe(true)`. Untested: open-world bosses (no `spec.open`
fight), a player overlapping the body at the strike tick (1a), save/load or `rebalanceBosses` mid-strike, the Bit
Bounce fixture and its 62-83% claim, the verify/pipeline recorded runs with the rule on (1c). waves-boss.test.ts
(c55376f3) keeps the old premise behind `setRule(false)` and adds the new one: fine.

## Findings by class

- BLOCKER: none found.
- MAJOR: 1a (strike hits a player inside the body behind the drawn line, top view especially); 1c (rule on for
  every published game with no recorded proof run on, the stream doc silent on it and contradicting it).
- MINOR: 1b charge overshoot; 4 E-press exclusivity, door parking timing, drive-floor knife edge, talkSpace into
  hazards, stale "HELD BACK" doc for #130; 7a companion {option}; 7b boomerang ammo wording.
- NOTE: global switch, no per-game key; spec additions not called out; passive-only phases in old games unchecked.
