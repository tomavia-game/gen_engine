# Stream D, worker P: promises the request made are kept, or said plainly

Branch `promises` (off `claude/dazzling-turing-xmvez6-controls`). Issue #49, from the playthrough study, round A: games shipped with verify errors because `checklist.fail` never blocked and was relabelled a warning (study ids sky-shepherd-03, clockwork-mouse-05, hotel-heron-07). Related issues routed elsewhere: #43 (the "no fighting" open world with fights, sky-shepherd-02) to stream K, #38 (the climb shipped as one arena, clockwork-mouse-01/-02) to stream L.

Commits:

- `90647ec` verify: the no-fighting checklist line passes only when nothing in the game is a fight (`packages/verify/src/peace.ts`).
- `96b6384` pipeline (#49): no relabel; the promise table and the fail-or-note rule; plain lines in `Job.changes`; `weaponFix` never arms a game that promised no fighting; `peaceFix`; `keepAbilities`; broken promises logged per ladder step. Self-contained; can be handed in alone.
- `70c8f68` optional, for stream L (#38): promise-keeping rungs (`layoutFixKeeping`, `chainFix`, `promiseSteps`). Not needed by the commit before it.

Exports other streams asked for (all in `packages/pipeline/src/stages/promises.ts`): `promisedNoFighting(spec): boolean` (stream K), `brokenPromises(before: GameSpec, after: GameSpec): ChecklistItem[]` (checklist lines `before` met and `after` does not; stream L), `PROMISE_RULES`, `coreFailures(spec)`, `unmet(spec)`, `promiseNotes(authored, spec)`.

## Entry for docs/study/ROOT-CAUSES.md

### #49: Games ship with verify errors: failed checklist lines are relabelled warnings
- **Seen in:** sky-shepherd (sky-shepherd-03), clockwork-mouse (clockwork-mouse-05), hotel-heron (hotel-heron-07), round A; severity major; area pipeline (with verify).
- **Symptom:** `verify()` on three shipped games reports `checklist.fail` errors (no fighting; four places and a vertical climb; light for the dark cellar) while the job said "done", and the creator read "Cut to make the game playable: No fighting: Juniper carries only the Shepherd's Crook and never attacks." or "Cut to make the game playable: The climb has 4 stages, ending at the Clock Face.".
- **Root cause:** the study's guess is confirmed, with one addition. `blocking()` in `packages/pipeline/src/stages/fixes.ts` excludes `checklist.fail`, every repair loop in `stages/repair.ts` skips it, and `finishResult` rewrote the remaining ones to `warn`; `creatorChanges` (`stages/changes.ts`) put the checklist line after "Cut to make the game playable:", a double negative that names the promise, not what the game has. The addition: for the no-fighting line the repair itself broke the promise. The skeleton wrote a boss win and a defeat stage for a `combat: none` game (compile also adds "defeat the final boss" to a regional main quest), static verify reported `player.cannot_damage`, and `staticCodeFix` in `repair.ts` answered it with `weaponFix` (`fixes.ts`), turning the "no attack" weapon into a swing. The checklist check could not see it either: `uses_weapon_kind none` in `packages/verify/src/checklist.ts` passed whenever any weapon of kind none was held. The same path armed six stored smoke results of peaceful prompts (paper boat, paper bird, mole: `no_attack` became `melee_swing`). For hotel-heron the lantern's only source, a quest, was cut by static degradation (`degrade`), and only ladder steps re-home promised abilities (`keepPromised` in `stages/tidy.ts`); this part is inferred, since the written game was not stored.
- **Fix:** `90647ec` and `96b6384`. A checklist miss stays an error in the shipped report (`report.ok` follows the verdict, which still does not block on non-core misses). One table, `PROMISE_RULES` in `stages/promises.ts`, says per check kind what repairs it, what breaks it and whether a miss fails the job; only "no fighting" is core. `weaponFix` never arms a game that promised no fighting; `peaceFix` takes the fights out in the static phase and is re-applied after model rounds; the sheet's `combat: none` becomes the checklist line in the first build (`withSheetPromises`). A broken core promise at the end fails the job with "You asked for no fighting, and we could not make this game work without a fight. ...". Every other unmet line ships with one plain sentence at the top of `Job.changes`: "You asked for "X"; the game has Y, because Z." An ability lost to a static cut is put back in a chest (`keepAbilities`). A ladder step that breaks a line the game kept is logged in the ladder's fixes.
- **Check:** fail on the old code: `packages/verify/src/peace.test.ts` "a weapon of kind none does not keep it while the game still has fights"; `packages/pipeline/src/stages/promises.test.ts` "weaponFix never arms a game that promised no fighting", "regional ladder: the game ships without a fight, and the creator is told plainly", "open-world ladder: Woolwind as written ships peaceful, won by its finale" (the shipped Woolwind spec with the crook back to kind none, as the study's trace has the written game), "a rung that breaks a promise the game kept is recorded, and the creator is told what the game has instead" (the study's reconstruction of the four-room climb), "names what the game has instead, never a double negative" (clockwork-mouse reconstruction against the shipped spec); `packages/pipeline/src/stages/tidy.test.ts` updated to the new wording. Not reproduced end to end: the lantern's loss through static degradation ("the Storm Lantern comes back when a cut took its only source" is a unit test).
- **Round C:**

## The decision table (in code: `PROMISE_RULES`)

| Check kind | Unmet at the end | Repaired by | Known to break it |
|---|---|---|---|
| `uses_weapon_kind none` (no fighting) | fails the job | `peaceFix` | `weaponFix` (now a no-op there), compile's final-boss stage |
| `min_regions` | plain note | | `spine`, `single` (the place-keeping rung is #38, stream L; `70c8f68` offers one) |
| `uses_layout` | plain note | | `layouts`, `spine`, `single` |
| `has_ability` | plain note | `keepAbilities` / `keepPromised` | static degradation, `cleanStatic` |
| every other kind | plain note | the one static model round, as before | |
| engine goals (`c_engaging_*`), `manual` | nothing said | | |

Why only "no fighting" fails a job, with the round A cases: Woolwind (and the hotel mystery "with no fighting at all") are games where a fight contradicts the request outright, and the stored peaceful results show the contradiction is common (four of the six games with a no-fighting line replayed here shipped with fights, and six of the fifteen stored smoke results of peaceful prompts had their "no attack" weapon turned into a swing). It is also always repairable in code, so the rule fails a job only when the peaceful game cannot be proved; in the replays below it failed none. The climb lost two of its four places to a boss the bot could not beat; the game still had its final room, its boss and its abilities, so failing it would have turned a smaller playable game into no game, which the reliability figures count against. Structure promises get a plain note (and, if stream L takes it, a gentler rung first). The hotel's lantern is repaired in code. View and genre are not checklist lines, and the ladders never change them.

## Replay figures

`scripts/replay.ts --ladder` (no model calls, code rungs only, 100 s budget) on 13 specs: ten stored smoke results (five peaceful regional ones, three combat regional ones, two open worlds: `flesh-e/make_gta`, `open-d/...haunted_forest`) and the three study specs (Woolwind shipped, the hotel shipped, the climb's reconstruction). Before is the branch base `91040d2`, after is the code of `70c8f68` (the rungs of that commit fired only on the climb, which fails either way, so the figures hold for `96b6384`). "Unkept" counts checklist lines of the request the final game does not meet (engine goals left out), judged with the new check for both columns.

| | Before | After |
|---|---|---|
| Kept (passed the ladder) | 12 of 13 | 12 of 13 (same games; the climb's reconstruction fails in both, on an unreachable climb and a boss phase, with real bots) |
| Paths | 9 first, 3 simplified, 1 failed | 8 first, 1 code, 3 simplified, 1 failed (the stored paper bird of reliability-c now passes after code fixes instead of first: its fights were taken out and re-played) |
| Games that promised no fighting and still have fights | 4 (14 fights: Woolwind 6, paper bird 3, paper boat 3, mole 2) | 0 |
| Jobs failed on a core promise | | 0 |
| Unkept lines | 18 | 17 (four no-fighting lines now kept; three boss lines of peaceful games now unkept because the boss went, each told why) |
| Plain notes in `changes` | 3 mission lines, no checklist lines (replays start from the shipped spec, so nothing was "cut") | 23 lines: 4 no-fighting summaries, 15 unkept lines (every unkept line of a game that shipped), 4 mission lines |

Sample notes: `You asked for no fighting; the game has none: the boss Rumble and one fight in a mission or place were taken out, Barley and Dot no longer fight beside you and the game ends when you finish "Calm the Storm Crown".`; `You asked for "The Chimney Flue is a vertical climb up through smoke and flame jets"; no place in the game is a climb.`; `You asked for "Ashmaw chases you in two phases that you survive by moving, not fighting"; the game has no boss fight, because you asked for no fighting.`

## What is weak or not done

- Open-world fight removal is done and tested inside `peaceFix` (in `stages/promises.ts`, called from the static phase of `repair.ts`, not from `open-ladder.ts`): a boss win becomes the finale's, defeat stages become trips, districts lose hostile spawns, fighting companions become medics, `spawn_enemy` actions go. Stream K owns #43; the lead can hand that part to K or keep it. Parts K already has on its branch (no boss stage in a combat-none finale, an open world's win is its finale) overlap with it.
- `peaceFix` leaves enemies to dodge in regional games (stored peaceful games pass with them), hunted animals in open worlds, `spawn_enemy` in regional rules, and police in a city.
- A boss line of a peaceful game's checklist becomes "a boss fight" and is told as not kept because of the promise; the engine has no non-fight boss to "soothe".
- The structure test uses a stand-in bot (who wins is read from the boss's tiers); with real bots the climb's reconstruction fails both before and after.
- The hotel-heron fix is not reproduced end to end.
- No progress-notes list exists on this branch; notes go only into `Job.changes`, as agreed with stream F. The strings cannot mark an entry as a broken promise for a job that fails: a failed job carries its plain error message instead.
- Upstream prompt change recommended, not made (the default path's prompts are held to recorded hashes): the brief prompt (`packages/pipeline/src/prompts/stages.ts`, "the game builds to a climax (a boss, or a set-piece challenge where the genre has no boss)") pushes a boss into every game, and the line for "no fighting" asks only for puzzles and hazards. When `axes.combat` is `none`, the brief and skeleton prompts should say: "No fighting: no bosses, no defeat or clear stages, no combat rooms, miniboss or waves beats, no boss or clear gates, every weapon of kind none, companions are not fighters, and the game is won by its main quest (or finale); the climax is a set piece, not a fight." That is the upstream cause; `peaceFix` handles the consequence.
