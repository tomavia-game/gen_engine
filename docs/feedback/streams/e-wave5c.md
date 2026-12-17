# Stream E, wave 5c (2026-12-17): what the made shop edit held (#289)

Branch `claude/dazzling-turing-xmvez6-revise`. Evidence: `docs/study/2026-12-16/data/tide-knight/bundle-v3.json` and `bundle-v4.json`. All six points have a cause, a fix at the cause and a test on those bundles: `packages/pipeline/src/revise/shop-made.test.ts` (8 tests) and `capabilities.test.ts`.

| # | Finding | Cause | Fix | Model call |
|---|---|---|---|---|
| 1 | The Sharp Claw's text says "Buy it at Pip's Stall"; Barnaby sells it | The wrong-source detector (`mechanicPromiseHits`, kind `source`) is certain only when a person is named as the one who hands a thing over. A wrong place is a warning, and the truth gate repairs only certain findings. | `mendSources` in `revise/truth.ts`: in text the edit wrote, a sentence that names a wrong seller, giver or place takes the game's own true source sentence. Lines of the published game are not touched. | none |
| 2 | A timer rule `auto_dune_clawsmith_talk_first` for a character who does not exist | The rewrite's people part named the shopkeeper Barnaby; its dialogue part wrote his talk for "dune_clawsmith". Compile gave Barnaby a one-line greeting. `attachOrphans` (`compile/orphans.ts`) then took the ownerless talk for a narrator's check, because its first line sets a flag, and made it a rule on a timer of one second. Only that talk reads the flag. No trigger fell back to a timer: the timer is that function's own way to make a line "happen by itself". | Two places. `compile/compile.ts`: a conversation written for a name nobody has, beside exactly one character with no conversation, goes to that character, who speaks its lines. `compile/orphans.ts`: a line that only notes it was said (a flag nothing outside the conversation reads) makes no rule. | none |
| 3 | A weapon nothing gives (Strong Claw) | Nothing checks that a weapon an edit adds is used. | `stages/repair.ts`: every build of a revision leaves out a weapon that is not in the published game and that nothing refers to (not the hero's, no item, upgrade, enemy or rule). | none |
| 4 | "Not done: ... the Strong Claw is added as a weapon but is not in his stock" | The part was left to the check call, which saw a new weapon in nobody's stock and did not count the upgrade as a stronger claw. | `revise/asked.ts`: a part about something to buy is decided by code from the goods a character sells now and did not before. "Stronger" is met by an upgrade that raises damage or by a weapon. When it is not met the line says exactly what is sold. The check call's shop fact also says what an upgrade does. | none for this part |
| 5 | "The Tangle Eel: damage lower." in a shop edit's list | It is the re-tune after the edit: the section path measures every fight afresh, and never-harder lets a lower number through. The list showed it like any change. | `retuneLines` in `revise/run.ts`: "Our playtest of the new version re-balanced the Tangle Eel, which now hits softer: you did not ask for this, and it keeps the game one our test player can finish." Said only when the request asked nothing about difficulty. | none |
| 6 | "naming the wrong guest loses" refused: "The engine can only lose this game when the hero falls or a time limit runs out" | The capability list's line on losing (`revise/capabilities.ts`, written in wave 4) said exactly that, and the reader repeated it. The engine has a `lose` action a rule or a dialogue choice can carry. No other prompt or pattern says it. | The line now reads that a game can be lost by a fall with no way back, a time limit, or a rule or an answer in a conversation. No words refuse such a request. | none |

Also fixed, seen in the replay: a shopkeeper nobody wrote a line for greeted the player with the note about what he wants ("To give Sir Pinch a stronger claw before the trip to Echo Caves."). He now says what he sells (`compile/compile.ts`).

**Does the timer rule fire in play?** By its definition, yes: on a timer of one second, once, while the flag is not set, it sets the flag and shows the pitch as a notice. I did not run version 4 in a browser to watch it; the two live looks that missed it are not explained here.

## The shop edit replayed from version 3

Stand-in models, the real verification, once (35 s, $0.16). Published. What the edit page would say:

- Added a character: Marn.
- Added an item: the Sharp Claw.
- New place in Tidewhistle Village: Marnie's Claw Stall.
- Rewrote 2 other lines of text.

What the game holds: Marn, a clawsmith and shopkeeper in Tidewhistle Village, sells the Sharp Claw (the damage upgrade) for 14 Sea Glass; its text reads "You deal more damage with every hit. Buy this upgrade with Sea Glass in Tidewhistle Village."; no new rule; no weapon nothing uses; every character has a conversation and no conversation is ownerless; no "Not done" line. In this run the models wrote no separate talk for her, so she had the one-line greeting (this run was made before the greeting fix; she would now say "I sell Sharp Claw."). The exact faults of version 4 do not come up on every run, so the proof that they are mended is the test that replays the live rewrite itself on version 3.

## Not done, or not proven

- The stall the models place ("Marnie's Claw Stall") and where the shopkeeper stands (the Far Lighthouse View) can differ, and a sign can stand at Pip's Stall. Nothing ties a new shopkeeper to the place written for them.
- The Swift Charm cannot be obtained in the published game; not this edit's doing.
- Point 6 makes the answer true; whether "naming the wrong guest loses" is then built right on Pearls in the Snow is stream L's #288 and was not replayed here.
- The section path still re-tunes every fight from scratch (point 5 only says so). Starting from the published numbers, as the direct path now does, would stop most of these re-balances; it means passing verify's `keep` through the repair ladder and was too wide for this wave.
- Compile changes apply to new games too. They act only where a game had an ownerless conversation or a silent shopkeeper; `identity.test.ts` passes with the recorded hashes.

## Contract

Nothing in `@gen/spec`. `Sections.revision` (pipeline-internal, not stored) now carries the published game's weapon ids.

## Gates

- Typecheck: `@gen/spec`, `@gen/pipeline`, `@gen/server`: clean.
- `packages/pipeline/src/revise`, `stages`, `text`, `compile`, `elements/identity.test.ts`, `packages/server/src/revise.test.ts` and `packages/server/src/revise`: 153 files, 1127 passed, 8 skipped. The one failure in that run was the new greeting test, read while its code was being changed; run again with `compile` and `identity`: 66 files, 345 passed.
- After merging the integration head `fcd82b80`: the pipeline typecheck, and `packages/pipeline/src/revise` with `identity.test.ts` and the server's `revise.test.ts`: 37 files, 376 passed, 8 skipped.
- Replay gate against `docs/feedback/replay/m5-be9f3819.tsv`: **52 unchanged, 0 fixed, 0 broken, 0 missing** (`last-ferry` fails as in the baseline, `open.source_runs_dry`). It ran at `2fdbc8f2`, before the greeting commit (compile only, which the gate does not run) and before the last merge, which brought stream K's changes to the open-world bot's roads.
- Not run: the browser flows (no change to the site, the player or the server), anything on the live site.

## Money

One local replay, $0.16. Stream total: about $13.98 of $16.

## Review fixes (lead's reviewer, 17 December)

An independent review of this change found four major faults and five minor ones. Fixed, each with a test in `packages/pipeline/src/revise/shop-made.test.ts` ("review of the fixes") that fails on the code before the fix:

1. **A narrator's scene could be handed to a silent character** (`compile/compile.ts`, the ownerless-conversation pass). A conversation written for "narrator" or "player", or one that a rule, a quest step or another conversation opens with `start_dialogue`, is never ownerless now. A further cause was found: `slug("")` returns "x", so every conversation written for nobody was recorded as written for "x", a name nobody has. The recorded name is now empty in that case.
2. **An edit could give a stored game's unowned conversation to a character it adds.** Decompile writes an unowned conversation with an empty `npc`. Because of the empty name above and the removed guess from the id (`dune_clawsmith_talk` read as "dune_clawsmith"), such a conversation is never handed over. Only a conversation whose authored `npc` names somebody who does not exist is.
3. **Shop verdicts decided by code ignored what was asked** (`revise/asked.ts`, `byCode`). Code now decides only asks about something sold ("sells", "buy", "for sale"). "A stall" or "a shop" on its own asks for a place and goes to the check as before. The verdict is "done" when the new goods include the thing asked for (by `part.ref` or by its name in the ask). The attack-strength test applies only when the ask names a weapon or an attack. Anything else returns to the model check.
4. **`mendSources` compared lines by position** (`revise/truth.ts`). The new `textOfSame` reads the same entry by id, so an edit that removes or reorders items no longer makes a published line look rewritten.
6. **`retuneLines` treated a missing balance number as 1** (`revise/run.ts`). Only a number stored on both sides that moved makes a line.
8. **Doc comments sat on the wrong functions** (`revise/asked.ts`, `revise/run.ts`). They are back on `byCode`, `retunedLines` and `proofLines`.

Left open:
- (5) `mendSources` still acts on the detector's uncertain source hits. A right clause in the same sentence ("to cross the Echo Caves") can be lost, and an item the player starts with gets "You start with it." in place of where to buy more.
- (7) The made greeting "I sell Sharp Claw and Kelp Cake." has no article and no price.
- (9) The "partly" reason names only the first seller when several characters sell new things.
