# Review: open-world stream K, head 40fe8ad2 (own changes: 734e9f70..40fe8ad2 -- packages)

I read the code only. I ran no tests, typechecks or browsers. All paths are at 40fe8ad2.

## Summary

I found no BLOCKER that I could prove. One MAJOR finding: many sim rule changes are not gated, and they change how already-published open worlds play. Their proof under the old rules no longer holds, and the stream's own replay shows a stored game's chained run now times out. The rest are MINOR or NOTE. Worldgen determinism holds: islands are gated on a new optional field, no banned Math is used, and the land golden hashes are unchanged. Spec changes are all additive. The ladder loop is bounded and it fails honestly.

## 1. Determinism and stored games

### worldgen/src (all gated or equivalent)
- islands.ts, gen.ts `island/skyGap`, index.ts `cutIslands/joinCarNetwork/mendRoadBites`: these run only when `isIslands(g)`, which is `spec.open.layout === "islands"`. That field is new and optional (spec.ts:787), so no stored spec has it. lots.ts:323 `g.island?.[…]` is undefined on land. finish.ts:89 and pois.ts `skyNear` are gated on `g.skyGap`. preview.ts is only a tool.
- pois.ts `specialDoors` was refactored onto `ways.ts specialDoorWays`. I checked it against the old loop and it is equivalent. The old code skipped `g.byId` (the top_open regions) and walked `g.districts` in spec order of top_open regions (`index.ts:48`, gen.ts:189). The new code skips `layout === "top_open"` and walks districts in spec order. The gate is still `into?.gate` only. No change for land worlds.
- seals.ts: only `export` was added to `chooseEdge`.
- Hygiene: the added worldgen/src/open code uses only `Math.sqrt/floor/ceil/min/max/abs/imul` and `+ - * /`. The only `**` is in islands.test.ts:276, a test file. No Math.random, Date or performance.now in sim or worldgen. check/islands.ts sits outside src/open, but it runs only in verify.
- Golden hashes:
  - The land world goldens (open.test.ts) are untouched.
  - islands.test.ts:41 changed a2e2b733 to 7b7da699 (commit 6e97bd61, "tight against vessels"). The reason is in the commit message but not in the comment beside the value. That is a NOTE. No published islands game can exist, because islands are not at the merge base.
  - sim/src/combat/look.test.ts:33 saltmarrow changed 4204001532 to 694517520. The comment says why (#76: to-do line text only, checked with the old todo.ts). That is fine.
  - verify q4_iron identity changed for Flag.Offering, with a comment. That is fine.

### sim/src — [MAJOR] ungated rule changes alter play of published open worlds
None of these is gated on anything an old spec lacks. They key only on `spec.open` and `quest.mission`, which every stored open world has. The only gate is on save records (`c.since`): a stage record from an old save keeps the old rule, but a fresh play of a published game gets the new rules. The look.test goldens replay a bare spec (`openSpec(id, true)` sets `s.quests = []`, core/test-helpers.ts:15), so they cover none of these changes.
- **Fresh collects** (fresh.ts, acts.ts:56 `markFresh`, the collect wrapper in `registerStageRule`, items.ts and economy.ts "gained" signal). A mission's collect of anything "spent" (currency, material, food, drops) now counts copies gained since the stage began, not copies held.
  - The stream's log, Milestone 3, shows the effect: stored make_minecraft (flesh-d, 9153) "Fire Up the Forge now really asks for its 8 Stone Picks", and the chained run times out.
  - The guard `renewable()` (fresh.ts:44) reads the spec only. It ignores whether the source can be reached (a creature or district-mix enemy only in a later sealed district) and drop odds (any `chance > 0`, fresh.ts:51). So a currency "Find the cash" collect becomes a grind for fresh money.
- **Races** (race.ts:152, tuning `MISSION.raceMinRoute`). Every stored race is lengthened to 240–560 tiles by reward tier, with waypoints and up to 6 laps. The timer follows the new road length (stages.ts `stageTimer`), so it should stay fair, but the race is not the one the bot proved.
- **Chase** (objectives.ts:113–121, ram.ts). A target vehicle now waits until the player arrives in a vehicle, and rams count. This is easier, but different.
- **Deliveries** (logic/quests.ts:263 `lastTaking`). Only the current stage takes hand-ins.
- **Escort arrival** (escort.ts:61–68). The player must be at the destination too.
- **clear spares a later-stage boss** (quests.ts `clearSpares`, district.ts).
- **Companion givers** (offers.ts:81 `giverAtPost`). A companion only offers at home or at the mission's district.
- **An arrest fails a law mission's stage** (arrest.ts, busted.ts:92/104).
- **Fair mission spawns** (spawns.ts). Placement changes, and the core `findSpot` RNG draws are no longer consumed. The stream's log says this "shifted the chained playthroughs" of stored games.
- **The ambient spawner prefers hunted kinds** (core/ambient.ts). RNG use is unchanged when no defeat stage is active. When one is active, it also allows one spawn over the cap.

Taken one by one, these are fixes for real defects, and most make stages more winnable. But each changes a game that was published as proven under the old rules. The only re-proof path is the opt-in `reverify`. The stream's replay gate covered 18–23 stored worlds and found at least one new chained timeout. I rate this MAJOR, not BLOCKER, because I found no published game proven unwinnable. The lead should decide whether to version-gate (for example, on a build stamp in the bundle) or to run reverify across published open worlds before release.

- Smaller sim changes I judge harmless for stored games:
  - Offering flag: it changes rendering only and is cleared on non-offering NPCs.
  - Sky: inert without the `terrain:*:sky` material, which only islands write.
  - kinds.ts `floats`: same reason.
  - The guide's `canWalk` (plan.ts:353) changes the guide text of regional games too. It is deterministic: cached on `Grid.ver`, and every direct `grid.tiles` writer calls `touch()` (objects/index.ts:75, survival/layer.ts).
  - tail.ts `unbox`: a stuck walker moves, which changes some tails.

## 2. Verification weakened?
- **`known` (verify/pipeline.ts:85–92).** It downgrades error to warn by an exact `code|path` key. Only `reverify` (rebalance.ts:180–181) uses it, and only for `KNOWN_IN_STORED`, the five new static codes. The playtest still decides. Content limits and all other errors still refuse. The scope is bounded. [MINOR] `open.key_early` for shops and drops is reported with path `""` (keys.ts:76), so one known key-early entry downgrades every shop or drop key-early in that game, not just the one the stored game had.
- **The two "tightened" checks (a4ef10e0).** Both files are new in this diff (not at the base), so the net effect against the base is stricter.
  - [NOTE] keys.ts:49 `behind`: a holder inside a district the key opens is never "early". It does not check that this key is the only way into that district, so a second ungated connection there is a missed sequence break. Holders behind any other gate are skipped too.
  - `ending_unreachable` "maybe": there is a still-fails test (sound.test.ts:69–75).
- No budget that defaults to ok. The derived side starts (sides.ts) are warnings, which is intended. `judgeWin` now also applies to `replayFromBoss`, which is tighter.

## 3. The ladder (repair.ts openLadder, open-ladder.ts)
- **Bounded:** by `ladderAttempts` and the deadline. Specs already played are hashed (`played`/`seenBefore`), so it cannot loop back to an earlier game. `stageStep` caps each stage at 3 tries. `settleSources` converges: I checked the puts/n branches.
- **Honest failure:** the final `openVerdict` check throws a PipelineError with `detail.code = "open.unproven"` and a reason (repair.ts:705–718). Nothing unproven is returned.
- **[MINOR] The open.unproven sentence is not wired.** server/jobs/failure.ts:47 `REASONED_CODES = new Set(["structure.core_lost"])`, so `creatorReason` returns undefined and the creator sees the generic FAILED_MESSAGE (run.ts:180–182). The claim "fails with a creator sentence" does not hold end to end on this head. The stream doc admits "the server's list needs the code".
- **A rung can make the game worse and still be kept** (repair.ts:633): there is no best-so-far. This is pre-existing (NOTE).
- **Order:** the new "settle" and "stage" rungs run before "optional". They simplify or drop stages but never cut missions. [NOTE, pre-existing] openStep cuts the first story mission before `quietWorld` removes optional systems (open-ladder.ts:499), which sits against the CLAUDE.md order.
- **"Made simpler" lines (changes-missions.ts).** [MINOR] `becameOf` (line 82) knows chase/race/escort/steal→drive, tail/job/buy→reach and deliver→talk. It does not know:
  - gather→collect (sources.ts step 1/2);
  - a mission's only stage turned into a talk with its giver (dropUnplayed).

  The creator's list then says "the X step … was removed" for a step that was converted, and says nothing of the items the stage now puts down. Also, changes.ts:18 `MAX = 12` truncates the list silently (pre-existing).
- [MINOR] sources.ts:43 `renewable` counts herd produce (`c.gives`) as a source, which contradicts its own header (lines 10–11). A collect of herd produce with too few put down is left unsettled. The sim's `renewable` disagrees, so the stage counts what is held and the bot cannot prove it. It falls to the ladder.

## 4. New objective, gate and fail kinds
- No new objective, gate or fail kind was added. `discover` gained the ref value "collectible": it has a guide line (explore/guide.ts), a how-to line (explore/how.ts), a sim counter (explore/logic.ts) and a ladder simplify (n halving). The bot follows the guide.
- Arrest is a fail reason, not a kind: the text is "You were arrested.".
- `open.sky_boat`, `open.islands_joined` and the five new static codes each have a rung (`settleByCode`, `islandsFix`, the seed rung).

## 5. Fairness floors
No floor was lowered. The tuning only adds `raceMinRoute`, `raceWaypoints`, `chaseRams/RamSpeed/RamGap` and `OPEN_FAIR.missionSpawnReach`. The ambient over-cap spawn still goes through `hostileSpawnOk`, `walkable` and `room()`. [NOTE] spawns.ts:101 falls back to the core action when no fair spot exists, which can still put foes within sight. That is the old behaviour, documented.

## 6. Contract (packages/spec)
All changes are additive:
- `Flag.Offering` (1<<24, new bit);
- the `slot.terrain` part union widened with "sky";
- `isSkyFloor` (new export);
- `OpenWorld.layout` (optional enum);
- `MISSION`/`OPEN_FAIR` new keys;
- `VerifyOptions.known` (optional);
- the `discover` description text in vocab.ts.

The vocab text change could move prompt hashes. The stream says the whole suite passed after it, at bfbaadbe, after fbc9802c.

## 7. Text
The new player strings are plain and actionable: "You were arrested.", "X has work for you in Y. Talk to X there to take it.", "That finishes T." plus the next mission's step, "Collect 3 more Pelts (1 of 3)", and the how-to lines. No existing names. No raw numbers in prompts or schemas: only the layout enum and its sentence were added.

## 8. Other
- busted.ts:92–104: `holdOnArrest` is followed by `respawn` and then `failOnArrest`. `respawn` (modes.ts:219) sets the mode to playing synchronously, so the mark is always consumed. A retry builds a fresh record (`c: {}`). OK.
- spawns.ts `placeOf` matches the core `pointOf`. OK.
- `giveItem`'s "gained" signal and `giveMoney`'s signal never both fire for one gain. OK.

## What I did not read
- compile/open/met.ts (416 lines) beyond its header; endings.ts, cast.ts, hunt.ts, jobref.ts, tameref.ts, keysource.ts, missions.ts (chase start place), seals.ts (`sealFinale` prove).
- verify/open/cast.ts, endings.ts (check side), stageplace.ts details, story.cases.ts.
- The verify bot (bot.ts, drive.ts, chase.ts) beyond the diff lines.
- text/final.ts, text/open.ts.
- runtime (MapScreen, markers, labels, coverage).
- islands.test.ts and verify islands.test.ts assertions (I did not confirm that the boat-tightness flood covers hover vehicles over sea).
- tutorial/lessons.ts, life/events, explore/logic.ts beyond the collectible branch.
- Every test body except sound.test.ts and marker.test.ts headers.
