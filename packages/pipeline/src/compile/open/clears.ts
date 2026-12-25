import type { GameSpec } from "@gen/spec";
import { slug } from "../../util/text";

const words = (x: string) => ` ${slug(x, "").replace(/_/g, " ")} `;
const plural = (name: string) => words(name).trimEnd().replace(/y$/, "ie").replace(/f$/, "ve");

export function settleDistrictClears(spec: GameSpec, fix: (m: string) => void): void {
  if (!spec.open) return;
  const districts = new Set(spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  for (const q of spec.quests) for (const s of q.stages) {
    if (s.objective.type !== "clear" || !districts.has(s.objective.ref)) continue;
    const said = words(s.text);
    const named = spec.enemies.filter((e) => said.includes(words(e.name)) || said.includes(`${plural(e.name)}s `) || said.includes(`${words(e.name).trimEnd()}s `));
    if (named.length !== 1) continue;
    const foe = named[0]!;
    const n = (s.begin ?? []).filter((a) => a.do === "spawn_enemy" && a.ref === foe.id).reduce((sum, a) => sum + Math.max(1, a.n), 0);
    if (!n) continue;
    fix(`mission ${q.id}: "${s.text}" names the ${foe.name} it sends, so it asks to defeat those ${n}, not to empty ${s.objective.ref}`);
    s.objective = { ...s.objective, type: "defeat", ref: foe.id, n };
  }
}
