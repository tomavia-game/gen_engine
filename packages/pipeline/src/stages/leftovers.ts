import { oneBossPerArena } from "../compile/bossarena";
import { parseSpec, type GameSpec } from "@gen/spec";
import { usedEnemies } from "@gen/verify/structure";
import { pruneDangling } from "../compile/prune";

type Spec = GameSpec;

const FIGHT = new Set(["gauntlet", "combat_room", "ambush", "waves", "miniboss", "platforming", "hazards"]);

const mentions = (text: string, name: string) => name.length >= 3 && text.toLowerCase().includes(name.toLowerCase());

const requestText = (s: Spec) => JSON.stringify([s.brief, s.meta.tagline, s.meta.synopsis, s.text.goal, s.text.intro]);

const named = (s: Spec, id: string) => JSON.stringify({ ...s, items: s.items.filter((i) => i.id !== id) }).includes(`"${id}"`);

const hasLight = (s: Spec) => s.player.abilities.includes("light") || s.items.some((i) => i.kind === "ability" && i.ref === "light" && named(s, i.id));

export function tidyLeftovers(spec: Spec, before?: Spec): { spec: Spec; changes: string[] } {
  if (spec.open) return { spec, changes: [] };
  const s: Spec = structuredClone(spec);
  const changes: string[] = [];

  oneBossPerArena(s.regions, (m) => changes.push(m));

  const used = usedEnemies(s);
  const usedBefore = before ? usedEnemies(before) : undefined;
  const words = requestText(s);
  for (const e of [...s.enemies]) {
    if (used.has(e.id) || (usedBefore && !usedBefore.has(e.id))) continue;
    const home = mentions(words, e.name) ? s.regions.find((r) => !r.waves && r.enemies.length > 0 && r.beats.some((b) => FIGHT.has(b.beat))) ?? s.regions.find((r) => r.beats.some((b) => FIGHT.has(b.beat))) : undefined;
    if (home) {
      home.enemies.push({ enemy: e.id, weight: 1 } as Spec["regions"][number]["enemies"][number]);
      used.add(e.id);
      changes.push(`enemy ${e.id}: placed nowhere after the cut; the request names it, so it joins ${home.id}`);
    } else {
      s.enemies = s.enemies.filter((x) => x.id !== e.id);
      changes.push(`enemy ${e.id}: placed nowhere after the cut; removed`);
    }
  }

  for (const it of [...s.items]) {
    if (named(s, it.id) || (before && !named(before, it.id))) continue;
    s.items = s.items.filter((x) => x.id !== it.id);
    changes.push(`item ${it.id}: nothing gives or uses it after the cut; removed`);
  }

  if (!hasLight(s) && (!before || hasLight(before))) {
    for (const r of s.regions) {
      const n = r.beats.length;
      r.beats = r.beats.filter((b) => !(b.beat === "teach" && b.ref === "light"));
      if (!r.beats.length) r.beats = [{ beat: "intro", ref: "" }];
      if (r.lighting === "dark") (r.lighting = "night"), changes.push(`region ${r.id}: its light source is gone, so it is no longer dark`);
      else if (n !== r.beats.length) changes.push(`region ${r.id}: nothing to teach about light any more`);
    }
  }

  if (!changes.length) return { spec, changes };
  pruneDangling(s, () => {});
  return { spec: parseSpec(s), changes };
}
