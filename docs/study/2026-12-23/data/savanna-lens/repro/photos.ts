// What a Photo Blind does with the player's photos, and how the finale ends.
import { readFileSync } from "node:fs";
import { createSim } from "../../../../packages/sim/src/index";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { NO_INPUT, Button } from "../../../../packages/spec/src/index";
const R = "study-runs/f/savanna-lens/"; const b = JSON.parse(readFileSync(R + "bundle.json", "utf8"));
const world = buildWorld(b.spec, b.spec.meta.seed);
const make = (state?: string) => { const s: any = createSim({ spec: b.spec, world, seed: b.spec.meta.seed, balance: b.balance, autostart: true } as any); if (state) s.load(JSON.parse(readFileSync(R + "states/" + state + ".json", "utf8")).sim); return s; };
const photos = (s: any) => JSON.stringify(s.state.player.items ?? s.state.player.inventory);
const run = (s: any, n: number, press = false) => { for (let i = 0; i < n; i++) { s.step({ ...NO_INPUT, buttons: press && i % 20 < 3 ? Button.Interact : 0 }); for (const e of s.drainEvents()) if (/toast|banner|quest|hint|victory|end|dialogue|item|locked/.test(e.t)) console.log("   ", (s.state.tick / 60).toFixed(1), JSON.stringify(e).slice(0, 230)); } };
const at = (s: any, ref: string) => s.state.entities.find((e: any) => e.ref === ref);
const blind = (world as any).areas.open.spawns.filter((x: any) => /_blind$/.test(x.ref));
console.log(blind.map((x: any) => `${x.ref} ${x.x},${x.y}`).join(" | "));
for (const have of [0, 3]) {
  const s = make(); s.inject({ items: have ? { wildlife_photo: have } : {}, noTutorial: true });
  const g = blind.find((x: any) => x.ref === "lion_blind");
  s.inject({ area: "open", pos: { x: g.x, y: g.y + 1.2 } }); run(s, 60);
  console.log(`== at the Lion Rock Photo Blind with ${have} photos: before`, photos(s), "prompt", JSON.stringify(s.state.prompt ?? s.state.player.prompt ?? null)); run(s, 90, true);
  console.log("after", photos(s), "used", at(s, "lion_blind")?.obj?.used ?? at(s, "lion_blind")?.anim);
}
for (const f of ["the_cover_shot", "the_cover_shot-1"]) {
  const s = make(f); console.log("==", f, s.state.mode, s.state.quests.filter((q: any) => q.id === "the_cover_shot").map((q: any) => q.stage + " " + q.text).join(), "| guide:", s.state.guide?.instruction, photos(s)); 
  const w = (world as any).areas.open.spawns.find((x: any) => x.ref === "rhino_wallow") ?? (world as any).areas.open.anchors?.rhino_wallow;
  const m = JSON.stringify(s.state.guide?.target); console.log(m, JSON.stringify(w)?.slice(0, 120));
  const t = s.state.guide?.target; if (t) { s.inject({ pos: { x: t.x, y: t.y + 1 } }); run(s, 1200); }
  console.log("mode", s.state.mode, JSON.stringify(s.state.ending ?? s.state.end ?? ""), s.state.guide?.instruction);
}
