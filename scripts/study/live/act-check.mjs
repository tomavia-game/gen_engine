// Node checks of the live player's decisions (live/act.mjs) on made-up states, no browser:
//   node scripts/study/live/act-check.mjs
// Deaths: only the sim's own death event counts; a respawn without one is a hazard touch.
import { Player } from "./act.mjs";
import { routeTop } from "./nav.mjs";

let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const fakeH = () => {
  const run = { deaths: [], renderers: [] };
  const shots = [];
  return { run, shots, h: { run, log() {}, shot: async (n) => shots.push(n), record() {}, simSec: (s) => s.tick / 60, opts: {} } };
};
const base = { mode: "playing", area: "a", x: 5, y: 5, hp: 80, maxHp: 100, near: [], quests: [], guide: null, kind: "2d", o: null, boss: null };

{
  const { run, h } = fakeH();
  const P = new Player(h);
  P.seen.help = P.seen.pause = true;
  P.prev = { ...base, tick: 0 };
  await P.observe({ ...base, tick: 100, hp: 70 }, [{ t: "respawn", tick: 100, x: 3, y: 3 }]);
  await P.observe({ ...base, tick: 200, hp: 60 }, [{ t: "respawn", tick: 200, x: 3, y: 3 }]);
  await P.observe({ ...base, tick: 300, hp: 0, mode: "dead", deathText: "The Stag knocked you down" }, [{ t: "death", kind: "player", tick: 300, x: 1, y: 1 }]);
  await P.observe({ ...base, tick: 400, hp: 100 }, [{ t: "respawn", tick: 400, x: 2, y: 2 }]);
  await P.observe({ ...base, tick: 1200, hp: 0 }, [{ t: "death", kind: "player", tick: 1200 }]);
  await P.observe({ ...base, tick: 1210, hp: 0, mode: "dead", deathText: "Fell" }, []);
  check(run.deaths.length === 2 && run.deaths[0].text === "The Stag knocked you down" && run.deaths[1].text === "Fell", `two hazard touches and two deaths count two deaths (got ${run.deaths.length})`);
  check(run.hazards?.length === 2, `the two touches are listed as hazards (got ${run.hazards?.length})`);
}

// Walking: a marker behind a wall is reached round through the gap, and when the gap is shut, the
// route goes to the reachable cell nearest it by the way round (skipping approaches that failed).
// Map (# wall, . floor, N a notch beside the marker with a wall between, G the marker):
{
  const rows = [
    "##########",
    "#.....#..#",
    "#.....#G.#",
    "#....N#..#",
    "#........#",
    "##########",
  ];
  const W = 10, H = rows.length;
  const tiles = rows.flatMap((r) => [...r].map((ch) => (ch === "#" ? 1 : 0)));
  const area = { w: W, h: H, tiles, spawns: [] };
  const sim = { solidAt: (x, y) => tiles[Math.floor(y) * W + Math.floor(x)] === 1 };
  globalThis.document = { querySelector: () => ({ __genPlayer: { state: { areaId: "a", player: { abilities: [], inventory: {} } }, sim, builtWorld: { areas: { a: area } }, spec: { objects: [] } } }) };
  const r = routeTop([{ x: 1.5, y: 3.5 }, { x: 7.5, y: 2.5 }, 20, 1000, {}]);
  check(!!r && !r[r.length - 1].partial && r.some((c) => Math.floor(c.y) === 4 && Math.floor(c.x) >= 7), `a reachable marker is routed round through the gap (${r?.length} cells)`);
  // Shut the gap: now unreachable.
  tiles[4 * W + 7] = 1;
  tiles[4 * W + 8] = 1;
  const n = routeTop([{ x: 1.5, y: 3.5 }, { x: 7.5, y: 2.5 }, 20, 1000, { nearest: true }]);
  const end = n?.[n.length - 1];
  check(!!end?.partial, `an unreachable marker gives a route to an approach cell (ends at ${end && [Math.floor(end.x), Math.floor(end.y)]})`);
  const again = routeTop([{ x: 1.5, y: 3.5 }, { x: 7.5, y: 2.5 }, 20, 1000, { nearest: true, skipEnds: [[Math.floor(end.x), Math.floor(end.y)]] }]);
  const e2 = again?.[again.length - 1];
  check(!!e2?.partial && (Math.floor(e2.x) !== Math.floor(end.x) || Math.floor(e2.y) !== Math.floor(end.y)), `a failed approach is skipped for the next nearest (${e2 && [Math.floor(e2.x), Math.floor(e2.y)]})`);
  const av = routeTop([{ x: 1.5, y: 1.5 }, { x: 5.5, y: 1.5 }, 20, 1000, { avoid: [[3, 1]] }]);
  check(!!av && !av.some((c) => Math.floor(c.x) === 3 && Math.floor(c.y) === 1), "a cell where the walker got blocked is routed round");
}

console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
