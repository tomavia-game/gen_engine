// Runs the mid bot on one spec with in-memory patches, to separate causes. Nothing in packages/ is changed.
//   tsx patched.ts <spec> [bot] [secret] [stack]   bot: gate state joins the navigator's signature; secret: no breakable tiles beside a doorway;
//   stack: a switch on a chest's spot moves 2 tiles aside
import { readFileSync } from "node:fs";
import { parseSpec, Tile } from "../../../../packages/spec/src/index.ts";
import { buildWorld } from "../../../../packages/worldgen/src/index.ts";
import { Bot } from "../../../../packages/verify/src/dynamic/bot.ts";
import { playthrough } from "../../../../packages/verify/src/dynamic/playtest.ts";
import { planHints } from "../../../../packages/verify/src/dynamic/shared.ts";
import { runStatic } from "../../../../packages/verify/src/static.ts";
const [f, ...on] = process.argv.slice(2);
if (on.includes("bot")) { const old = (Bot.prototype as any).doorSignature; (Bot.prototype as any).doorSignature = function () { let s = old.call(this); for (const [c, d] of this.doorCells()) if (d.gate) s += this.canPassGate(d.gate) ? "o" : "x"; return s; }; }
const st = runStatic(parseSpec(JSON.parse(readFileSync(f!, "utf8")).spec), {}); const spec = st.spec;
const seeds = process.env.SEEDS?.split(",").map(Number) ?? [spec.meta.seed];
for (const seed of seeds) {
  const w: any = buildWorld(spec, seed); let cut = 0, moved = 0;
  for (const a of Object.values(w.areas) as any[]) {
    if (on.includes("secret") && a.layout === "side_hub") for (let i = 0; i < a.tiles.length; i++) if (a.tiles[i] === Tile.Breakable) { a.tiles[i] = Tile.Empty; cut++; }
    if (on.includes("stack")) for (const s of a.spawns) if (s.objectType === "switch" && a.spawns.some((c: any) => c.objectType === "chest" && Math.abs(c.x - s.x) < 1 && c.y === s.y)) { s.x += 3; moved++; }
  }
  const { run } = playthrough(spec, w, { seed, skill: (process.env.SKILL ?? "mid") as any, hints: planHints({ static: st }) } as any);
  const r = run.result; console.log(`${f!.split("/").pop()} seed ${seed} [${on.join("+") || "as is"}${cut ? ` cut ${cut}` : ""}${moved ? ` moved ${moved}` : ""}]: ${r.outcome} @${r.seconds}s, stage/quests ${r.questsDone.join(",") || "-"} ${r.stuck ? `stuck ${r.stuck.area}(${r.stuck.x},${r.stuck.y}) ${r.stuck.objective.slice(0, 110)} :: ${r.stuck.note.slice(0, 170)}` : ""}`);
}
