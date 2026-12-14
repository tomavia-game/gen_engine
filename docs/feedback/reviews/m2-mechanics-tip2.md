# Review: stream C (mechanics) hand-in e0b0bbbe against the MUST items

Read-only. Nothing run (no tests, no typecheck). Read with git show/diff/grep at e0b0bbbe, 26a25bf7^, 57337ecc,
the merge-base 8d41de49 and 6d202a2b.

## 1. MUST items

**M1 body rule ships off: FIXED (by code reading).**
- Switch: `bossBodyInAttackOnly: false as boolean` (packages/sim/src/feel.ts:47).
- Every reader at e0b0bbbe (git grep, non-test): boss/helpers.ts:117 `restContact` (off -> `b.boss!.contact`, the
  old value); helpers.ts:123 `bodyStrike` (sets `atkDamage(g,b,atk)`, byte-identical to the old line in charge and
  dash_combo); machine.ts:147 endAttack, :200 intro end, :213 transition end (inside `if (FEEL.bossCalm)`, as
  before), :234 `if (FEEL.bossBodyInAttackOnly && ...) e.dmg = 0` (no-op off), :247-251 `bodyAttacking` (only read
  behind the switch); patterns charge.ts:52,67,75,85; dash_combo.ts:67,81,98; leap.ts:92,118;
  teleport_strike.ts:52,85,96,101 (`setHidden(b, x, restContact(b))` = old `b.boss!.contact`); registry.ts:24,46
  (`body?` flag and `BODY_PATTERNS`, read only by `bodyAttacking` and tests). Every off path equals the line it
  replaced (diff 26a25bf7^..e0b0bbbe of machine/charge/dash_combo, and the merge b3daa379 against its first parent
  changes only these lines). c55376f3, d0fac7ea, bf904dd2 are test-only; d5e6bc78 flips the default and edits tests
  and ARCHITECTURE.md.
- Nothing unconditional came with the rule: no reach, tell length, stun/slow time, or charge overshoot
  (`p.dist >= p.len + 1`, charge.ts:73) changed; overshoot is pre-existing.
