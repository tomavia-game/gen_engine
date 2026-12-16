# Stream F, wave 4 (2026-12-16)

Branch `claude/dazzling-turing-xmvez6-gallery`, on the integration head `d0205c09` (Milestone 3 as live).

| Issue | State | Commit and test | What is left |
|---|---|---|---|
| #171 an open world that cannot be proved tells the creator only "Something went wrong" | **fixed before**, and completed now | Before: `b011e8c6` and `0ef2dbce` on main (the open-world ladder throws `open.unproven` with its own sentence; `creatorReason` passes it on). Seen live in round C: the failed job of `last-ferry` has `told: true` and the sentence `We could not make "..." playable: the test player could not finish "...", so we stopped instead of publishing a game that cannot be finished.` (`docs/study/2026-12-16/data/last-ferry/job.json`). Now: `74f3d2e3`-series, first commit of this wave: the open-world sentence did not say what to try, so `creatorReason` adds "Try again, or ask for a smaller world or a shorter story." (never cut off); and an unproven failure for which the engine has no sentence of its own no longer puts the crash sentence on the job but "We could not make this game playable: our playtests found a part of it that cannot be finished ... Try again, or ask for a shorter or simpler game." Tests: `packages/server/src/jobs/failure.test.ts` (round B's stored `sky-shepherd` job read again, the advice, the cap), `jobs/record.test.ts` (a whole failed job through the API). | The two regional paths that fail without a sentence of their own (`stages/repair.ts`: static errors with no time left to play, and "failed after the whole ladder") still carry no reason in the game's own names; they now get the general unproven sentence. A reason for them belongs to the regional ladder (stream L). |
| #48 `Job.changes` says what a mission is now, not what was lost; some cuts are not listed | **fixed now in four parts; two parts left** | `df1cd82c`: (1) the page showed six lines and "And 3 more changes like these": every change line is shown (`apps/web/lib/notes.ts`; tests `notes.test.ts`, `progress.test.ts`). (2) What auto-balance did after the playtests was never told (round C: four enemies a quarter harder, a boss softer): `balanceLines` writes one line per direction naming who, about how much and why (`stages/changes-lost.ts`, called in `stages/repair.ts`; test `stages/changes-balance.test.ts` on the stored bundles of `tide-knight` and `sunken-library`). (3) "Follow Fitz no longer fails if you are seen" while its next step still did: the line names the step when another step of the mission keeps the condition or a time limit, and two steps that lost the same thing make one line (`stages/changes-missions.ts`; test in `stages/changes.test.ts`). `d934511f`: (4) "no quest asks you to deliver something" while the game kept the step as "use the altar": a promised step that changed kind is told as kept in another form, with the step as it was and as it is (`stages/promises.ts`, stream L's file, one function added; test in `stages/promises.test.ts`). | Not done: (a) what the compile changed before the ladder ran is not in the comparison (round C: a finale race turned into "reach the arch"): the list compares the game as compiled with the game as shipped, so a conversion made while compiling is told only where the compile reports it; it needs the compile's conversions as a third input. (b) A removed choice step whose choice is still offered in dialogue, an opened wall folded into another place's line (`lockLines`), and an ability the shipped game needs nowhere (double jump) are not told. None of the round C games has its written game stored (only the shipped bundle), so these cannot be replayed; they need a build record from the live table or a fixture each. |
| The reference system on the live data | **checked, one fault found and fixed** | See the numbers below. Fix: this wave's commit "A subject taken from a game's text leaves out the words every game uses"; test `packages/pipeline/src/reference/subject-study.test.ts` on the stored bundles of rounds B and C. | Whether each of the 15 games has a stored card cannot be read through the API (no route serves a card, by design). The nearest evidence is the worker's own line per job, which the lead read for round C (`docs/study/2026-12-16/REFERENCES-LIVE.md`): the library grew from 8 to 13 cards read as the round's games finished, one per finished game. |
| #185 (minor) the visual check is skipped without a word when the page's screenshots arrive just after the job finishes | see the last section | | |

## The reference check on the 15 published games

Read-only: the list of published games from the API's own address, each game's public bundle from the CDN, nothing loaded from the site. Cards were built locally from the bundles alone with `ref-probe` (the form the back-fill and a republish write; the live cards of games made by a job also know the creator's request, which usually scores higher). Ids only; the three probe prompts are mine and are not in the repository.

| Asked | Cards read | Compared | Closest | Score (bar 0.62) | Result |
|---|---|---|---|---|---|
| a regional side-view game about the same subject as `pkui4nxjqzkerj8t`, in other words | 15 | 5 | `pkui4nxjqzkerj8t` | 0.76 (keyword overlap 0.39) | found; pack: art 27, world 25, sprites 1, enemies 4, bosses 1, regions 6 |
| a city open world about the same subject as `py2vam2ki6zbnduu`, in other words | 15 | 4 | `jcmhmwi48p4qmgms` | 0.60 (capped by the subject gate) | not found from a bundle-built card (see below) |
| a prompt about another subject (a garden puzzle) | 15 | 4 | `ecdsffnywgtx937j` | 0.06 | nothing |
| each of the 15 cards against the other 14 (210 pairs) | | | | 0.85 for one pair, 0.60 at most for every other | the one pair is `ecdsffnywgtx937j` and `qvjzuvrpgpvj3tvi`: the second is round C's game asked for as the first in other words, so it is the pair that should be found |

What was wrong before this wave's fix: with cards built from bundles, `rm3y3y9rpufpfi6p` (a western) and `rpcrzhsdpczbrktn` (a harbour crime game) scored 0.89 against each other. Their subjects shared four words, "steal", "shoot", "take" and "lose", which is exactly the quarter the subject gate asks for. Those are words every game's synopsis uses. They are now left out of a subject taken from a game's own text (not from a request). After the fix that pair is at 0.60, the wanted pair rose from 0.60 to 0.85 (the words that are left are about the subject), and the first probe rose from 0.70 to 0.76.

What the fix costs: the second probe. Its card, built from the bundle alone, has "deliver" and "district" in common with the prompt and no longer "steal" and "dodge", so it does not pass the gate. On the live site that game's card was written by its job from the creator's request, so this does not describe the live result for it; it describes any game whose card is rebuilt from its bundle (the two games made before cards existed). The rule stays "no reuse before a wrong reuse".

On the live table this fault could only arise between cards built from bundles, and of the two games in the pair one is marked mature, so it would have needed a request with the 18+ confirmation. The live reading of round C shows no wrong reuse: six unlike games took nothing and the one paraphrase was found at 0.90.

## What ran

- `scripts/heavy.sh pnpm vitest run packages/server` (26 files, 299 tests at the first commit); the job tests again after the fallback sentence (4 files, 18 tests).
- `apps/web/lib` tests: 18 files, 199 tests.
- `packages/pipeline/src/stages/changes*`, `promises.test.ts`, `elements/identity.test.ts`: 6 files, 56 tests; identity hashes unchanged.
- `packages/pipeline/src/reference`, identity, and the server's card tests: 15 files, 228 tests; `subject-study.test.ts` 3 tests.
- Typechecks: pipeline, server, web clean.
- `ref-probe` twice on the 15 bundles (before and after the fix): about $0.03 of model spend.
- Not run: the whole suite, the replay gate, a browser flow.

## Contract

No change to `@gen/spec`. `Job.error` of an unproven failure carries a different sentence than before; the field and its meaning are unchanged.
