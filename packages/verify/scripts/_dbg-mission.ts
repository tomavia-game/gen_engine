// Scratch: one mission playtest with the bot's debug lines.
import { readFileSync } from "node:fs";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../src/open/plan";
import { playMission, runOrder } from "../src/dynamic/open/playtest";
const [file, seedArg, which, tail = "80"] = process.argv.slice(2);
const spec = parseSpec(JSON.parse(readFileSync(file!, "utf8")).spec);
const seed = Number(seedArg);
const world = buildWorld(spec, seed);
const plan = missionPlan(spec);
for (const m of runOrder(plan)) {
  if (m.quest !== which) continue;
  const { run, sim } = playMission(spec, world, seed, m, { debug: true } as never);
  console.log(run.outcome, run.seconds, JSON.stringify(run.stuck));
  console.log(run.log.slice(-Number(tail)).join("\n"));
  const st = sim.state;
  const p = st.entities.find((e) => e.id === st.player.entity)!;
  for (const e of st.entities) if (Math.hypot(e.x - p.x, e.y - p.y) < 6) console.log(e.kind, e.ref, e.variant ?? "", e.x.toFixed(2), e.y.toFixed(2), "w", e.w, "h", e.h, "flags", e.flags);
  for (let y = Math.floor(p.y) - 5; y <= Math.floor(p.y) + 5; y++) {
    let row = "";
    for (let x = Math.floor(p.x) - 8; x <= Math.floor(p.x) + 8; x++) row += Math.floor(p.x) === x && Math.floor(p.y) === y ? "@" : sim.solidAt(x + 0.5, y + 0.5) ? "#" : ".";
    console.log(row);
  }
}
