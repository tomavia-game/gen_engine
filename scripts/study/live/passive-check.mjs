// Node checks of the passive player (play-live.mjs --mode passive, live/act.mjs) on made-up states, no browser:
//   node scripts/study/live/passive-check.mjs
// The passive player never attacks: it waits at the spot farthest from what the game asks it to look after,
// runs from foes that come close, and never gives up as stuck.
import { Player, hideSpot, fleeVector, PASSIVE_KEEP } from "./act.mjs";

let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const ATTACK = ["KeyJ", "KeyK", "KeyL"];

// The waiting spot: a yard with the defend target (P) at the bottom, a corridor, and a hall at the top.
// The farthest open 5x5 patch is the hall's far corner; the corridor and the yard are not chosen.
{
  const rows = [
    "####################",
    "#..................#",
    "#..................#",
    "#..................#",
    "#..................#",
    "#..................#",
    "#..................#",
    "#########.##########",
    "#########.##########",
    "#########.##########",
    "######........######",
    "######........######",
    "######........######",
    "######...P....######",
    "######........######",
    "####################",
  ];
  const W = rows[0].length, H = rows.length;
  const tiles = rows.flatMap((r) => [...r].map((ch) => (ch === "#" ? 1 : 0)));
  const stub = (quests, guide) => {
    globalThis.document = {
      querySelector: () => ({
        __genPlayer: {
          state: { areaId: "a", quests, guide, entities: [{ kind: "object", ref: "pumpkin", x: 9.5, y: 13.5 }] },
          sim: { solidAt: (x, y) => tiles[Math.floor(y) * W + Math.floor(x)] === 1 },
          builtWorld: { areas: { a: { w: W, h: H, tiles, spawns: [] } } },
          spec: { quests: [{ id: "protect", stages: [{ objective: { type: "defend", ref: "pumpkin", n: 300 } }] }] },
        },
      }),
    };
  };
  stub([{ id: "protect", state: "active", stage: 0 }], { target: { area: "a", x: 9.5, y: 2.5 } });
  const s = hideSpot([8.5, 12.5, null]);
  check(!!s && s.y < 7 && (s.x < 5 || s.x > 15), `away from the defend target: a corner of the far hall (${s && [s.x, s.y]})`);
  check(s?.from?.[0]?.ref === "pumpkin", "the defend target is what it keeps away from, not the guide marker");
  check(!(s && s.x > 8 && s.x < 11 && s.y > 6 && s.y < 10), "never the corridor");
  stub([], { target: { area: "a", x: 3.5, y: 2.5 } });
  const g = hideSpot([8.5, 12.5, null]);
  check(!!g && g.x > 12 && g.from[0].ref === "guide marker", `no defend step: away from the guide's marker (${g && [g.x, g.y]})`);
  check(hideSpot([8.5, 12.5, { x: 4, y: 4 }])?.x === 4, "--passive-spot is used as given");
}

// Which way to run.
{
  const v = fleeVector(5, 5, [{ x: 7, y: 5 }], null);
  check(v.x < -0.99, `a foe to the east: run west (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
  const n = fleeVector(5, 5, [{ x: 6, y: 5 }, { x: 5, y: 8 }], null);
  check(n.x < -0.8 && n.y < 0, "the nearer foe counts most");
  const p = fleeVector(5, 5, [{ x: 7, y: 5 }], { x: 0, y: 0 });
  check(p.x < 0 && p.y < -0.1, "a pull toward the waiting spot when it lies away from the foe");
  const q = fleeVector(5, 5, [{ x: 7, y: 5 }], { x: 12, y: 5 });
  check(q.x < -0.99, "no pull when the spot lies behind the foe");
}

// One slice of passive play: run from a close foe without attacking, turn along a wall when pinned,
// walk to the spot, stand still there.
{
  const held = [], taps = [], walked = [];
  const h = {
    run: { deaths: [], renderers: [] }, log() {}, shot: async () => {}, record() {}, simSec: (s) => s.tick / 60,
    opts: { mode: "passive", react: 0.35, stuckSec: 40 },
    keys: { held: new Set(), hold: async (k) => held.push(k.join("+")), release: async () => held.push("release"), tap: async (k) => taps.push(k), press: async (k) => taps.push(k) },
    waitTicks: async () => {},
    page: { evaluate: async (fn) => (fn === hideSpot ? { x: 2.5, y: 2.5, from: [{ ref: "pumpkin" }] } : []) },
  };
  const P = new Player(h);
  P.walk = async (s, t) => walked.push([t.x, t.y]);
  const base = { mode: "playing", area: "a", x: 10, y: 10, hp: 80, maxHp: 100, near: [], quests: [], guide: null, view: "top", wpn: { auto: false } };
  const foe = { id: 3, kind: "enemy", ref: "rot_beetle", x: 12, y: 10, d: 2, hp: 5, los: true, tels: [] };
  await P.passive({ ...base, tick: 100, near: [foe] });
  check(held[0] === "KeyA", `a beetle 2 tiles east: hold west (${held[0]})`);
  check(h.run.passive?.[0]?.x === 2.5 && h.run.passive[0].from[0] === "pumpkin", "the waiting spot is recorded for the report");
  await P.passive({ ...base, tick: 110, near: [foe] });
  check(held[1] === "KeyW" || held[1] === "KeyS", `pinned (no movement since the last look): run along the wall (${held[1]})`);
  await P.passive({ ...base, tick: 120, near: [{ ...foe, d: PASSIVE_KEEP + 1, x: 15 }] });
  check(walked.length === 1 && walked[0][0] === 2.5, "a foe farther than the keep distance is left alone: walk to the spot");
  await P.passive({ ...base, tick: 130, x: 2.6, y: 2.4 });
  check(held[held.length - 1] === "release", "at the spot with nothing close: stand still");
  check(!taps.some((k) => ATTACK.includes(k)) && !held.some((k) => ATTACK.some((a) => k.includes(a))), "no attack key pressed in any slice");
}

// The loop: passive mode plays until the game ends, never records a stuck beat or gives up.
{
  const seq = [];
  for (let i = 0; i < 12; i++) seq.push({ mode: "playing", tick: 600 * i });
  seq.push({ mode: "lost", tick: 7300 });
  let i = 0, stuck = 0;
  const h = {
    run: { deaths: [], renderers: [], stuck: [] }, log() {}, shot: async () => {}, record() {}, simSec: (s) => s.tick / 60,
    opts: { mode: "passive", react: 0.35, stuckSec: 40, shotEvery: 1e9 },
    keys: { held: new Set(), hold: async () => {}, release: async () => {}, tap: async () => {}, press: async () => {} },
    waitTicks: async () => {}, left: () => 1e9, Budget: class extends Error {},
    S: async () => ({ area: "a", x: 5, y: 5, hp: 100, maxHp: 100, near: [], quests: [], guide: null, view: "top", ...seq[Math.min(i++, seq.length - 1)] }),
    page: { evaluate: async (fn) => (fn === hideSpot ? { x: 5, y: 5, from: [] } : []), waitForTimeout: async () => {} },
  };
  const P = new Player(h);
  P.seen.help = P.seen.pause = true;
  P.checkStuck = async () => stuck++;
  P.observe = async () => {};
  const r = await P.play();
  check(r === "lost" && stuck === 0, `played to the end ("${r}") with no stuck check (${stuck})`);
}

console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
