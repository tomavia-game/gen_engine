# Code review 5: the Milestone 1 tree before it goes to `main`

2026-12-14, from 09:50 UTC. Independent readers (no part in writing the code, read-only, each given one slice and the project's rules) read the tree with the final tips of the mechanics, gallery, revise and controls streams merged (`5f7e558c`) against what is live (`f6758bc6`). The slices were chosen as the code that no reader had seen in its final form: revising and controls (reviewed once, early, in code review 1), play telemetry after the fixes of code review 3, and the simulation changes, which no reader had seen at all. Further slices (the visual plan, the regional ladder, the fixes of code review 4) are appended as their tips arrive.

The rulings are the lead session's. "Before the push" means the push of Milestone 1 to `main` waits for it. "Milestone 1 if small" means a tested follow-up tip by the time named to the stream, otherwise Milestone 2. Each reader's report follows the rulings word for word. One exception: in part d, finding 1, the list of the fifteen titles and the example names built from them are left out (they are the keys of `COMMON_PHRASE_NAMES` in `packages/design/src/names.ts`); nothing else in any report is changed.

## Rulings

### Part a: revising, controls, the no-fighting promise

No blocker. Authorization, the limit of three under concurrent requests, the publish order, proof before publishing, no retry on a provider's refusal and mature gating were all found sound.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| a1 | "Refused" and "unsupported" can end after the paid run and are given back, so full runs can be repeated up to the per-game and per-day caps (about three times the intended spend per game) | Milestone 2: an outcome that ends after paid work counts or gets its own name. Now: correct the comment in `revision.ts` that says nothing was tried | E |
| a2 | The revision lock is taken before the content check, a model call inside a 30 s function; a killed function leaves the lock for up to 40 minutes with no job (unconfirmed timing) | Milestone 1 if it is a reorder: check the text first | E |
| a3 | The counters are added before the job is written; a death between them loses an edit for good | Milestone 2 | E |
| a4 | A record update that fails after the job is written leaves a job that never runs for 17 minutes and releases the lock twice | Milestone 2 | E |
| a5 | The bias loops have no deadline; an open-world revision can run into the worker's 900 s. A worker death after publishing refunds a published edit | The deadline check: Milestone 1 if small. The refund of a published edit: Milestone 2 | E |
| a6 | No per-address cap on revisions: a holder of many games' tokens can spend the global daily cap, which blocks creation for everyone | Milestone 1 if it reuses the per-address counter (12 attempts a day suggested); otherwise it is stated in the report to the owner | E |
| a7 | A controls save reads the raw `revisingJobId`; if clearing it failed once, saves answer 409 until a token holder's read clears it, and never with revisions switched off | Milestone 1 if small | D with E |
| a8 | The no-fighting repair moves only boss drops into chests; an item a quest needs that only enemies drop is lost, and the job fails where the creator asked for a peaceful game | Milestone 1 if small and tested, otherwise first in Milestone 2 | D |
| a9 | The API accepts the edit token from the query string on every route; the site never sends it so, and a token in a URL lands in access logs | Milestone 1: remove it, with a test | E |

### Part b: play telemetry

The privacy rule holds: no client string reaches a committed file, a prompt or a log line; ids are checked against the stored game at export; consent is checked before a collector exists; the collector fails open.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| b1 | One accepted session can repeat its first-time events in every later batch: nothing caps stage-time histograms, reaches, falls, stuck, help or heat cells per session, so one address can set a game's medians. The test meant to prove otherwise gives the hostile sender one batch per session. A sender is counted as a new person each UTC day | **Before any export of real play.** The route refuses a repeated batch number per session and the export deduplicates first-time events per session before folding, with a test where one session sends many batches. If that is not merged at the push, Milestone 1 ships the collector and the route and the export's schedule is taken out until it is | H |
| b2 | The leftmost `X-Forwarded-For` is trusted, so a direct caller chooses its own address and the floors on people stop no determined caller | As ruled in code review 3: it needs a secret between the site and the API that only the owner can set. In the final report | owner |
| b3 | Per-game counters are spent before the per-sender checks; one address can use up a game's daily sessions and blank its data for a day | Milestone 2 | H |
| b4 | If the commit's push fails after the script wrote the private state, a game promoted in that run loses what was folded before the old cursor | Milestone 2 | H |
| b5 | The export can be started by hand from any branch with production credentials and would overwrite production's private state | Done by the lead: the job runs on `main` only. The script-level check: Milestone 2 | lead, H |
| b6 | The millisecond arrival key is now also the committed cursor | Milestone 2, with the two older items (missions section, the key) | H |
| b7 | The salt in the table lets a reader of the table link an address to a game for about two days | Accepted as documented (code review 3) | |
| b8 | Unconfirmed: whether a flood of telemetry requests shares the function's concurrency with the job routes | H states what bounds it | H |

### Part c: the simulation

Found sound: every switch that is off is identical to the old behaviour, no clock or unseeded randomness, old saves load, blasts are telegraphed for the whole fuse, a driving player is immune to the blast, wrecks are capped and cleared, the solver mirrors the new quest rule exactly, no boundary breach.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| c1 | A burnt wreck stays "alive" with the same reference, and the guide's destroy target, the tracked vehicle of a steal stage and the side jobs' vehicle lookups do not skip wrecks. In "wreck three cars" the marker and the bot stay on the first wreck for up to 45 s | **Before the push.** Skip wrecks in every such lookup; a test per lookup | C |
| c2 | A driving player on a doorway is told "Get out to go in" and a guard is set that clears only off the doorway; getting out on the spot does nothing, and the bot never steps off and on. Very likely the cause of the stored city game's mission that sticks at its giver | **Before the push.** Getting out on the doorway goes in; the line stays true; the stored game's line is back to won | C |
| c3 | The new quest rule changes how published games play: a stage a conversation used to pass must now be played, and the bots never played it. In compile, `dropSpentAdvances` can remove the only source of a stage's completion | Before the push every live published game is verified on `main`'s code and on the merged tree (F, from the public bundles), and L shows what puts such a game right without a model. The compile case gets a test | L, F |
| c4 | The player's own vehicle finished by a blast gives 1.2 s to get clear, and the player is put out inside the blast; chained blasts outlast the invulnerability after a hit | If small, otherwise Milestone 2: a vehicle the player is in always gets the long fuse | C |
| c5 | A mount goes through the damage stages: it smokes, burns, "blows" and leaves a wreck, with a line that says so | **Before the push** if a mount can take damage at all: a mount is hurt and leaves; it never burns or explodes | C, B |
| c6 | `Math.pow` every tick in the driving code; engines need not agree on its last bit | If trivial: multiply | C |

### Part f: the visual plan, state visuals and effects

Read on the visuals stream's tip `de861152` (its diff from the merged tree). No blocker: nothing throws, no vehicle is drawn invisible, and an old game's wreck keeps its heading. Found sound: one derivation of a vehicle's damage (the old names are aliases with a test), no creator text in an image prompt, refusals never retried, failed slots never asked again, caps on particles, debris, decals and wrecks, a missing state ships with a `visual.state_uncovered` issue.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| f1 | A mount that the sim blows up is drawn as an intact, bobbing animal in 3D after metal debris flies from it; the 2D renderer shows it burnt; the plan lists no state for a mount | Follows c5: once a mount cannot burn or explode in the sim (before the push), "a mount is drawn intact" is right and no blast is drawn for one. Then both renderers agree on a hurt mount, with a test | C, then B |
| f2 | The plan calls an effect "matched" when the library has art for it, but the renderers draw only three of those keys (and none of them in a regional game). Smoke, fire, a boat's water blast and wood and stone debris are reported matched and drawn by the stand-in | **Milestone 1, by 11:15 UTC**: an effect counts as matched only when the renderer of that kind of game draws its art: one exported list read by the plan and by the preload, with a test that they are one list. If it is late, the push goes with the overstatement written into the milestone notes and the evals leave effect keys out of the coverage column until it is merged | B |
| f3 | A vehicle drawn as the low-poly model, in a bundle that has the old single wreck picture, becomes one fixed picture that ignores its heading: the complaint this task started from, in a narrower case (Heat Run itself is fine) | Milestone 1 if small: a vehicle drawn as the model gets the charred model, which keeps its heading | B |
| f4 | Every element's explosion plays the orange fuel fireball once that art is loaded | Milestone 1 if small: the painted fireball only for fire and fuel; other elements keep their coloured blast | B |
| f5 | Close particles fade for every particle in first person, hit sparks included (not checked in a browser) | Milestone 2: fade only smoke | B |
| f6 | Images in flight can overshoot the dollar cap; a failed call is booked at nothing | Milestone 2. Bounded by the count cap (four images a game by default), and state images ship switched off | B |
| f7 | A state image is used without checking its background, that it is not empty, or that its outline is near the base sprite's | Before `PIPELINE_STATE_IMAGES` is switched on anywhere (it ships off): reject and fall back to the stand-in | B |
| f8 | A frame hitch when a wreck is first baked; textures held after a cache clear; a temporary script left in the tree | The script is removed now; the other two are Milestone 2 | B |

### Part d: the regional stream's tip (waves, the ladder, text, intake)

Read on `30accc67` (its difference from `a79490b2`) before it was merged. Found sound: determinism, the wave and boss bookkeeping across saves, the claim behind the one re-recorded request hash (exactly three unanswered open-world lines leave a side-view game's requests), every spec change additive, the narrow lock opening strictly narrower than the old one, a bot that reads nothing a player cannot see.

| # | Finding | Ruling | Owner |
|---|---|---|---|
| d1 | Fifteen real titles that are also ordinary phrases are protected only when they stand alone, so a real sequel's name (the title plus one more word) passes the check and the renamer | **Before the push.** No exemption by position: the title-cased phrase is protected wherever it stands. What the issue behind it was about is the replacement: a plain stand-in ("Autumn Moon Stag"), never invented syllables | L |
| d2 | Words such as "on my own" or "the only person" in a prompt put a line into the brief as a binding choice of the creator: no companions, allies, rivals, shopkeepers or crowds. The creator never saw or chose it | **Before the push: out of Milestone 1.** It returns as an answer the creator sees on the sheet | L |
| d3 | The repair that removes a conversation's spent quest advance removes one that does work when the talk stage is not the current stage, and its warning says the engine ignores the action, which is false there | **Before the push.** Only when the stage current at that moment is that person's own talk stage; a test for the other order | L |
| d4 | An arena's boss is now held until the last wave is cleared, in every game whose existing fields meet the condition; one wave enemy that cannot be killed keeps the boss away for good | Milestone 2 (the same risk a survive stage always had). The stored games that meet the condition are named in the stream's doc; the two live published games do not | L |
| d5 | A held boss can deal contact damage on the frame it appears, to a player standing on its spawn point, with no tell | **Before the push** (a fairness floor): no contact damage until the intro has shown for at least `FAIR.minTell`; a test | L |
| d6 | A door that is opened by its own use is now gated by the flag its own use sets, so it can never be used | In the tip if small, with a test | L |
| d7 | An empty chest is now a blocking error, and a ladder cut can create one with no rung that mends it | **Before the push**: the chest fill runs after every cut, or the code is a warning again | L |
| d8 | The last survive stage is given the waves of every wave region | In the tip if small: its own region's | L |
| d9 | The repair of a choice that decides nothing can turn a mercy or flavour option into a loss on a word list alone, and the creator is not told | In the tip if small: an option loses only when the win text or the solution names another as right; every repair is a line the creator reads | L |
| d10 | Text repairs rewrite or cut inside names ("Jumping Jack", "the Letter in a Bottle"); a cut quest's ordinary title makes the text pass drop sentences | In the tip if small: the spec's own names are never rewritten or cut | L |
| d11 | The sim writes some instructions differently for every published game (a boss who is a person, place nouns, honorifics, plurals) | Accepted: text only | |

## The reports, as written

### Part a

Review of f6758bc6..5f7e558c: revisions, editable controls and the no-fighting promise. I read everything at the HEAD commit with git show/grep and ran nothing.

**No BLOCKER found.** Authorization, the limit of three under concurrency, publish order, proof before publish, no retry on refusal and mature gating all hold. Findings below, most severe first.

1. **MINOR: some refunded outcomes come after the full paid run.**
   - `packages/pipeline/src/revise/run.ts`, near its end: `if (limitHits(after).length) return done({ outcome: "refused", reason: LIMITS_AFTER ...` runs after verifyAndRepair, the bias playtests and art.
   - In the section path, `cannotRemoveWin` returns "unsupported" after the edit calls.
   - Both are refundable: `refundable = !revisionCounts(outcome)` in `server/src/revise/end.ts`, and `REVISION_COUNTED` is only published, unproven and unchanged.
   - `spec/src/revision.ts` says "refused" and "unsupported" mean "nothing was tried", which is not true for these paths.
   - Scenario: a creator whose requests lead the model to text that trips the term check gets full runs refunded again and again. The spend is still bounded: `jobsPerGame: 9`, `attemptsPerDay: 8`. So the worst case is about 3x the intended spend per game, not unlimited.

2. **MINOR (UNCONFIRMED; depends on intake latency): the lock is taken before an inline model call in a 30 s Lambda.**
   - In `handler.ts` reviseGame, `takeRevisionLock` comes before `checkText` (intake: moderation plus a model call with retry). The API Lambda has `Timeout: 30` (`infra/stack.yaml`, the API function).
   - If the Lambda is killed during checkText, the `catch` that calls `releaseRevision` never runs.
   - The time-bucket lock (`revise/lock.ts`) then refuses for up to 40 minutes, with no job and no `revisingJobId`. The creator reads "This game is being changed already" with nothing running.

3. **MINOR: an edit can be lost for good if the process dies between two writes.**
   - In reviseGame, `addToCounter(usedCounter…)` and `addToCounter(jobsCounter…)` come before `storage.putJob(job)`.
   - If the process dies in that window there is no job to refund through, so the edit is lost permanently and a jobsPerGame slot is burned. The window is tiny.

4. **MINOR: a rare failure after the job is written leaves a job that never runs, and releases the lock twice.**
   - After `putJob`, `updateGame(... revisingJobId)` throws after 8 conflicts; the catch runs `releaseRevision` and the request returns 500.
   - The job stays "running" and is never launched. After 17 minutes, `failStaleJob` → `endRevisionJob` releases the same lock token again, so that bucket's counter goes to -1.
   - Effects: the creator sees nothing happen for 17 minutes, and the rest of that bucket rejects new locks (`n !== 1`). It is self-healing.

5. **MINOR: a published revision can also be refunded.**
   - The revision bias loops have no deadline check: `for (let tries = 0; tries < 6 …)` in run.ts and in direct.ts `proveDirect`, each running `checkBossFight` and a full confirming playtest (every story mission for an open world).
   - An open-world run could reach the 900 s worker timeout. Before publish this only wastes money; the game stays intact because the publish order is safe.
   - If the worker dies after `publishVersion` and before `endRevisionJob`, the stale check ends the job with `refund: true` (`revise/active.ts` failStaleJob). The edit is published and also given back. This is bounded by jobsPerGame.

6. **MINOR: no per-address cap on revisions.**
   - reviseGame has no `takeIpSlot` or other per-address limit, and no `assertAccessCode`.
   - One person holding many edit tokens can spend 8 revisions a day per game. Only the global `dailySpendCapUsd` stops it, and reaching that cap blocks game creation for everyone.

7. **MINOR: a controls save trusts the raw `revisingJobId`.**
   - `controls/save.ts`: `if (game.revisingJobId) throw conflict(REVISING_MESSAGE)` reads the field directly instead of calling `activeRevision`.
   - If `clearRevising` failed (it logs and swallows), controls saves answer 409 until something clears the field. Only `getGame` with the token clears it, and only when `config.revisions` is on.
   - With `REVISIONS=0` such a game can never save its controls again.

8. **MINOR: peaceFix does not turn enemy drops into chests.**
   - In `pipeline/src/stages/promises.ts` peaceFix, only boss drops with `chance >= 0.5` become chests. Enemy `drops` are not converted, and the player's weapon becomes kind none.
   - A collect stage that needs an item only enemies drop then cannot be done in a top-view game.
   - The repaired game is still verified (repair.ts runs `verifyStatic` after `peace.apply`, then bots, then `coreFailures`), so an unwinnable game does not ship; the job fails instead.
   - What was removed is reported (`promiseNotes`/`peaceNote`).

9. **MINOR: the edit token is accepted in the query string.**
   - `presentedToken` in `handler.ts` accepts `url.searchParams.get("editToken")` on every route.
   - The web app never uses it (header and body only), but a token sent that way would land in access logs.

**Checked and found sound**
- **Token check:** sha256 of the token compared with `timingSafeEqual`, length capped (`server/src/util.ts`). Every mutating route checks it: revise, controls, publish, approve (`handler.ts`).
- **No leaks:** `publicJob` strips `editTokenHash`, ip, lock and controls, and returns the token only to someone who presented it. `revisions` (prompts and history) are returned only to the token holder. The gallery uses `publicGame(g)` without them. No route returns a build record. Responses are `no-store` (`http.ts`).
- **Limit of three:** the per-game revision lock plus atomic counters, re-checked under the lock (`n > perGame`). The refund is exactly-once through the `revend#` claim (`revise/end.ts`). Attempts per day are counted before the content check and never refunded.
- **In-place safety:** the content-addressed bundle is written first, then a record write conditioned on `rev` (`publish.ts`, `storage/aws.ts`). A revision publishes only onto `expectedVersion`; otherwise it is superseded and refunded. Job writes are conditioned on "running", so a dead job is never revived.
- **Saves:** they are keyed by a spec hash that leaves out controls (`runtime/src/player/saves.ts`), so a content change invalidates them and a controls-only save keeps them. `contentVersion` is kept for controls saves.
- **Proof:** the section path runs the full verify-and-repair, `acceptRevision` (which requires `report.ok` and a bot win, and rejects last-resort repair steps), `checkBossFight` and a confirming playtest. The direct path runs static checks for anything newly blocking, a full verify when balance changes, the human check per boss and the confirming playtest. No path skips proof.
- **Content:** the revision prompt goes through `checkText` (the intake check). `limitHits` runs before and after. The content review runs for mature games. A provider refusal becomes the "refused" outcome with no retry or rewording (triage.ts, edit.ts, direct.ts; `isRetryable` excludes `RefusalError`).
- **Mature gating:** content is written plainly only when the game is already mature (`input.mature`, `markMature` no-op otherwise). The record's mature flag is passed only if `fresh.mature` (`jobs/revise.ts`).
- **Controls validation:** a strict zod shape with an 8,000-character cap, a closed `KEY_RE` and pad list, reserved inputs, and checks for conflicts, unbound required actions and duplicates (`spec/src/controls.ts`). The runtime layers go through `fitControls`. No `innerHTML` anywhere, and labels come from a fixed table.
- **Controls saves:** limited to 20 per game per day, with stale-writer protection through `expectedVersion`.
- **Lambda safety:** the worker never throws; `MaximumRetryAttempts: 0`. Request bodies are capped at 16 KB; revision prompts at 400 characters.

### Part b

## Review of anonymous play telemetry: f6758bc6 to 5f7e558c

I read everything at 5f7e558c and ran nothing. Each finding below was traced through the route, `sanitizeBatch`, `foldBatch`, the summary, and the lessons and calibration code.

### Findings

**1. MAJOR: one session can repeat its "first time" events in every later batch, so one address can set a game's medians. M1 is only partly fixed.**
- `closed.ts` `capEvents` keeps one `begin`, one `end`, and one first reach or first finish per stage (`stage`/`stage_done` with `n<=1`) **per batch**. First reaches and finishes do not count against `BATCH_CAPS`.
- The route's later-batch path (`server/src/telemetry.ts`, the `else` branch) only checks that the session's first batch was accepted (the `telok#` mark). It does not check `seq` for repeats or order.
- So one accepted session can send up to the per-sender cap of 3,000 batches a day (or 6,000 per game). Each batch can carry up to 240 `stage_done` events with `n:1` and any `dt` up to 10,800 s.
- `acc.ts` `foldEvent` adds every one: `s.done++`, `histAdd(s.dt, ev.dt)`, `s.reach++`, and `again` and `boss` events the same way.
- `endsOf` (`summary.ts:132`) caps wins and losses at the sessions that began, and `finished = min(done, reach)` caps finishes at reaches. Nothing caps stage-time histograms, reaches, falls, stuck, help or heat cells.
- The test that is meant to prove this cannot happen (`hostile.test.ts:447`, "the lead's case") gives the hostile sender one honest-shaped batch per session, so it misses this. The claim in `docs/TELEMETRY.md:38` that one sender is at most 2 of 6 plays and the median stays honest is false: medians are taken over finishes, not sessions.
- A single address can reach the people floor without forging anything. `newSender` is per UTC day (`telses#…[sender,g,day,kind]`), so the same IP on 5 days counts as 5 people and 10 sessions, which is `humanOk`. Do that on 3 games and their lessons and `calibration.json` rows become "ok". With finding 3, all of this takes one day.
- What bounds the damage:
  - `HUMAN_CALIBRATION.maxShift` is 1.5 (`spec/tuning.ts:284`), so each human-profile parameter moves by at most 1.5 times.
  - Lessons are template sentences.
  - The people index only nudges reference ranking by ±0.04 (`similarity.ts:203`).
- Even so, the data folds into committed accumulators, and nothing can take it back out once the raw batches expire after 90 days. The daily cron (`telemetry-export.yml:9`) folds automatically from 05:17 UTC on 2026-12-15.
- Fix:
  - In the route, refuse a repeated `seq` per session with a keyed per-(session, seq) mark.
  - In the export, deduplicate first reaches, finishes, boss attempts and `again` events per session id within raw data before folding. The session id can be used for this and never written out.
  - Hold the export until this is in.

**2. MAJOR: M2 is still open as designed, so the people floors stop no determined caller.**
- `http.ts:75-79` uses the leftmost `X-Forwarded-For`, and `infra/stack.yaml:77-79` sets `TrustForwardedFor` to "true" by default.
- One script that sets a new `X-Forwarded-For` per request gets `newSender:true` on every session, up to 300 sessions per game per day (`config.ts:171`).
- Together with finding 1, that gives "ok" games and lessons in one day. This is acknowledged in the docs and the ruling. The shared secret between the site and the API is still owed.

**3. MINOR: per-game counters are spent before the per-sender checks, so one address can blank a game's telemetry for a day.**
- In `telemetry.ts` step 4, `telg#<g>#<day>#h` (the game's sessions) is incremented before the repeat-session check and before the per-sender session cap (step 5).
- Scenario: 300 first batches with fresh session ids from one honest IP, well inside its 3,000-a-day cap. Every real session of that game is then answered 204 and dropped for the rest of the UTC day.
- The same applies to `telg…#b`, which later batches with made-up session ids also use up.
- The global cap `telall` (20,000, which answers 429 and stops every collector, `transport.ts:51`) can be exhausted by forged senders.
- Players are never affected, only the data.

**4. MINOR: if the push fails, the held-back history of newly promoted games is lost.**
- The script writes the pending store and the live copy before the commit step. For a game promoted on this run (not read from a file), `export.ts` calls `pending.remove(game)`.
- If `git push` then fails (`telemetry-export.yml` commit step), the next run starts from the old `state.json`, finds no file and no pending entry, and loses everything that was folded before the old cursor.
- Production also serves the live copy built from data that never reached the repository.

**5. MINOR: m2's script-level guard was never added.**
- `scripts/telemetry-export.ts` always writes the pending store and calls `storeLive`; there is no environment flag for the main run.
- `workflow_dispatch` (`telemetry-export.yml:11`) can be run on any branch with production credentials, and that branch's `telemetry/` then overwrites production's private state.

**6. MINOR: m9 is not fixed, and the millisecond key is now committed.**
- `storage/types.ts:86` keeps arrival time to the millisecond in the raw key.
- That key is the cursor written to `telemetry/state.json` and to every game file's `cursor`.
- The repository is private, and the key is not linked to any person or address.

**7. MINOR: the salt in the table still lets someone who can read the table link addresses to games (m4 is partly fixed).**
- With the day's `telsalt#` item, the IPv4 space can be hashed into `tel#<hash>` names. For a known IP and any game id, `keyedHash(salt,[sender,g,day,kind])` then finds its `telses#` counter.
- This lasts about two days. It was ruled acceptable for now and is documented.

**8. MINOR (UNCONFIRMED): unbounded refused requests.**
- Each schema-valid request writes at least one counter. A made-up game id costs a `getGame` read every 60 s per id.
- Lambda has no reserved concurrency, so only the function URL's rate limits this. It is documented in `OPERATIONS.md:175`.
- I did not check whether a telemetry flood shares concurrency with job routes and slows game generation.

### Checked and found sound
- **Closed set** (`closed.ts:228-313`): quest and stage ids, areas, bosses and causes are checked against the stored bundle's spec at export. Kinds, main, mission kind, kind and difficulty are rewritten from the spec. `by` falls back to "unknown" outside the closed set. `acts` and `rebound` are filtered to `TELEMETRY_ACTIONS`. Build id and session id are dropped. Grid shape comes from `gridShape` of the real area, and points are clamped.
- **No client string reaches a committed file:** `acc.ts` `foldBatch` never reads `batch.s`. Game ids are regex-validated before any path.
- **Prompts:** lesson text comes from templates (`lessons.ts:40-110`) and is filtered again in `pipeline/src/lessons.ts` and `data.ts` `lessonsFor`. Calibration is clamped in `verify/.../calibrate.ts`. The index only adjusts ranking.
- **Logs:** the route logs only the error name and message. Export annotations carry counts and validated ids.
- **Consent:** DNT, GPC and the stored "off" are checked before a collector exists (`consent.ts`, `collector.ts:72`). The pause-menu switch is `TelemetryRow.tsx`. The session id lives in memory only. No edit token or creator data is sent.
- **Fail-open:** collector calls are guarded and the transport is fire-and-forget. A timer flush runs outside the frame loop, and the recorder only reads `sim.state` after `sim.step` (`controller.ts:378-382`).
- **Workflow:** it commits only `telemetry/**` with `[skip ci]`, and a `GITHUB_TOKEN` push triggers no deploy. The concurrency group is set. Malformed raw docs are skipped (`aws.ts` `parseDoc`).
- **Storage errors** fail the run before the cursor moves (`telemetryExport.ts:61-95`).

### Code-review-3 items
| Item | Status | Evidence |
|---|---|---|
| M1 | Partly fixed | Per-batch caps in `closed.ts` `capEvents`; `began` counted only at seq 0 (`acc.ts:299`). Repeats across batches are open (finding 1). |
| M2 | Not fixed (ruled to wait for the owner) | `http.ts:76-79`; caps added (`config.ts:168-174`); docs corrected (`OPERATIONS.md:175`) |
| M3 | Fixed | `closed.ts` grid shape from `gridShape`; `pointIn` clamping; `MAX_HOT_CELLS`/`MAX_GUIDE_CELLS` (`acc.ts:38-39`) |
| m1 | Fixed | `util.ts:105` `dict()` is `Object.create(null)`; `getOwn`; `loadAcc` uses `rehome` |
| m2 | Partly fixed | Push trigger limited to main (`telemetry-export.yml:12-17`); no script flag, and dispatch works from any branch (finding 5) |
| m3 | Fixed | `PlayClient.tsx:104` reads `h?.telemetry` |
| m4 | Partly fixed | Counter names hashed (`telemetry.ts` `keyedHash`); salt still in the table (finding 7) |
| m5 | Fixed | `telemetryExport.ts:61-67` throws on storage errors |
| m6 | Not fixed | `recorder.ts:273` unchanged; no `missions` section in `summary.ts` |
| m7 | Fixed (docs) | `docs/TELEMETRY.md:21` |
| m8 | Fixed (docs) | `transport.ts:5-7`; `OPERATIONS.md:163` |
| m9 | Not fixed | `storage/types.ts:86` (millisecond key, now also committed) |

**Verdict:** the privacy rule holds. No client string reaches a file, a prompt or a log line. Shipping the collector is safe, but the daily export should stay off until finding 1 is fixed, because it would fold poisoned data into committed accumulators that cannot be cleaned later.

### Part c

Review of the sim slice, f6758bc6 to 5f7e558c. Every path below was read at 5f7e558c. Nothing was run.

**Findings**

1. **MAJOR (close to BLOCKER): the guide and the bot point at burnt wrecks that can no longer be damaged.**
   - At BASE, `explode()` set `v.alive = false`. Now `husk()` (collide.ts ~174-202) leaves the wreck with `alive` true, the same `ref` and `hp=0`. It stays 20 s, or up to 45 s while the player can see it.
   - `describe.ts:208-211` (destroy planner) picks the nearest entity with `e.alive && !e.gone && vehicles.includes(e.ref)` and does not filter wrecking or wrecked.
   - A destroy stage counts at the moment burning starts (`objectives.ts:148`, on the `vehicle_wrecked` signal from `wreck()`).
   - Scenario: "Wreck 3 police cars". After the first, the nearest match is the wreck the player is standing beside. It counts as seen, so it stays up to 45 s, and the guide says "Wreck … (1 so far)" with the marker on it.
   - The bot follows the guide entity (`director.ts:42`, regex `^(Wreck|…)` → `smash`) and hits it. `damageVehicle` returns false on `wrecking(v)`, so there is no progress until the wreck is cleared.
   - The same stale-target problem: `trackedEntity` (`describe.ts:93,98`) for steal ("Get back in the X" at a wreck), and the jobs `liveEntity`/`lastVehicle` (`jobs.ts:238,386`).
   - Fix: skip `wrecking(e)` / `Flag.Wrecked` in these lookups.
   - Confirmed by reading `husk()` → `describe.destroy` → `director` → `damageVehicle`.

2. **MAJOR: a player who stops on a doorway in a vehicle and gets out is held outside, and the hint says otherwise.**
   - `logic/index.ts:384-390`: a driving player on a doorway gets the hint "Get out to go in. You cannot drive inside." and `exitGuard = true`.
   - The guard clears only when the player is off every exit rect (`:378-380`). If the exit spot is still on the door rect, getting out does nothing.
   - A person told "Get out to go in" gets out and is not taken in. The hint should say "Get out and walk through the door", or the guard should not be set on a driving crossing.
   - Bot: on a `feet` goal it gets out where it is (`bot.ts:1330`), then walks to the exit centre with `r=0` (`bot.ts:854`). Standing in the rect, it never steps off and back on.
   - Likely trigger: a drive stage whose destination landmark is a shop door, followed by "talk to the giver inside".
   - UNCONFIRMED:
     - whether `exitSpot` actually lands inside the rect in the stored city game;
     - whether this is your "no progress for 60s at the giver" symptom. The walk-in metric's cap is exactly 60 s (`giver.ts:15`). `walkIn` injects the player on foot beside the door, so finding 1 or this guard are the most likely sim-side causes. I could not prove which.

3. **MAJOR (UNCONFIRMED): the new quest rule changes how already-published games play.**
   - Old sim: `interactNpc` → `signal("interact")` → `questSignal` → `updateQuests` (`quests.ts:221-223`) passed a talk stage before the conversation ran. A model-written `advance_quest` then skipped the next stage (a defeat, say).
   - Recorded bot runs of stored games relied on that skip. Now those stages must be played, as must conversations that used two `advance_quest`s to pass two stages.
   - The old solver ran the dialogue before `completeAt`, so it never skipped. Those stages were proven statically but never played by a bot.
   - Suggestion: re-run the solver and the bot over the stored games before deploy.
   - Related (pipeline): `dropSpentAdvances` removes any `advance_quest` for quest Q in the conversation of an NPC named by any talk stage of Q, whatever the stage index. With stages [collect letter, talk Ode], Ode's advance on stage 0 was the only source and gets removed. The solver should then fail the job rather than ship it.

4. **MINOR: a player's own car that a blast finishes off gives only 1.2 s to escape, down from 3 s.**
   - `VEHICLE.chainDelay` 1.2; `damageVehicle` with `cause === "blast"`.
   - `explode()` force-exits the player and then hurts them (they are no longer Driving) if within R+0.3 = 2.8 tiles, which includes the spot beside the car.
   - Chained blasts 1.2 s apart outlast `TOP.hurtInvuln` 0.8, so three nearby cars can do about 3 × 35%. Each blast is telegraphed for at least `FAIR.minTell`, so this is legal but harsh.
   - The `vehicle_burning` hint goes through `g.hint` and may show only once.

5. **MINOR (text): mounts burn, "blow" and leave a burnt wreck.**
   - `damageVehicle` has no mount exclusion.
   - `wreck()` says "Your mount is on fire! … get off before it blows." That contradicts `VEHICLE_WORDS.mount.wreck: ""` ("hurt, not wrecked") and the new fail text "was hurt too badly".

6. **MINOR (determinism, UNCONFIRMED impact): `thrustAt` uses `Math.pow`.**
   - `drive.ts:68`: `Math.pow(a, VEHICLE.thrustExp)` runs per tick for every driven vehicle, AI included. Engines are not required to return the same bits for `pow` as for `a*a`.
   - It only matters if browsers replay bot-verified input streams. With exponent 2, `a*a` is exact; cheap to fix.

7. **MINOR: jobs and steal fallbacks point at the wreck for the job's `outSeconds` or the wreck's lifetime** (see finding 1). The job still fails honestly.

**Checked and found sound**
- **(B) Off switches are identical to BASE:**
  - `aim.ts`: `softLock` returns `dir` first when `aimAssistDeg <= 0`, with no queries or RNG.
  - `boss/machine.ts`: every `e.dmg` write is guarded by `FEEL.bossCalm`.
  - `side.ts`: `nearWall` with reach 0.06 equals the old `e.wall` test (touchingWall is pure), and branch and assignments are unchanged.
  - `snapOntoLedge` returns false at `up <= 0` before any mutation (`world/collide.ts:191`).
  - `top.ts`: `knocked` = `hurtLock > playerHurtLock`, never true because `hurtLock` is only ever set to `playerHurtLock` (`damage.ts:138`).
  - `game.ts`: `TOP.dashCooldown` 0.7 equals the old literal.
- **(B) Games without `spec.open`:** destruction, doorway (needs `Flag.Driving`) and rideWords paths need vehicles, which exist only in open worlds. The dialogue rule and `handedInLater` do apply to regional games by design.
- **(A) Determinism:**
  - No `Math.random`, `Date.now` or `performance.now` added in sim.
  - Wreck eviction sort has an id tie-break (`collide.ts:200`).
  - New state (`ai.stg`, `cause`, `huskT`, `spin`, `chain`, `Flag.Wrecked` bit 23) lives in the entity's `ai` and `flags`.
  - Wrecks drop `uid`/`dv`, so saves never restore them.
- **(A) Old saves:** `damageStage` is derived; `stg` undefined is handled; `dialogue.at` is optional and its absence falls back to the old behaviour (except the PLAYED check).
- **(C) Fairness:**
  - The blast circle is telegraphed for the whole fuse (`wreck`).
  - A driving player is immune to the blast.
  - Thrown wrecks never ram-damage the player (`walkerContact`).
  - NPCs (givers, escorts) are not in the blast's victim list.
  - The ram announcement is unchanged.
- **(D) Wrecks:** at most `wreckCap` 10, cleared by `wreckLingerMax` 45 s at the latest, pushable at 0.6× mass, not enterable (`enterable` skips wrecking). No permanent road or door block.
- **(E) Solver vs sim:** `search.ts` `runConvo`/`talk` mirrors `dialogue.ts` (snapshot before talk and hand-in, same-stage check, PLAYED set, `start_dialogue` continues the same snapshot).
- **(F) Cost:** explosion queries are bounded; the wreck scan runs only per explosion; chains are fuse-delayed, not recursive; wrecks skip the parked fast-path but there are at most 10.
- **(G) Boundaries:** no DOM or renderer imports in sim; no new `sin`, `pow` or `**` in `packages/worldgen/src/open`.
- **(H) Text:** the new ride-word lines ("Get off to go in. You cannot ride inside.", "You can only ride mounts you own.") are plain, with no franchise names. The exceptions are the misleading lines in findings 2 and 5.

### Part f

## Review of the VISUALS branch at `de861152` (diff from `f9133aa0`)

I found no blockers: nothing throws, nothing draws an invisible vehicle, and old games get a wreck that keeps its heading. I found two major problems and six minor ones. I read everything with `git show`/`git grep` at the commit and ran no tests.

### Findings

**1. MAJOR (A, H, G): a mount (horse) that blows up is still drawn alive in 3D, and the visual plan never lists it.**
- **Sim side:** the sim does not treat mounts differently. `damageVehicle` (`sim/open/vehicles/collide.ts:46-58`) runs `wreck()` → `explode()` → `husk()` for any `kind === "vehicle"`. `husk()` sets `Flag.Wrecked` and `anim "dead"` (lines 179-196). `missions/fails.ts:86` even talks about a mount being "wrecked/hurt".
- **3D renderer:** `render3d/open/vehicles.ts:379` has `const stage = mount ? "intact" : vehicleStage(e);`. A burning mount therefore shows no flames or char. On the explosion, `blastAt(x, y, id)` finds it by id (`fx.ts:387`) and throws metal car debris (`vehicleBlast`). Afterwards the husk is drawn as an intact, still-bobbing horse (line 443: the bob is `abs(sin(time*…))`, so it never stops) for the whole husk linger time.
- **2D renderer:** it has no mount exception (`wreck2d.ts:84` `vehLook` → `vehicleStage`), so the two renderers disagree.
- **Plan:** `verify/visuals/reach.ts:132` filters vehicles through `WRECK_CLASS_OF`, which has no `mount` entry. The plan reports no reachable state for mounts, not even "missing".
- **Scenario:** in a fantasy world, enemies kill the player's horse. In 3D it explodes into metal chunks and keeps standing.
- I confirmed this by tracing collide.ts → `damageStage` → `vehicles.ts` `draw()` and `blastAt`.

**2. MAJOR (G): `matched` is claimed for effect art that no renderer draws.**
- `assets/states.ts:62-67` resolves every reached `fx:*` slot from the library. The library has `fx_smoke_seq`, `fx_fire_loop`, `fx_water_blast`, `fx_debris_wood` and `fx_debris_stone`.
- `visuals/plan.ts:65` then returns `matched` for any resolved `#state` or `fx:` key (`return item(made ? "generated" : "matched", key)`).
- But the runtime reads only `fx:explosion`, `fx:debris_metal` and `fx:scorch` (`render2d/open/index.ts:164`, the `OpenWorld3D` preload list, `fxArt.ts:77-96`). Your own log says "painted fire and smoke flipbooks … procedural stays".
- **Result:** `vehicle.smoking` (via `fx:smoke`), `vehicle.burning` (`fx:fire`), a boat's explode (`fx:water_blast`), `block.mined` and `object.broken` (wood/stone debris) are reported `matched` but drawn by the procedural stand-in.
- It is worse for regional games: `fx:explosion` is used only by the open-world 3D/2D layers. A regional game with bombs reports `world.explosion` as `matched` while the regional renderers draw procedural effects.
- So the job's numbers (and stream A's metric) do not match what the runtime draws. Two separate implementations decide "covered" and they disagree.

**3. MINOR (D, the exact complaint, a narrower case): the fixed-view "rotated" wreck can still appear.**
- In `wreckPlan.ts:149-153` and `vehicles.ts:435`, a vehicle without directional art (drawn as the low-poly model, or its sheet failed to load and was marked failed) whose bundle has the legacy `vehicle:_wreck_car` takes source `"single"`.
- It is drawn as one fixed view: `flip: !burnt && …`, so it never flips and ignores the heading. The 2D renderer does the same with `upright` (`render2d/open/vehicles.ts:268-279`).
- The charred low-poly model, which keeps the heading, would be the better choice.
- Heat Run itself is fine: all six vehicles have `dir` and `top`, so they take the derived path. I checked the fixture bundle.

**4. MINOR (H): explosions of other elements show an orange fuel fireball.**
- `render3d/fx.ts:253-256`: when `fx:explosion` art is loaded, `fireball()` plays the flipbook and ignores `color`.
- `explosion()` (line 343) calls it for ice, poison and other element blasts.
- In an open world with the art, a poison lobber's blast shows an orange fuel fireball.

**5. MINOR (H, first person; not checked in a browser): close effects fade out for every particle.**
- `render3d/particles.ts:67,83`: `vNear = smoothstep(0.4, 2.2, -mvPosition.z)` multiplies the alpha of every particle, not only smoke.
- In the open-world first-person camera, hit sparks on an enemy at melee range (about 1 to 1.2 tiles) drop to roughly 26–41% alpha.
- It is in the shared particle shader, so it also applies wherever else first person is used.

**6. MINOR (B): the dollar cap can be overshot, and spend is recorded only after the call.**
- `AssetJob.canGenerate` checks `meter.usd + 0.06 <= maxUsd`, but the router (`router.ts:345-356`) records spend only after a call ends.
- `startStateImages` (`act.ts:88-91, 100-102`) and `makeStateImages` take several images in a synchronous loop before any of them lands, so `MAX_USD_PER_GAME` can be exceeded by everything in flight.
- The count cap (`MAX_IMAGES_PER_GAME`, clamped to 12, default 4) does hold, so a plan cannot request dozens of images.
- A failed call is recorded at $0 even if the provider bills it.
- The price of an edit's input image is assumed, not measured (`prices.ts` `imageIn`).

**7. MINOR (C): state images are not checked before use.**
- `composeAtlas` (`stateImages.ts:189-211`) only trims and fits. There is no check for a transparent background, an empty result or a matching silhouette. Your notes record that one edit grew limbs on a legless jar.
- An opaque response would ship as a box with its background in the hurt pose. Base sprites have the same gap, which predates this branch.
- The input image is always sent labelled `image/webp`, but `generateOne` can store PNG (`resolve.ts` ext check). If the provider rejects the mismatch, the image is dropped cleanly as `failed`.

**8. MINOR (F): one-time hitch and stale textures.**
- The derived wreck is baked synchronously on the main thread (a `getImageData` and per-pixel hash loop over the whole sheet, about 0.6 MP) at the moment a car starts burning. That is a likely frame hitch on phones, once per vehicle asset.
- After `TexBridge` clears its caches (`textures.ts`, on an area change), a `Car` still holds `burnt.frames` pointing at disposed textures, because `burntCheck = Infinity` and nothing recomputes them. Three.js re-uploads such a texture on its next use, and it is never disposed again.
- `packages/pipeline/scripts/_tmp_fx.ts` is a leftover temporary script that was committed.

### Checked and found sound
- **A:** `spec/visuals.ts` `vehicleVisualState`/`VEHICLE_VISUAL` are deprecated aliases of `damageStage`/`VEHICLE.stage` and nothing reads them. `wreckPlan.vehicleStage` delegates to `damageStage`; its extra `anim === "dead"` case only covers pre-husk saves. The 2D stage logic (`wreck2d.ts:84`) and the audio sputter (`audio/open/loops.ts`) use the same function.
- **B:** the state-image prompt is fixed text plus `STYLE_BIBLE`. Refusals are never retried (`retryOnce`/`isRetryable` skip 4xx and `RefusalError`). Failed slots are never asked for again (`failedSprites`, the early `ready` reuse). With `PIPELINE_STATE_IMAGES` off, no model call is made. Job cost is re-read after `actOnPlan` (`run.ts` `ready()`).
- **C:** no creator text reaches the state-image prompt.
- **D:** an old bundle without the new slots gets procedural effects (`lib.has` gates every new key) and a derived char that keeps the heading in both open renderers. It does not throw and the vehicle is never invisible.
- **E:** no `@gen/runtime` import in sim or spec, no `Math.random` or clock reads in sim or spec, and I found no renderer writing to entity state.
- **F:** particle caps (`particles.ts` cap with shift), 2D debris and flipbook pools (`vehfx.ts:193,266`), scorch decal caps (`decals.ts`), full fire on the nearest 4 vehicles only (`fullFxSet`), the sim's husk cap (`VEHICLE.wreckCap`), and a failed library load is remembered and not retried (`library.ts` `failed`).
- **G:** a missing state ships with a `visual.state_uncovered` issue (`plan.ts reconcileVisualIssues`), and a directional class wreck is counted only when it really is directional (`isDirectionalWreck`).
- **Explosions:** the explosion and `destruct` events of the same tick are de-duplicated in 3D (`fx.ts` `claimed`/`remember`) and in 2D (`vehfx.ts` `BlastClaims`).
- **Stand-in counted as matched:** I found no case of a stand-in being counted as matched, apart from finding 2.

### Part d

Review of a79490b2..30accc67, read from git only, at 30accc67.

FINDINGS, MOST SEVERE FIRST

1. MAJOR: the protected-names list is weaker for 15 real titles. CONFIRMED.
packages/design/src/names.ts:134-150 (COMMON_PHRASE_NAMES), 185 (these names are taken out of the case-sensitive matchers), 201-210 (standsAlone).
- The 15 titles are the keys of `COMMON_PHRASE_NAMES` in that file.
- They now count only when they stand alone. A capitalised word straight after them, or before them (other than The/A/An/Play/Like/In/From/Of), exempts them. None of them is also in PROTECTED_NAMES (the one at line 15 is a comment).
- Scenario: a real sequel's title (one of the fifteen followed by one more capitalised word), or one of them inside a longer place name, passes `findProtectedNames` and `renameProtected` (packages/pipeline/src/protected.ts:60-63) and can ship.
- This breaks the CLAUDE.md rule "No existing intellectual property in game text". Only one name of round A (#107) needed the exemption. Most of the 15 are distinctive titles, not ordinary phrases.

2. MAJOR: "I am alone" detection fires on common prompts, and its line is sent to the brief as a binding choice. CONFIRMED by reading the code; not run.
packages/pipeline/src/stages/solitary.ts:10 (ALONE regex), stages/intake.ts:113, run.ts:143-147, compile/compile.ts:1005.
- The regex matches "on my own" and "by myself" ("a game I can play on my own"), and "the only person"/"the last human" ("I'm the only person who can save the kingdom").
- When it fires:
  - SOLITARY_PREFERENCE is added to `preferences`. preferencesBlock (prompts/preferences.ts:40) renders it under "The creator chose these on the design sheet; they are binding". It tells the brief model: no companions, allies, rivals, shopkeepers or crowds.
  - Compile adds a manual checklist line.
- The creator never sees or confirms any of this on the sheet. An ordinary RPG prompt loses its cast.
- This is a prompt change on the default models' path, triggered only by prompt words. The identity test ("a test game") does not cover it.

3. MAJOR (still present; the code is unchanged in this range): `dropSpentAdvances` removes advances that do work. CONFIRMED.
- packages/verify/src/spent.ts:30-46 flags any advance_quest Q in the conversation of an NPC named by ANY talk stage of Q, whatever the stage index. packages/pipeline/src/compile/spent.ts:11-19 deletes it.
- The sim does run such an advance when it fires on the stage that was current when the conversation opened, if that stage is not a played one (packages/sim/src/logic/dialogue.ts:118-130; PLAYED = defeat/survive/defend/clear).
- With stages [collect letter, talk Ode], Ode's advance passes stage 0. Compile deletes it, and the warning text ("the engine ignores this action") is false.
- The only test (packages/pipeline/src/compile/spent.test.ts) covers just the case where the talk stage is stage 0.
- Outcome:
  - If the letter has no other source: the solver reports quest.stage_unreachable (an error) and the ladder cuts or fails the job honestly.
  - If it has a source: the game ships with Ode's line ("here it is") no longer doing anything, and the player must find the letter.
- The creator is not told: compile repairs are not in `creatorChanges`, which diffs against `built.spec` (repair.ts:216, 834).

4. MAJOR (published games, not behind a new field): already-published arena games change how they play. CONFIRMED for the code path; I could not check the stored games.
- packages/worldgen/src/top/arena.ts:108-116 marks the boss spawn dormant when all of these hold:
  - layout is top_arena;
  - region.boss and region.waves are set, and region.enemies is not empty;
  - the waves beat comes before the boss beat.
- Every one of those fields already exists, so any published game that meets this changes on its next load. The boss is absent during the waves and spawns when the last wave is cleared (packages/sim/src/logic/waves.ts:63-64; area.ts:73 on later visits).
- No RNG draws were added, so geometry is unchanged. What changes is when the boss enters and whether it fights alongside the waves.
- New risk for such a game: the last wave only ends when every spawned enemy is dead (waves.ts:56-68). Before, a game won by "defeat the boss" could be won with a stray wave enemy still alive (stuck, or a turret, which never hunts: waves.ts:86). Now the boss never appears and the game soft-locks. UNCONFIRMED whether any stored game has such an enemy.
- The claim that only one stored game is affected (pumpkin-watch) cannot be checked from the repo, because stored games live outside it. Only the docs/study bundles are present: pumpkin-watch matches the condition; sky-shepherd is also top_arena but I did not check its beat order.

5. MINOR: a held boss can hit the player on the frame it appears, with no tell. CONFIRMED by reading.
- spawnBoss sets e.dmg = contact and no spawnT (boss/machine.ts:52-56). The boss spawns in logicTick, after contactDamage, at waves.ts:64.
- On the next tick, updateBoss moves it from dormant to intro, but dmg is only zeroed inside the "intro" case on the tick after that (machine.ts:168-183). contactDamage (combat/damage.ts:215-245) runs between the two.
- If the player stands on the boss's spawn point when the last wave dies (likely, since the waves are fought in the same arena), they take contact damage and knockback without a telegraph. That breaks the "nothing hostile appears on top of the player" floor.
- Fix: give the woken boss spawnT, or zero dmg in startFight.

6. MINOR: the story-door gate (#66) can lock a door behind itself. CONFIRMED in compile and solver; whether the ladder recovers is UNCONFIRMED.
- packages/pipeline/src/compile/storydoors.ts:12-23 gates every door that any rule, stage `then` or conversation `open`s.
- When the `open` is fired by interacting with that same door (a rule on interact, or a stage whose objective is to use the door), the door can no longer be used: canUse needs no gate (sim/objects/index.ts:207), and the solver also needs the gate open (solver/search.ts:216-221). So the flag is never set.
- The job then depends on the ladder's open_here removing the gate again. Its creator line would describe a flag gate the creator never wrote.

7. MINOR: chests with no item are now a blocking error, with no code fix in the ladder. Whether any rung removes such chests is UNCONFIRMED.
- packages/verify/src/codes.ts:52 makes object.chest_empty severity "error" for a chest with neither item nor flag; fixes.ts:31 counts it as blocking.
- `pruneDangling` blanks objects[i].item when an item is cut (compile/prune.ts, else-branch near line 85). A ladder step that removes an item can therefore create this error itself.
- A decorative empty chest that used to ship harmlessly now fails the job unless the model rounds fix it.

8. MINOR: the #108 rule can make the last survive stage demand waves from every wave region. CONFIRMED in code.
- packages/pipeline/src/compile/waves.ts:52-56 gives the main quest's last survive stage all waves left across EVERY wave region (the pool sums all regions).
- In a game with waves in two regions, "Survive N waves" in one region then needs the other region's waves too. The sim only ends the stage early once no waves remain anywhere (sim/logic/quests.ts:96-100).
- If the second region is reached only after this quest step, the stage stalls. The bots would catch it, so the job ladders or fails rather than shipping, but it is a regression for multi-region wave games.

9. MINOR: the deciding-choice repair (pre-existing, unchanged here) can turn a flavour or mercy choice into a loss, and the creator is not told. CONFIRMED.
- packages/pipeline/src/compile/deciding.ts:19: the BAD regex includes "escape", "slips", "innocent", "false" and "lost".
- On the winning quest's choice stage whose outcome flags nothing reads, "Let the fox escape" or "Declare him innocent" become lose options, with only a partial guard when the win text names someone.
- It never leaves every option losing: decide() returns null when all options are bad.
- Its change is a compile repair or a ladder fix note, not a `creatorChanges` line.

10. MINOR, text:
- noJump (pipeline/src/text/templates.ts:155) rewrites every "jump" in dialogue, signs, hints and barks of a top-view game without vault. Names get corrupted ("Jumping Jack" becomes "Dodging Jack", "Jump Boots" becomes "Dodge Boots"), and "Jump over the pit" becomes "Dodge over the pit", which is wrong if a roll cannot cross pits.
- questTitleTemplate (templates.ts:98-100) cuts at the first " in/at/on ", so "Bring the Letter in a Bottle to Ode" becomes "Bring the Letter", which misnames the item.
- Cut quests' titles are now counted as stale names (verify/src/text.ts:633). An ordinary imperative title ("Talk to Ode") makes the text pass drop any sentence containing it.

11. INFO, published-game text:
- packages/sim/src/guide/names.ts:19-20 (bossIsPerson) and packages/spec/src/words.ts (ROLES/roleOwned, new PLACE_NOUNS and HONORIFICS, the plural-label rule) change the instructions the sim writes for every published game, open worlds included.
- These are text only; no mechanics change. Examples: "Defeat Victor Krall", "the Clock Face", "Relay Masts".

CHECKED AND FOUND SOUND

- Determinism (Q2): no Math.random, Date.now, performance.now or new RNG use in sim or worldgen.
  - The new loops go over arrays (area.spawns, b.spawns) in fixed order.
  - The worldgen change only sets `dormant` after placement, with no rng draws, so geometry is identical.
  - The wave code's existing g.rand is untouched.
- Waves and boss consistency: the worldgen condition (arena.ts:113) and the sim condition (waves.ts:40, waveRegions) both need waves and enemies, so a held boss is always woken.
  - Save and load: mem.objs.waves.done is persisted, and area.ts:73 respawns the boss.
  - inject.ts:82-88 only changes verify replays.
  - Guide targets handle dormant bosses (guide/places.ts:89-91).
  - verify's bossHeldForWaves (verify/src/waves.ts:184-190) matches the worldgen rule.
  - FAIR: projectile speed and boss recovery code are untouched; waves end before a held boss arrives, so there are no minion interactions.
- Default models' path (Q4), confirmed by reading 72808294 and the prompt code:
  - onboarding.ts:606-609 removes open_world from the structure options only when there is no family and recipe.view === "side". layoutAsked then becomes false, and camera, size and features are no longer asked (onboarding.ts:619-645).
  - designChoices (pipeline/src/authoring/axes.ts:420-445) turns each asked question into one answer line; regional games get no extra Camera/World size lines (axes.ts:461-467). So exactly three lines leave the side-view requests. top_lanternfox's hash is unchanged, which rules out other shared prompt changes, and the fe3a4937 prompt sentence is fully reverted (no diff under prompts/ except mature.ts).
  - Other changes that alter prompts outside the fixtures:
    - the open-world length answer now carries a new hint ("About thirty to forty-five minutes…", onboarding.ts:613; #117). It is deliberate, but no identity test covers open worlds.
    - the solitary line (finding 2).
    - mature keywords no longer treat "detective" as policing (prompts/mature.ts:68).
    - Top-view and "any"-view genres are unaffected, and open worlds still get their camera, size and features lines.
  - No raw balance numbers were added to prompts or schemas. The minutes in the length hint are length, not balance.
  - The new compile passes (wave treasure removal, last survive stage, fillEmptyChests, gateStoryDoors, clause clip, solitary checklist) can change a default game's compiled spec when triggered. The fixtures do not trigger them, and their spec hashes are unchanged.
- Contract (Q9): all spec changes are additive.
  - New: sentences.ts (splitSentences, firstSentence, endsCutOff, clipText), bossIsPerson, an optional second parameter on bossInSentence, PACE in tuning.ts, and an export in index.ts.
  - No existing field was renamed or removed, and no existing tuning number changed.
  - OPEN_LENGTH_MINUTES moved to @gen/design with the same values and is re-exported from axes.ts.
- Ladder (Q6):
  - open_here (pipeline/src/stages/locks.ts:25-52) is strictly narrower than the existing openFix and comes before it, so it adds no new way to skip quests. Like openFix it opens flag and quest gates too, including compile's story-door gates.
  - Creator lines are written for opened ways and doors (changes-lost.ts:119-150) and for cut keys (changes.ts:35-39). Plate and push-block removals and leftover tidies only go to run notes and ladder fixes.
  - deadLocks never removes a key that a gate, quest, rule or condition still names.
  - pace (stages/pace.ts) only warns and adds one plain creator line, appended after the 12-line cap.
  - leftovers re-homes or removes only what this step left behind.
- Bot (Q7): the hold step reads st.wave.ids, which the HUD view also exposes, and hunts the nearest enemy. lineClear uses tile solidity. Hazard routing only changes path costs. None of it reads hidden timers or dodges perfectly, so it does not make the bot superhuman.
- Not checked: stored games outside the repo, the open-world acceptance run, and anything that needed running code.
