# Code review 3: play telemetry (stream H's hand-in `6c7d0965`)

2026-12-14, 08:50 to 08:56 UTC. An independent reader (a fresh agent with no part in the work) read the telemetry path on a fixed copy of the hand-in: the contract in `@gen/spec`, the route, the stores, the aggregator and export, the browser collector, the lessons that reach a prompt, and the export workflow. It was given one rule to test the code against: nothing a client sent may reach a committed file, a model prompt or a log line unless it is a member of a closed set the code knows, and nothing that identifies a person, a browser or an address is stored, exported or logged.

The lead checked the three major findings against the code before ruling (`closed.ts` passes `begin` through and `acc.ts` counts every one; `clientIp` takes the leftmost `X-Forwarded-For` entry with `TrustForwardedFor` on; grids are filtered by area id only and `addGrid` keeps the smaller shape). All three hold.

## Rulings

Owner is stream H unless a row says otherwise. "Before the first real export" means: on `main` before any export run folds batches from real play. The lead holds `telemetry/export-request` until then, and the daily run at 05:17 UTC on 2026-12-15 is the hard deadline.

| # | Finding | Ruling | When |
|---|---|---|---|
| M1 | One batch can invent any number of sessions, wins and stage reaches, which beats every floor | Fix as proposed. `sanitizeBatch` keeps one `begin` (only in a batch with `seq` 0) and one `end` per batch and one first reach per stage per batch; `began` is counted only for `seq` 0; the route counts a session on any batch that carries a `begin`. A hostile test with the 240-`begin` batch. | Before the first real export; in Milestone 1 if tested by 09:45 UTC |
| M2 | A caller who posts straight to the function URL chooses its own address, so per-sender limits do not hold against it | Cannot be closed in this round: it needs a secret shared by the site and the API, which only the owner can set (a repository secret and a Vercel variable). Until then: (a) caps sized so the worst case costs cents a day: a lower daily cap on stored batches and a per-game daily cap on stored batches and sessions whatever the sender; (b) the docs' cost sentence corrected; (c) the limit stated plainly in the telemetry docs: distinct senders can be forged by a direct caller, so the people floors resist accident and casual misuse, not a determined caller; (d) what the pipeline takes from play data stays bounded (template sentences about vocabulary, clamped numbers) and visible as diffs of committed files. The lead reports the hardening to the owner when the round closes; it also covers the per-address job limits, which use the same `clientIp`. | Caps and docs: before the first real export |
| M3 | Grid shapes come from the client: one batch erases a game's heat map, and a game's file can grow without a useful bound | Fix as proposed. The grid shape per area comes from the closed set (the recorder's own rule applied to the bundle); grids of another shape are dropped; stuck coordinates are clamped to the area; distinct hot cells and guide entries per area are capped; a test holds a game file under a stated size for a hostile day. | Before the first real export |
| m1 | A spec id `constructor` crashes every export run | Fix: maps without a prototype or an own-property helper, including accumulators read back from files. Test with ids `constructor`, `toString` and `valueOf`. | Before the first real export |
| m2 | Export runs from the round's branches change production's private state | The lead restricted the workflow's push trigger to `main` in the merge. H: the export script writes the live copy and the pending store only when the workflow says it is the main run (an environment flag set there), so a local or branch run can never do it. | Trigger: done. Script flag: Milestone 2 |
| m3 | The off switch does not stop clients | Fix: the play page starts the collector only when health reports telemetry on. | Milestone 1 if small, else Milestone 2 |
| m4 | Counter names tie a sender hash to a game id while the day's salt sits in the same table | Fix with the sender follow-up: one hash over sender, game and day, and no game id in the counter's name. The salt stays in the table this round (the stack has no parameter for it); the limit is stated in the docs. | With the sender follow-up |
| m5 | A storage error loses that version's batches for good | Fix: only "not found" reads as no bundle; any other error fails the run before the cursor moves. Test. | Before the first real export |
| m6 | "Which missions fail" is only partly visible | Fix: the recorder remembers the last active stage of each quest, and the game summary gains a `missions` section (started, completed, failed and abandoned per mission and per stage). This is the owner's "what missions they get stuck on". | Milestone 2 at the latest |
| m7 | `auto` only catches honest automation | Docs: say it is a label for the team's own harness and for honest tools, not a filter. | Next hand-in |
| m8 | The beacon sends same-origin cookies | Docs and comment: the server ignores cookies and stores none; the claim "no cookies" is removed. | Next hand-in |
| m9 | Arrival time to the millisecond in the raw key | Whole minutes plus the random suffix (order inside a session comes from `seq`). | Milestone 2 |

Milestone 1 ships the route and the collector as merged. It ships no export of real play: the first one runs only after M1, M3, m1 and m5 are on `main`.

## The report (verbatim)

### Verdict

No client-sent string reaches a committed file or a model prompt. The closed-set gate in `closed.ts` holds. Every key and string value written under `telemetry/` is a spec id, a vocabulary id or a word the code writes, and the prompt path checks each lesson a second time. The weak part is integrity and abuse, not injection. One request can make up hundreds of "sessions", the per-sender limits can be dodged in production, and one batch can wipe a game's heat map or make its committed file grow without a useful bound. These are not confidentiality holes, but they defeat the floors the design depends on (the position privacy floor, the confidence floors and the lesson floors), so I would fix them before real data accumulates.

### Major

**M1. A single batch can make up any number of sessions, wins and stage reaches, which beats every floor, including the privacy floor for positions.**

- `closed.ts:124-125` passes `begin` through unchanged, and `closed.ts:168-169` does the same for `end`. Neither is limited per batch or tied to `seq`.
- `acc.ts:258-260` adds one to `began` for every `begin` event. `acc.ts:374-381` adds one to `won` or `lost` for every `end` event. `acc.ts:264` adds one to `reach` for every `stage` event with `n<=1`.
- The route's per-game session cap counts only batches with `seq === 0` (`server/src/telemetry.ts:131`), so a batch with `seq: 1` is never counted against it.
- Sessions, wins, the "past the first stage" share, `pastFirst`, `minSessionsForPositions` (`summary.ts:326`, `acc.ts:568`), confidence and the lesson floor all count `began` or `reach`. The lesson floor of 30 sessions is in fact 30 stage reaches (`aggregate/lessons.ts:198`).
- Input: one POST of about 5 kB for a real published game id and its current version, with `seq: 1` and 240 `begin` events.
- Effect: one request gives that game 240 "people's sessions" and never touches the session counter. A game with one or two real players passes the three-session floor, so their position grid and hotspots get committed, which is what the floor exists to prevent. The same trick on three public gallery games produces lessons marked "ok" with text the attacker chose from the templates, and those reach every design prompt.
- Smallest fix: in `sanitizeBatch`, keep at most one `begin` and one `end` per batch, and keep `begin` only when `seq === 0`. Count `began` only for batches with `seq === 0`. Keep at most one `stage` event with `n<=1` per stage per batch. In the route, count the per-game session cap on any batch that carries a `begin`.

**M2. The per-sender limits are void in production because the client sets its own address.**

- `infra/stack.yaml:77-84` sets `TrustForwardedFor` to `"true"` by default. The function URL is public (`AuthType: NONE`) and its address is committed in `infra/outputs.json`.
- `http.ts:75-80` takes the leftmost `X-Forwarded-For` entry. `server/src/telemetry.ts:119-122` hashes that value into the sender key.
- Input: POST straight to the function URL with a different `X-Forwarded-For` on each request. Every request is a new sender, so the per-sender caps never trigger.
- Effect: one client can use up the whole daily cap of 300,000 batches by itself; real players then get 429s and their collectors stop for the session (`transport.ts:44`). At 24 kB a batch the cap is about 7.2 million write units a day, roughly five to nine dollars a day, plus storage held for 90 days; `docs/OPERATIONS.md` says "well under a dollar", which is wrong for full-size batches. Each spoofed request with a made-up game id also forces a read.
- Smallest fix: use only the runtime's source address when the request did not come through the site's proxy, or require a shared secret header from the site before trusting `X-Forwarded-For`. Lower the daily cap until that is in place.

**M3. Grid shapes come from the client: one batch erases a game's heat map for good, and the committed accumulator can grow without a useful bound.**

- `closed.ts:201-202` keeps any grid whose area id is known. `cs`, `w` and `h` are not checked against the real area.
- `acc.ts:397-417` (`addGrid`) keeps the smallest shape and drops the others, and that rule also applies when merging stored accumulators.
- Input: a grid for a real area with cell size 1, width 1, height 1. After that, every honest grid for that area in that version is dropped, so the heat map shows a single cell.
- Growth: the cell maps are bounded only by the client's `w*h` (up to 512 by 512 per area per version). Stuck hotspot cells are keyed from tile coordinates in -8 to 4096 (`acc.ts:311-319`), and each cell has its own guide-cell map. All of this is committed inside `acc` in `games/<id>.json` (`summary.ts:395`).
- Effect: combined with M2, one game file can be pushed to tens of megabytes and beyond. Once a file is over GitHub's 100 MB limit, every daily push fails; the export state never moves forward on main while the private pending store and the live copy do.
- Smallest fix: in `sanitizeBatch`, take `cs`, `w` and `h` from the closed set and drop grids that do not match. Clamp stuck coordinates to the area's real size. Cap the number of distinct hot cells and guide entries per area.

### Minor

- **m1. A spec id of `constructor` crashes the whole export run.** The accumulator uses plain objects with `??=` lookups (`acc.ts:245`, `249`, `311`, and `inc()` for `fallBy` and `fallArea`); `spec.ts:31` allows `constructor` as an id. `acc.bosses["constructor"] ??= …` returns `Object`, then `.at[slot]++` throws, for every game and on every run, because the cursor never moves past that batch. No client string is needed, only a game whose spec has such an id.
- **m2. Export runs from feature branches change production's private state.** The workflow's push trigger includes two round branches, and those runs use the production credentials. Each run writes the shared pending store and the live copy that production prompts read, both built from that branch's `telemetry/` folder and `state.json`. A branch run that promotes a game writes the game file only on the branch and deletes the pending entry, so main loses the held-back plays.
- **m3. The off switch does not stop clients.** `config.ts:57-59` and `handler.ts:430` say health stops advertising telemetry "so collection stops without a client change", but `PlayClient.tsx:24,187` always passes the telemetry config and never reads `health.telemetry`. With `TELEMETRY=0` browsers keep posting every 30 s (answered 204) and the notice is still shown.
- **m4. The table holds enough to tie addresses to games for about two days.** The daily salt is stored in the same table (`aws.ts:341-363`), next to counters named with the sender hash and the game id. Without `TELEMETRY_SALT`, which the stack never sets, anyone who can read the table can hash every IPv4 address with the day's salt and recover which address played which game that day.
- **m5. A storage hiccup permanently loses that version's batches.** `publishedSpec` and `closedFromStorage` return null on any read error (`telemetryExport.ts:56`, `76`); the export then counts the batch as unknown and moves the cursor past it (`export.ts:322-338`).
- **m6. "Which missions fail" is only partly visible.** `recorder.ts:273` attaches the stage to a `mission` event only while the quest is still active, so abandoned and possibly failed quests carry no stage; the per-mission state counts exist only in the opaque accumulator, not in a readable section of the summary.
- **m7. The `auto` separation only catches honest automation.** It is set by the client (`navigator.webdriver`); a direct POST or a stealth headless browser counts as a person.
- **m8. Cookies do go with the beacon.** `transport.ts:5-6` says "No cookies"; true for the `fetch` path, but `navigator.sendBeacon` always sends same-origin cookies and the site's rewrite forwards them. The server ignores cookies, so nothing is stored; only the claim is wrong.
- **m9. Arrival time to the millisecond can be joined with edge logs.** Raw items keep the arrival time to the millisecond in the sort key (`types.ts:66`) for 90 days, which could be matched against edge logs that carry address and time.

### Checked and found sound

- **Contract.** Strict objects, an id pattern, enums and bounded numbers; the game id must match `^[a-z0-9]{8,32}$` (`spec/telemetry.ts:88-213`). File paths only take ids that already passed that pattern; days are checked before any path or query. No path traversal.
- **Closed set.** Quest and stage ids, kinds and difficulty are rewritten from the spec; fall causes are limited to a fixed list; actions are filtered to `TELEMETRY_ACTIONS`; the build id is dropped (`closed.ts:121-214`). Lookups use own-property checks and sets.
- **Accumulator.** No session id or build id is stored (`acc.ts:439-459`). Keys are escaped by `stableJson`; shares and ratios are clamped.
- **Prompt.** Lesson text comes from templates using vocabulary labels and numbers; it is filtered where it is written, again by `parseLessons` and again by `trustedLesson`; the block is capped at 6 lines and 1,600 characters. `loadRunLessons` never throws; with no data or `PIPELINE_TELEMETRY=0` the block is empty and `design.ts:35-36` returns the old context unchanged, so a run with no play data is byte-identical to before in the code path, not only in the test.
- **Logging.** The route logs only an error's name and message on a storage failure, never the body or the address. Raw data is never in the bucket; the local raw store sits outside `/api/files`.
- **Client.** Do Not Track, Global Privacy Control and the stored "off" are checked before a collector exists, and the pause-menu switch stops it. The session id lives in memory only. Drafts send nothing. The flush runs on a timer, not in the frame loop; the buffer is bounded and a session stops at 400 batches; the transport has no unhandled rejections and stops on 404, 410 or 429, or after three failures.
- **Export.** It writes only under its folder, state last; the pending store and each file's cursor stop a batch from being folded twice; batches younger than the settle window stop the walk.
- **Workflow.** Credentials are configured after the install. Annotation lines carry only counts, validated game ids and server-made keys.

### Where the author's map does not match the code

- Step 2: "per sender per game per day (sessions)" counts only `seq === 0` batches and is bypassed by `begin` events in later batches (M1); in production the sender is chosen by the client (M2).
- Step 4: "durations and counters are clamped" is true, but repeated `begin`, `end` and `stage` events are not limited (M1), and grid shapes are taken from the client (M3).
- Step 5: "automated sessions go to their own section" relies on the client declaring itself (m7).
- Step 8: "at least 30 sessions" for objective lessons is really 30 stage reaches (M1).
- `config.ts` and `handler.ts`: "collection stops without a client change" is false (m3).
- `transport.ts`: "No cookies" is false for the beacon (m8).
- `docs/OPERATIONS.md`: the counter keys are "not linkable" to events, but they tie an address hash to a game while the salt sits in the same table (m4); "well under a dollar" a day is wrong at the cap with full-size batches (M2).
