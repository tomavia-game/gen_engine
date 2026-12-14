// Holds play-live's side-view planner (live/nav.mjs routeSide, sideReach) to the engine: the envelope
// equals tuning.ts sideEnvelope (before the planner's 80% margin), and on a side-view game's bundle a
// route exists from the start to each boss and exit. No browser.
//
//   node_modules/.bin/tsx scripts/study/live/side-check.ts [<bundle.json>...]
import { readFileSync } from "node:fs";
import { sideEnvelope } from "../../../packages/spec/src/tuning.ts";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
import { createSim } from "../../../packages/sim/src/index.ts";
import { routeSide, sideReach } from "./nav.mjs";

let bad = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
for (const [speed, jump, ab] of [[3, 3, []], [1, 1, ["double_jump"]], [5, 5, ["dash", "glide"]]] as [number, number, string[]][]) {
  const e = sideEnvelope({ speed, jump }, ab), r = sideReach({ speed, jump }, ab);
  check(Math.abs(r.climb - e.maxClimb * 0.85) < 1e-6 && Math.abs(r.gap - e.maxGap * 0.8) < 1e-6, `envelope speed ${speed} jump ${jump} ${ab.join("+") || "-"}: climb ${r.climb.toFixed(2)} gap ${r.gap.toFixed(2)}`);
}
for (const file of process.argv.slice(2)) {
  const b = JSON.parse(readFileSync(file, "utf8"));
  const spec = b.spec;
  const world = buildWorld(spec, spec.meta.seed);
  for (const [aid, area] of Object.entries(world.areas)) {
    if (area.view !== "side") continue;
    const sim = createSim({ spec, world, seed: spec.meta.seed, autostart: true });
    sim.inject({ area: aid, godMode: true });
    (globalThis as unknown as { document: unknown }).document = { querySelector: () => ({ __genPlayer: { state: sim.state, sim, builtWorld: world, spec } }) };
    const reach = sideReach(spec.player, spec.player.abilities ?? []);
    const goals = [...area.spawns.filter((s) => s.kind === "boss").map((s) => ({ what: `boss ${s.ref}`, x: s.x, y: s.y })), ...area.exits.map((e) => ({ what: `exit to ${e.toArea}`, x: e.rect.x + e.rect.w / 2, y: e.rect.y + e.rect.h / 2 }))];
    for (const g of goals) {
      const r = routeSide([g, reach]);
      check(!!r?.reached, `${spec.meta.title} ${aid}: ${g.what} ${r ? `${r.moves.length} moves (${[...new Set(r.moves.map((m: { how: string }) => m.how))].join(", ")})` : "no start spot"}`);
    }
  }
}
console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
