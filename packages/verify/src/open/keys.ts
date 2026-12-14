/**
 * A story key with a source before the mission that gives it (issue #81, Fog and Rye: the Cannery
 * Key, which "Top of the Smokestack" hands out near the end, also lay in a strongbox of the Tar
 * Yards Depot, open two missions earlier).
 *
 * `earlyKeys` lists each item a key gate asks for (on a connection or an object; an items gate counts and has several sources)
 * that a story mission hands out (give_item or spawn_item in its stages or rewards). An object
 * holding that item is an early source unless it is shut until that mission (or a later one)
 * is done; so is a shop that sells it or an enemy that drops it.
 */
import type { Action, GameSpec, Quest } from "@gen/spec";
import type { Ctx } from "../context";

const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";
const hands = (q: Quest): Action[] => [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])].filter((a) => a.do === "give_item" || a.do === "spawn_item");

/** Missions at or after `id` in the story chain (those that require it, transitively, and itself). */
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
  /** The story mission that hands it out. */
  quest: string;
  /** Index into spec.objects of an object holding it, shut by nothing that waits for that mission. */
  objects: number[];
  shops: string[];
  drops: string[];
}

export function earlyKeys(spec: GameSpec): EarlyKey[] {
  const gated = new Set<string>();
  // Keys only: an `items` gate asks for a count and is meant to have several sources (code review of Milestone 2, M3).
  const add = (g: { kind: string; ref?: string } | undefined) => { if (g && g.kind === "key" && g.ref) gated.add(g.ref); };
  for (const r of spec.regions) for (const c of r.connections) add(c.gate);
  for (const ob of spec.objects) add(ob.gate);
  const out: EarlyKey[] = [];
  for (const item of gated) {
    const giver = spec.quests.find((q) => story(q) && hands(q).some((a) => a.ref === item));
    if (!giver) continue;
    const later = fromMission(spec, giver.id);
    // A holder inside a district this key opens the way into is found after the key was used, not before.
    const behind = new Set(spec.regions.flatMap((r) => r.connections.filter((c) => c.gate?.kind === "key" && c.gate.ref === item).map((c) => c.to)));
    const objects: number[] = [];
    spec.objects.forEach((ob, i) => {
      if (ob.item !== item || behind.has(ob.region)) return;
      // An object that is shut at all is not an open early source: a quest gate on that mission or a later one is
      // the settled form, and a holder behind a flag, a key or a tool has its own lock to answer for (compile's
      // settleKeySources leaves those alone, so reporting them would be an error nothing repairs).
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
    // One issue per source, each with a path that names it: a path of "" would let one known entry of a stored
    // game (VerifyOptions.known, keys code|path) cover every such issue of that game.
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
