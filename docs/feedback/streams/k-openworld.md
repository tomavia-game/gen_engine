# Stream K: open worlds that do what was asked

Branch `claude/dazzling-turing-xmvez6-openworld`. Budget share: $10 (from the reserve). Request 4 in [../../FEEDBACK.md](../../FEEDBACK.md): "open world games are still a bit weak and limited as of now", and the defects the study's first round found in open-world missions, layout and proof.

This stream was added at 07:45 UTC on 2026-12-14, after round A of the study. Its first work list is that round's findings; later rounds will add to it.

## Goal

A generated open world must be the game the creator asked for, its missions must happen the way they are written, finishing it must win, and the engine must be able to build the worlds people ask for. Round A made five open worlds on the live site and found that whole missions finish the moment they are accepted, that one game cannot be won, that an asked-for world of floating islands came out as flat ground, and that asked-for chases were cut without saying so. None of this was caught because the bots proved each mission "done" by the same rules that were wrong.

## What exists today (starting points; check them)

- `docs/OPENWORLD.md` (the design and the contract list) and `docs/FLESHOUT.md`. The two reference games are `open_saltmarrow` (city) and `open_sundered_vale` (survival) in `packages/spec/src/fixtures/`.
- Missions are quests with `mission` metadata. Objective logic: `packages/sim/src/logic/quests.ts` (`OBJECTIVE_IMPLS`, `beginStage`), open-world mission systems in `packages/sim/src/open/missions/`. The engine writes every instruction: `packages/sim/src/guide/`.
- The open-world generator: `packages/worldgen/src/open/` (integer hashing and `+ - * /`, `Math.sqrt`, `Math.floor` only; `hygiene.test.ts`; golden hashes of both reference worlds).
- Proof: `packages/verify/src/dynamic/open/` (the bot plays each story mission and the finale), the ladder in `packages/pipeline/src/stages/open-ladder.ts` (`simplify`), compile in `packages/pipeline/src/compile/open/`.
- The study: `docs/study/2026-12-14/` on branch `claude/dazzling-turing-xmvez6-study` (one doc per game, with the evidence), its harness in `scripts/study/`, and the stored bundles of the round A games (ask stream J for them: they are your reproduction cases).
- The acceptance run for open worlds is in `CLAUDE.md` ("Proof for the reference games"). It must pass before every push that touches the open-world sim, generator or bot.

## Deliverables

Round A's findings, in the study's own numbering (J's message of 07:36 UTC; the per-game docs hold the evidence):

1. **Stages that pass on history (finding 1, major).** Open-world "talk" and "reach" stages pass in the tick they begin if the player ever talked to that person or saw that place. In three games whole missions finish on accept, stealth stages never happen, and a crew choice that decides the ending is never offered. Fix the rule so a stage asks for the action after the stage begins wherever the mission's sense needs it, decide per objective kind where earlier progress should still count (and write that table down), and keep regional games behaving as before unless the same defect is proved there. The bot must then play the stage for real.
2. **Finishing the finale must win (finding 2, blocker).** One game's `spec.win` stayed kind "boss" while its finale has no defeat stage; the open playtest counts "finale quest done" as passed and never checks `state.mode === "won"`. The compile step must make the win condition agree with the finale, verification must fail a game whose finale does not end in a win, and the playtest must check the win.
3. **A world that is not one flat ground (finding 8, major).** "Floating islands joined by bridges" came out as continuous ground; the open generator has no island layout. Add layouts the generator lacks, islands with bridges first, inside the generator's exactness rules, with golden hashes for a new reference world or probe, the map and the three cameras reading well, traffic and the bot's routing working across bridges.
4. **Asked-for mission kinds must survive (finding 9, major; finding 3, blocker).** Chases asked for were cut to "Drive to X", and an arctic survival game passed on stand-in models only by flattening every tool tier to 0 and cutting a mission; on the live site it failed after 583 s. Find why the bot could not prove these (a chase, a tool ladder, a repair mission) and fix the cause in the sim, the bot or the ladder so the mission kind survives. When the ladder still has to cut something, `Job.changes` says what was cut in plain words ("The chase in 'Night Run' became a drive"), never only "made simpler" (stream F owns the list that shows it).
5. **Gates that gate (finding 5, major).** A final area was open from the start because its key opened nothing; the player walked in, beat the boss and won in 130 s without a mission. A key or gate that guards nothing must be an error the ladder repairs (the gate is restored or the key removed), not a warning.
6. **What the next rounds find** in open-world missions, layout, the open playtest and the open ladder. Stream J files GitHub issues; the ones in this area are yours.

Not yours: vehicles, driving, destruction, the wanted level and how motion looks (stream C); state visuals and effects (B); open-world art and which art a cast member gets (I); difficulty and the human-like playtests (G, though you give G what it needs to run its profiles on open worlds).

## Interfaces

- **C** changes `packages/sim/src/open/vehicles/`, `crime/` and combat; you change `packages/sim/src/logic/quests.ts`, `open/missions/`, `packages/worldgen/src/open/`, `packages/verify/src/dynamic/open/`, `packages/pipeline/src/compile/open/` and `stages/open*.ts`. Tell C before you touch a file in its list and the other way round.
- **G** is adding the human stage to open worlds; its profiles drive the same open playtest you are correcting. Agree who edits which file in `verify/src/dynamic/open/`.
- **J** gives you the bundles and replays your fixes on them.
- **F** owns the progress-notes list that shows `Job.changes`; **D** is making checklist failures block (finding 4): a promise the creator's request made and the game broke.
- A new objective kind, fail condition or gate kind needs its instruction, target and how-to line in `packages/sim/src/guide/`, a simpler form in the ladder and a bot skill (`CLAUDE.md`, "Open worlds").
- `@gen/spec` changes are additive and announced to the lead first. Golden hashes of the two reference worlds change only on purpose, and you say so.

## Acceptance

Rows 4.6, 4.7 and 9.1 of [../ACCEPTANCE.md](../ACCEPTANCE.md) for every issue in your area, and:

- Each of the five findings has a test or verify check that fails on the old behaviour, and its root cause is written in `docs/study/ROOT-CAUSES.md`.
- The round A open worlds, replayed from their stored bundles or re-made from their prompts on your code: missions play out stage by stage, the finale wins, the islands prompt gives islands.
- The open-world acceptance run passes, the stored results still pass (`packages/pipeline/scripts/replay.ts`, before and after), and a game without `spec.open` behaves as before.

## Notes and log

(the stream lead writes here)
