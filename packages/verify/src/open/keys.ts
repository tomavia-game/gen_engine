import type { Action, GameSpec, Quest } from "@gen/spec";
import type { Ctx } from "../context";

const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";
const hands = (q: Quest): Action[] => [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])].filter((a) => a.do === "give_item" || a.do === "spawn_item");

export function fromMission(spec: GameSpec, id: string): Set<string> {
  const out = new Set<string>([id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const q of spec.quests) if (!out.has(q.id) && (q.mission?.requires ?? []).some((r) => r.kind === "quest" && out.has(r.ref))) (out.add(q.id), (grew = true));
  }
  return out;
}

export interface EarlyKey {
  item: string;
  quest: string;
  objects: number[];
  shops: string[];
  drops: string[];
}

export function earlyKeys(spec: GameSpec): EarlyKey[] {
  const gated = new Set<string>();
  const add = (g: { kind: string; ref?: string } | undefined) => { if (g && g.kind === "key" && g.ref) gated.add(g.ref); };
  for (const r of spec.regions) for (const c of r.connections) add(c.gate);
  for (const ob of spec.objects) add(ob.gate);
  const out: EarlyKey[] = [];
  for (const item of gated) {
    const giver = spec.quests.find((q) => story(q) && hands(q).some((a) => a.ref === item));
    if (!giver) continue;
    const later = fromMission(spec, giver.id);
    const behind = new Set(spec.regions.flatMap((r) => r.connections.filter((c) => c.gate?.kind === "key" && c.gate.ref === item).map((c) => c.to)));
    const objects: number[] = [];
    spec.objects.forEach((ob, i) => {
      if (ob.item !== item || behind.has(ob.region)) return;
      if (ob.gate && !(ob.gate.kind === "quest" && !later.has(ob.gate.ref))) return;
      objects.push(i);
    });
    const shops = spec.npcs.filter((n) => n.shop.some((s) => s.item === item)).map((n) => n.id);
    const drops = [...spec.enemies, ...spec.bosses].filter((e) => (e.drops ?? []).some((d) => d.item === item)).map((e) => e.id);
    if (objects.length || shops.length || drops.length) out.push({ item, quest: giver.id, objects, shops, drops });
  }
  return out;
}

export function checkKeys(ctx: Ctx): void {
  const spec = ctx.spec;
  if (!spec.open) return;
  for (const k of earlyKeys(spec)) {
    for (const i of k.objects) {
      ctx.add("open.key_early", `objects[${i}].item`, `${spec.objects[i]!.name || spec.objects[i]!.id} holds ${k.item}, which mission ${k.quest} hands out; it can be had before that mission and opens its way early.`,
        `Shut the object until ${k.quest} is done (gate { kind: "quest", ref: "${k.quest}" }), or give it something else.`);
    }
    for (const id of k.shops) {
      const ni = spec.npcs.findIndex((n) => n.id === id);
      const si = spec.npcs[ni]!.shop.findIndex((x) => x.item === k.item);
      ctx.add("open.key_early", `npcs[${ni}].shop[${si}].item`, `${k.item}, which mission ${k.quest} hands out, can also be bought from ${id}, before that mission.`, `Leave the mission as its only source.`);
    }
    for (const id of k.drops) {
      const ei = spec.enemies.findIndex((e) => e.id === id);
      const bi = spec.bosses.findIndex((e) => e.id === id);
      const path = ei >= 0 ? `enemies[${ei}].drops` : `bosses[${bi}].drops`;
      ctx.add("open.key_early", path, `${k.item}, which mission ${k.quest} hands out, also drops from ${id}, before that mission.`, `Leave the mission as its only source.`);
    }
  }
}
