// Node checks of the live player's decisions (live/act.mjs) on made-up states, no browser:
//   node scripts/study/live/act-check.mjs
// Deaths: only the sim's own death event counts; a respawn without one is a hazard touch.
import { Player } from "./act.mjs";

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

console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