- "Intro harmless both ways" is TRUE and old: at 26a25bf7^ machine.ts sets `e.dmg = 0` in dormant and intro
  "without condition" (#68, review B1) and `spawnBoss` sets 0. Not a new change.
- Tests: body.test.ts runs idle, stalk, recovery and transition with the rule off and expects hurts > 0 (would fail
  if the off path were not the old contact). MINOR: no test pins the default to false (body.test.ts dropped its
  `toBe(true)` and asserts no default); only the verify recordings/replay gate would notice a flip.
- NOTE for the lead: "every stored game plays exactly as before 26a25bf7" holds for the rule's code only. The tree
  also carries the difficulty stream's unconditional side-view boss floors merged in (a0372d28/7b2a5130): contact
  band and half-width in combat/damage.ts:227-229 (`harmBand`, `harmHalfWidth`), `chargeBand` in charge.ts:27,45 and
  dash_combo.ts:36,58, sideStalkClear, sideFanGap, bomb_lob marks. Not this stream's; reviewed in the difficulty
  reviews.

**M2 companion to-do line: FIXED.** open/life/todo.ts:57-60: with words or a shop the line is `pick "Ask <name>
to come along" from the choices shown beside them`, else `press {interact} to ask`. `<name>` is `npcName`, the
same call nearby.ts:67 uses for the act label `Ask ${name} to come along`, so the line names an act that exists.
No `{option}`, no property/job id. Test glue.test.ts:~151-168: rook_tamsin is a giver with dialogue/shop
(companions.test.ts:192 shows a talk act first), so the old line "press {option} to ask" fails
`not.toContain("{option}")`. It exercises the faulty case. (npcName falls back to the raw id only for an npc
missing from spec.npcs; then `def` is undefined and the line takes the {interact} branch; not reachable in a valid
spec as far as I saw.)

**M3 one thrown list: FIXED.** `THROWN_WEAPON_KINDS = ["thrown_bomb","boomerang"]` (spec tuning.ts:1262), read by
sim open/crime/arsenal.ts:36 and runtime ui/open/ammo.ts:17. No other thrown-kind list in the arsenal/HUD path.
ammo.test.ts iterates the list and expects "N left" for a boomerang (old ammo.ts showed rounds: fails on old code).
MINOR, old and outside the delta: guide/hints.ts:30-37 `noRoundsLesson` does not read the list, so a dry
boomerang/bomb with an ammo item gets "The Boomerang has no rounds. Buy ... to load it."

**M4 talk spacing never onto a pit or hazard: PARTLY.** player/space.ts:16,54 refuses a step whose MIDDLE lands on
Water/Pit/Hazard. Pits and sky-water are judged by the middle (player/common.ts:53), so pits hold. Hazards are not:
damage uses `overlapsTile(g.grid, e, Tile.Hazard, 0.15)` (common.ts:54), i.e. the body edge minus 0.15; with
`TOP.bodyW` 0.7 the player is hurt once the middle is within 0.2 tile of a hazard tile. Scenario (open world,
`npcSpaceOpen` 0.95, on in every stored open world): hazard column 9, player at x=10.3 (safe), NPC 0.6 tiles east;
in dialogue the player is eased west to x~10.03 (middle on column 10, so the guard lets it), body overlaps column 9;
when the conversation closes, top.ts:107 `hazardCheck` hurts the player (FEEL.hazardDamagePct of max hp) and puts
them back at the safe spot. The new test (space.test.ts:80-91) shows this case without detecting it: it starts the
player at x=10.1, already overlapping column 9, and asserts only the middle tile and `x >= col + 1`. The old code
went deeper, so this is an improvement, not a regression. Confidence high. Fix: test the target with
`overlapsTile(..., Tile.Hazard, 0.15)` (or `nearDanger`) as hazardCheck does, and assert `hazardCheck` leaves hp in
the test. Smaller, low confidence: the guard checks `p + n*step` but moveBody resolves x and y apart
(collide.ts:224-240), so against a wall the end point can differ from the one checked.

**M5 spec additive: PARTLY (one item, not this stream's).** NB: `git diff 6d202a2b..e0b0bbbe -- packages/spec`
also shows visuals.ts removals (VISUAL_STATE_WORDS, VisualBaseOutcome, outcome/name/checked/judged/made, DRAWN_FX)
that are integration-only work newer than the merge-base 8d41de49: two-dot artifacts, a merge keeps them. The real
delta is `8d41de49..e0b0bbbe`:
- Additive: TOP.npcSpace/npcSpaceOpen/npcPush, VEHICLE.minOverSprint (1.5)/doorClear (2), THROWN_WEAPON_KINDS,
  SimState.deathTitle?, player_hurt `src?`, FAIR.sideBodyTall/Clear/Cross/sideFanGap/sideStalkClear,
  HUMAN_ADDS/STEER/SHOP/WAVES/BOSS_SECONDS/FIGHT_CAP, HumanBossResult.addsShare?/from?, VerifyReport.kept?/retuned?,
  Retune, KeepBalance, VerifyOptions.keep?. (knockbackHold, ledge snaps, Flag.Wrecked, destruct, damageStage,
  vehicle-words are already on integration, so not in this delta.)
- BLOCKER by the lead's rule ("whoever made it"), difficulty stream commits 31d0019c and 88ef7feb, arrived through
  a0372d28: `HUMAN_OPEN.overBudget`, `bossShare`, `minBossMs`, `minReplayMs`, `steer.seeds`, `hardDamage`,
  `trivialDamage`, `secondsAt`, `hpStep`, `hp`, `damage` REMOVED (tuning.ts ~l.363-392). Values changed:
  `HUMAN_OPEN.budgetMs` 20000 -> 25000, `steer.rounds` 3 -> 4. Changed meaning: `HumanOptions.open`
  (human.ts:~238) was "off unless set" and is now "on unless false". Verify-only code constants, no stored JSON
  reads them; already named in reviews/m2-difficulty-tip.md:134 and m2-difficulty-verify.md:210. I found no ruling
  that accepts them in docs at 6d202a2b. The lead must rule; stream C only carries them.

**M6 city hash comment: FIXED (comment), claim not verifiable read-only.** combat/look.test.ts:18-37 names the
to-do line (#76, 694517520), the Interact rule (e6e3bcfd), doorway parking (7f054fe3) and the loaded gun
(0c1a2633/2ac04b8c), and says the body rule moves neither hash. These match the commits. talkSpace, the vehicle
floor and the new hazard guard (2653037b) changed open-world code with no re-record; that means they do not touch
the 900-tick replay. Plausible, not run.

**M7 dev-only switch: FIXED.** Only packages/runtime/dev/player.tsx:43 writes the switch (`?bodyRule=`). No
`URLSearchParams`/`location.search` and no FEEL write in packages/runtime/src, apps/web, server or pipeline;
nothing under apps/web/infra/.github references runtime/dev. `@gen/sim/feel` resolves via sim exports `./*`.

**M8 Reverify: FIXED.** server/src/pipeline/index.ts:43 has `play?` third argument and `conditions?: string[]`,
`repairsNotKept?: boolean`, `codes?`, `repaired?`. Integration has not touched the file since the merge-base, so a
merge takes this version. Caller republish.ts:116 passes `{ playData }`; pipeline rebalance.ts:178 takes it;
3eba11b4's resolution passes `env, play` to `reverifyOne` and sets `kept.repairsNotKept = true`.

**M9 answers to the earlier review:**
- 1a/1b (strike behind the line's start, overshoot): accepted and deferred; true that they cannot reach play with
  the rule off.
- 1c: true (ships off).
- Interact rule (E-press exclusivity): PARTLY TRUE. objects/index.ts:1064-1077,1108: the goal gets weight 0, so it
  always wins in reach. But (a) the goal is any entity, an object too, and with no guide entity it falls back to
  any active quest's target entity (l.1075), which the answer does not mention; (b) "talk to the person first (the
  guide then points elsewhere)" is not guaranteed: a stage whose target is that NPC but which talking does not
  complete (bring X to them, with X's chest within FEEL.interactRange of where the NPC is in reach) leaves the guide
  on the NPC. The chest is then usable only from spots outside the NPC's reach, and those may not exist. MINOR,
  in principle, as before. The prompt reads the same flag (runtime input/prompts.ts:87-89), so "the screen never
  promises the other" holds.
- Talk spacing: see M4 (hazards not fully covered).
- Vehicle floor, door-parking timing: answered with replay data I cannot check.
- Stale "HELD BACK" for #130: fixed (doc now says NOW APPLIED).
- Spec additions not called out: now listed in the doc and in 2653037b's message.
- Passive-only phases in old games: not answered; harmless while the rule is off.

## 2. New faults introduced by the fixes
None that is worse than before. The M4 guard can leave the player inside the NPC when every step back is unsafe;
that is the intended "as against a wall". The hazard gap above is a remaining gap, not a regression.

## 3. Stream's own changes 57337ecc..e0b0bbbe that reach published games
- d5e6bc78: body rule off. Every published boss goes back to the old touch damage (undoes the global change the
  earlier review flagged). All games.
- 2653037b todo.ts: to-do text for an askable companion with words or a shop. Text only. Every stored open world
  with `open.life.companions`. No switch.
- 2653037b ammo.ts: a boomerang with an ammo item now shows "N left" and not rounds on the HUD. Display only. Open
  worlds with an arsenal.
- 2653037b space.ts: open worlds only (npcSpaceOpen 0.95), no switch. The player is no longer eased onto
  pit/hazard/water during dialogue; positions differ only near such tiles.
- 2653037b arsenal.ts: same list contents, no behaviour change.
- d0fac7ea, bf904dd2, test edits in d5e6bc78: tests only. e0b0bbbe: dev page only.
- Merges: 0374c3df busted.ts takes integration's removal of `holdOnArrest` (neither tree has it) and keeps #134's
  `core(g).arrested` note: consistent. republish.ts and rebalance.ts resolutions are correct (M8).

## 4. Repository rules in the stream's own delta
No Math.random or clock in sim (the `**` in space.ts is in sim, where the hygiene rule does not apply). Spec change
additive. No raw numbers in prompts or schemas. No IP names in text. No secrets. Player text is plain and says what
to do. MINOR: stale comment logic/waves-boss.test.ts:82 "FEEL.bossBodyInAttackOnly (on)".

## Findings by class
- BLOCKER: HUMAN_OPEN fields removed and values/`HumanOptions.open` meaning changed (difficulty stream, carried
  here; M5). Lead ruling needed. Nothing of stream C's own.
- MAJOR: M4 partly: talk spacing can still ease the player into hazard-damage overlap (space.ts:54 vs
  common.ts:54); the test does not catch it.
- MINOR: no test pins the body-rule default off; E-press exclusivity answer overstated (objects/index.ts:1075,
  1108); moveBody axis split vs the checked point; noRoundsLesson wording for thrown kinds (old); stale test comment.
- Read and found sound: M1 off path, M2, M3, M6 comment, M7, M8, merge resolutions in busted/republish/rebalance.

## Not read
body.test.ts beyond l.120; the difficulty stream's verify code (31d0019c, 88ef7feb) beyond the spec lines;
replay-after.tsv/.txt; the runtime prompt stack beyond prompts.ts:87-131; city jobs/property to-do sources;
open-world player wiring to top.ts (assumed from hazardCheck being in top.ts); integration's own changes since
8d41de49. Nothing was run, so the hash claims, "fails on the old code" claims and the replay results are not
confirmed.
