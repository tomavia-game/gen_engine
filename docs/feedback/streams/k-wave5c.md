# Stream K, wave 5c (2026-12-17): the route fault in "Free Dani at Teague's Warehouse"

Asked by the lead at 04:18 UTC. Game: `docs/study/2026-12-17/bundles/last-ferry.json`, world seed 745874125, brought forward with the stored fixes (the Scrap Heap mined by hand).

## 1. Diagnosis: the bot's road router, not the world

**A person can walk it.** In the stuck state the player was put south of the border wall at the cut and walked north with the stick held up: from (62.5, 139.5) to (62.5, 115.7) in four seconds. From two tiles west, (60.5, 139.5), the wall stops them. The tiles there, as the simulation holds them (`C` the Chained Gate's seal blocks, `#` wall, `.` free):

```
135 .W........WR.
136 ###CC....####      x = 54 .. 66
137 ###CCCCC.####
138 ###CCCCC.####
139 .............
```

The border between the Fishgut Docks and the Spill Yards is a wall three tiles thick. The player cut the Chained Gate in "Yard Chains" and left a way one tile wide at x = 62. That is the only opening.

**What the bot did.** The road graph of the built world has two edges across that border: the avenue (60,114) to (60,163), which crosses at the gate, and a street (31,114) to (31,165), which crosses where the wall still stands. The bot's road router (`packages/verify/src/dynamic/open/roads.ts`) prices an edge by the share of its length that lies on solid ground in the built map, with a threshold of one twentieth:

- the street's line meets two tiles of wall in 51 (an alcove takes the third): under the threshold, so it is priced as a clean road;
- the avenue's line meets three seal tiles in 49: over the threshold, so it costs 25 times its length, although the gate is cut, because the cut is not in the built map and sits two tiles beside the avenue's line.

So every road route between the two districts went through the wall at x = 31. The planner trace of the stuck run shows the rest: while the giver was inside the bot's planning window (96 tiles, centred where it was last built) the window found a whole path through the cut and the bot walked to it; at the cut the window was rebuilt around the bot, the giver fell two tiles outside it, the aim went back to the road route, which led away south and west toward x = 31, and the bot walked back until the window held the giver again. Eight times a minute, until "no headway". After a death in the finale's terminal the same route held the bot north of the wall for 800 seconds.

**Why the published chain avoids it.** Read from the failing run only (the passing run was not traced): the pacing needs the window to be rebuilt while the bot stands south of the cut with the giver just outside it. Where the window was last centred depends on where the mission before ended; with the Scrap Heap by hand the chain runs 35 seconds shorter up to that point and "Yard Chains" ends at another spot.

**The world.** A road edge that crosses a wall is the generator's (one crossing is sealed with a gate, the other road is walled and stays in the graph). It does not block a person: the guide points at the giver, not along roads. It is not changed here (golden hashes untouched); it is what the router must be able to live with.

## 2. Fix, at the cause (`packages/verify/src/dynamic/open/roads.ts`, `nav.ts`)

`RoadMap.refreshLive(solid)` reads the live world along every land edge:

- **shut:** two or more solid cells in a row on the edge's line, with no cut beside them. Such an edge costs a walker 25 times its length, however small the wall's share of the edge. (One solid cell, a lamp post, does not shut an edge.)
- **open:** an edge the built map prices as crossing solid ground, where every such stretch now has a cut beside it: cells solid in the built map and free in the live world, at one sideways step of at most three tiles. Such an edge costs a walker its length again. Ground that was always free beside the line is not a cut.

`OpenNav.routeTo` calls it when the world's block-edit revision changes (and once at the start) and takes a fresh route. Cars, boats and hover vehicles are routed as before. No simulation, generator or `@gen/spec` change.

A first, narrower patch (keep walking the whole path the window just found) won the stuck mission and then lost the finale to the same route from the other side; it was taken out again. The router is the cause.

## 3. The published game brought forward

With every stored fix applied (one changes anything: the Scrap Heap mined by hand):

- Full verification on the play seed (`replay.ts`): PASS, all thirteen playtests won (ten story missions and the finale, three side missions).
- The chain of story missions and the finale played on from one to the next: all won; "Free Dani at Teague's Warehouse" in 51.9 s (it was stuck), the finale in 304.6 s.
- The republish check itself (`reverify`, run locally, nothing published): see "What was run" for its verdict and the exact lines it would publish.

Nothing was republished. That decision is the owner's.

## 4. Prevention

- `packages/verify/src/dynamic/open/roads.test.ts`, three tests on a reduced world with the same shape (a wall between two districts, a short street through it where it stands, a longer avenue at the gate): as the built map reads, the route goes through the wall (the fault); with the live reading and the gate cut by a column beside the avenue's line, through the cut; a cut that does not go all the way through opens nothing; a thin wall on a long edge shuts it and a lamp post does not; a car is routed as before.
- Scan of the 65 stored open worlds (each built on its own seed): 18 have a land road edge the built map prices as crossing solid ground; 10 have such an edge across a border sealed by a tool gate. The thin-wall case (a wall under the share threshold, as the street here) is not in those counts: it is only visible in the live reading, which the scan did not make. So the count of worlds with exactly this fault is not known; the replay gate below is the evidence that no stored game is worse.

## What was run

(filled at hand-in)

## Not proven

(filled at hand-in)
