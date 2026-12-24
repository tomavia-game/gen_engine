// Why the test player stands under the Blue Door's ladder: logs its map of the ladder column after the boss.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { runStatic } from "../../../../packages/verify/src/static";
import { planHints } from "../../../../packages/verify/src/dynamic/shared";
import { playthrough } from "../../../../packages/verify/src/dynamic/playtest";
import * as nav from "../../../../packages/verify/src/dynamic/nav-side";
const b = JSON.parse(readFileSync("study-runs/f/derelict-nine/bundle.json", "utf8"));
const base = { ...b.balance };
const N: any = Object.values(nav).find((v: any) => typeof v === "function" && v.prototype?.drive);
const drive = N.prototype.drive;
let last = "", lines: string[] = [];
N.prototype.drive = function (tx: number, ty: number, r: number, exit = false) {
  const d = drive.call(this, tx, ty, r, exit);
  if (this.bot.sim.state.areaId === "docking_ring" && this.bot.tick > 150 * 60) {
    const me = this.bot.me();
    const L = this.ladders.filter((l: any) => l.c >= 93 && l.c <= 95).map((l: any) => `${l.c}:${l.top}-${l.bottom}`).join(" ");
    const s = `ladder ${L} | door solid ${this.bot.sim.solidAt(94.5, 1.5)} | exits ${JSON.stringify(this.bot.area.exits.map((e: any) => [e.to ?? e.id, e.rect]))} | goal ${tx.toFixed(1)},${ty.toFixed(1)} exit=${exit} | route ${JSON.stringify(this.route)} | ${d.kind} | ${me.anim}`;
    if (s !== last) { lines.push(`${(this.bot.tick / 60).toFixed(1)}s x${me.x.toFixed(1)} y${me.y.toFixed(1)} ${s}`); last = s; }
  }
  return d;
};
if (process.argv.includes("fix")) {
  // Trial change, in memory only: a door the player can open keeps the ladder under it.
  const build = N.prototype.build;
  N.prototype.build = function (...a: any[]) {
    build.apply(this, a);
    const w = this.bot.area.w, doors = this.bot.doorCells();
    for (const l of [...this.ladders]) {
      const up = this.ladders.find((m: any) => m.c === l.c && m.bottom === l.top - 2 && this.bot.area.tiles[(l.top - 1) * w + l.c] === 3 && doors.has((l.top - 1) * w + l.c) && (!doors.get((l.top - 1) * w + l.c).gate || this.bot.canPassGate(doors.get((l.top - 1) * w + l.c).gate)));
      if (up) { l.top = up.top; this.ladders.splice(this.ladders.indexOf(up), 1); }
    }
  };
}
const st = runStatic(b.spec, {});
for (const [name, bal] of Object.entries({ shipped: base, "test player's numbers": { ...base, "vine_warden.damage": 0.15, "hive_heart.hp": 0.4, "hive_heart.damage": 0.7 } })) {
  lines = []; last = "";
  const { run } = playthrough(st.spec, buildWorld(st.spec, 9153), { seed: 9153, skill: "mid", balance: bal as any, hints: planHints({ static: st }) });
  console.log(`== ${name}: ${run.result.outcome} ${run.result.seconds}s`); console.log(lines.slice(0, 9).join("\n"));
}
