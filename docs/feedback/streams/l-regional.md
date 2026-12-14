# Stream L: regional games that play as written

Branch `claude/dazzling-turing-xmvez6-regional`. Budget share: $12 (moved from the study's share). Request 4 in [../../FEEDBACK.md](../../FEEDBACK.md): the issues the study filed that no stream owned, almost all of them in games that are not open worlds.

This stream was added at 08:15 UTC on 2026-12-14, after the study filed round A's issues: 35 of the 90 had no owner, four of them blockers. The list is [`docs/study/2026-12-14/ISSUES-A.md`](../../study/2026-12-14/ISSUES-A.md), section "Stream lead"; the per-game documents beside it hold the evidence and the stored bundles (`bundles/`) are the reproduction cases.

## Goal

A regional game (side view or top view, made of regions) must be the game the creator asked for, must be played the way it is written, and must read as plain language. Round A made four regional games on the live site. Three of them can be won in about a minute, because a greeting that carries `advance_quest` passes two stages at once and bosses and waves are skipped. In the detective game the accusation decides nothing, and searching rooms early makes a later stage impossible. A climbing platformer shipped as one flat boss arena after the repair ladder cut everything else. The bots proved all four, by the same rules that were wrong.

## What exists today (starting points; check them)

- Quests and their objectives: `packages/sim/src/logic/quests.ts`; dialogue actions and rules compiled in `packages/pipeline/src/compile/logic.ts`; the engine's instructions in `packages/sim/src/guide/`.
- Proof for regional games: `packages/verify/src/` (static checks, the progression solver, playtest bots in `dynamic/`, state injection, auto-balance).
- The repair ladder for regional games: `packages/pipeline/src/stages/repair.ts` and `stages/fixes.ts` (rungs that open locked ways, cut regions, and the last resort).
- The text pass: `packages/pipeline/src/text/`, `plainTextIssues` in `@gen/verify`, `renameProtected` and `packages/design/src/names.ts`.
- Intake, the design sheet and the plan review: `packages/pipeline/src/stages/intake.ts`, `authoring/axes.ts`, `packages/design/src/onboarding.ts`, `plan.ts`.
- Nine regional layouts in `packages/worldgen/src/` and their checkers.
- The replay gate (`scripts/replay-gate.sh`, `docs/feedback/replay/README.md`): every stored generated game verified before and after a change. The four regional games of round A are in its baseline and pass today; your fixes are expected to turn them red, and each such line needs its reason.

## Deliverables

All 35 issues are yours unless listed under "Not yours". Order of work:

1. **Games that can be won without playing them (blockers).**
   - #35: a greeting carrying `advance_quest` passes two stages; three games won in a minute. Decide the rule (a dialogue action advances the stage it belongs to, once, after that stage began), make compile refuse or repair what breaks it, and make the solver and the bot stop treating the shortcut as a legal route. Stream K is fixing the same family in open-world missions (stages that pass on history) in the same file: agree with K who edits what in `quests.ts` before either of you pushes.
   - #36: the accusation decides nothing (all three choices win, and the labels give the answer away). A choice that the story says decides the ending must decide it, and a check must fail a game where every branch of a deciding choice leads to the same result.
   - #37: a quest item taken before its stage makes the stage impossible (softlock). Earlier progress counts where the sense of the stage allows; where it does not, the item cannot be taken early.
   - #38: a climbing platformer shipped as one flat boss arena. The last rung of the ladder must not ship a game that has lost what the creator asked for: find why each rung before it failed on this game, fix that, and when the ladder really cannot keep the core of the request the job fails honestly with the reason (stream F's `Job.failure`) instead of shipping a different game.
2. **What the ladder and the generator leave behind (majors and minors).** #66 and #67 (doors a story beat should unlock are open from the start; "Opening locked ways" removes every lock and puzzle and leaves keys to nothing), #96 (cuts leave dead parts), #68 (in a wave arena the boss is live from the start), #69 (nothing to defend in a defend game), #94 (games far shorter than asked), #98, #106, #108, #109, #105, #97, #99. Each cut the ladder makes is said in plain words in `Job.changes` (F owns the list that shows them; K and D use the same sentence shape).
3. **Text a player reads.** #65 (the text pass cuts sentences at "Mr."), #92 (the engine's grammar with names: "Defeat the Victor Krall", "3 Relay Mast As"), #93 (model strings clipped mid-sentence), #107 (`renameProtected` replaced an ordinary phrase with an invented name), #70 (directions in every mouth), #118, #120, #122, #95 (18+ confirmed and strong language asked for, the game has none: inside the four limits of `packages/spec/src/content.ts`, which never move).
4. **Intake, the sheet and the plan.** #64 and #101 (a mystery with questioning and deduction is at the edge of what the engine makes: either the engine gains a way to show a clue to a suspect, or the sheet says plainly what the game will and will not have before anything is spent), #102 ("I am alone" became a cast of nine), #104, #117, #119, #121.
5. **What the next rounds find** in regional games, the text pass, intake and the sheet.

Not yours (tell the owner, and tell stream J so the issue's label is corrected): #100 (no difficulty question for a story adventure) is stream G's; #103 (the open-world map legend calls every law faction "the police") is stream K's.

## Interfaces

- **K** owns open-world missions and edits `packages/sim/src/logic/quests.ts` too. One of you tells the other before pushing a change to that file.
- **G** is adding the human-like playtests and balance per difficulty in `packages/verify` and the regional balance pass; you change what the solver and the bots accept as a legal route. Agree who edits which file.
- **D** makes a broken promise from the creator's request block the game (a "no fighting" game with fights); your ladder work must not cut a promise silently either.
- **F** owns `Job.failure`, `Job.changes` and the notes list on the progress screen. **E**'s revisions run the same verification and ladder: a rule you add applies to a revised game as well.
- **J** files issues, holds the bundles and re-makes round A's prompts in round B. A fix is confirmed when the re-made game does not have the fault.
- A new objective kind, gate or item source needs its instruction and target in `packages/sim/src/guide/`. Tiers, not numbers, in prompts and schemas. `@gen/spec` changes are additive and announced to the lead first. The identity hashes (`packages/pipeline/src/elements/identity.test.ts`) change only for a deliberate prompt change, in a commit that says which and why.

## Acceptance

Rows 4.6, 4.7 and 9.1 of [../ACCEPTANCE.md](../ACCEPTANCE.md) for every issue in your area, and:

- Each blocker and major has a test or verify check that fails on the old behaviour, its root cause is written in `docs/study/ROOT-CAUSES.md`, and the GitHub issue is closed with the commit that fixes it.
- The four regional games of round A, replayed from their stored bundles: the faults are now caught by verification, and the repair ladder's answer keeps what the creator asked for (run `packages/pipeline/scripts/replay.ts --ladder` on them and show the result).
- The replay gate's output for your commit, with every `BROKEN` line explained; the whole test suite; a game with `spec.open` behaves as before.

## Notes and log

(the stream lead writes here)
