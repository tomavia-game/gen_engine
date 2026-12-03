/**
 * The mission plan's injections must agree with what real play can hold (docs/OPENWORLD.md,
 * "Mission starts"): every flag and gate key a mission start injects has a source a player
 * reaches by then, or the per-mission playtest would prove a mission from a start no player
 * can be in (a finale "won" behind a gate nothing opens).
 *
 * Sources of a flag: the actions of missions done before (rewards, stage begin and then
 * actions), the objects the sim lets set it (switches, plates, altars, torches, campfires),
 * dialogue, rule and behavior actions. Sources of a
 * key (an item a gate or door asks for): start items, shops, chests and pickups, the treasure
 * written on a region (the generators put a chest holding it there), recipes, enemy and boss
 * drops, block drops, and the hand-outs of missions done before.
 */
import type { Action, GameSpec } from "@gen/spec";
import type { Ctx } from "../context";
import type { MissionPlan } from "./plan";

/** Object types whose use sets their flag in the sim: switches, plates, altars, torches and campfires. */
const FLAG_OBJECTS = new Set(["switch", "pressure_plate", "altar", "torch", "campfire"]);

const actionsOf = (q: GameSpec["quests"][number]): Action[] => [...q.rewards, ...q.stages.flatMap((s) => [...(s.begin ?? []), ...(s.then ?? [])])];

export function checkPlanSources(ctx: Ctx, spec: GameSpec, plan: MissionPlan): void {
  if (!plan.won) return;
  // Sources outside the mission chain, available whenever their place is reached.
  const flagFree = new Set<string>();
  // Only the objects the sim lets set their flag (objects/index.ts in @gen/sim): the solver counts any object
  // with a flag, so a breakable or a chest carrying one would credit a flag no player can ever set.
  for (const o of spec.objects) if (o.flag && FLAG_OBJECTS.has(o.type)) flagFree.add(o.flag);
  for (const d of spec.dialogues) for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "set_flag") flagFree.add(a.ref);
  for (const r of spec.rules) for (const a of r.do) if (a.do === "set_flag") flagFree.add(a.ref);
  for (const b of spec.behaviors ?? []) for (const st of (b as { states?: { do?: string; ref?: string }[] }).states ?? []) if (st.do === "set_flag" && st.ref) flagFree.add(st.ref);
  for (const q of spec.quests) if (!q.mission) for (const a of actionsOf(q)) if (a.do === "set_flag") flagFree.add(a.ref);
  const itemFree = new Set<string>(spec.player.items.map((i) => i.item));
  for (const n of spec.npcs) for (const s of n.shop) itemFree.add(s.item);
  for (const o of spec.objects) if (o.item) itemFree.add(o.item);
  // A treasure beat is a chest in its region (worldgen places it; the solver's model counts it the same way).
  for (const r of spec.regions) for (const b of r.beats) if (b.beat === "treasure" && b.ref) itemFree.add(b.ref);
  for (const r of spec.recipes ?? []) itemFree.add(r.item);
  for (const e of [...spec.enemies, ...spec.bosses]) for (const d of (e as { drops?: { item: string }[] }).drops ?? []) itemFree.add(d.item);
  for (const b of spec.blocks ?? []) for (const d of b.drops) itemFree.add(d.item);
  for (const d of spec.dialogues) for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "give_item") itemFree.add(a.ref);
  for (const q of spec.quests) if (!q.mission) for (const a of actionsOf(q)) if (a.do === "give_item" || a.do === "spawn_item") itemFree.add(a.ref);
  const gateKeys = new Set<string>();
  for (const g of [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)]) if (g && (g.kind === "key" || g.kind === "items")) gateKeys.add(g.ref);

  const reported = new Set<string>();
  for (const start of plan.missions) {
    const done = spec.quests.filter((q) => start.questsDone.includes(q.id));
    const flags = new Set(flagFree);
    const items = new Set(itemFree);
    for (const q of done) for (const a of actionsOf(q)) {
      if (a.do === "set_flag") flags.add(a.ref);
      if (a.do === "give_item" || a.do === "spawn_item") items.add(a.ref);
    }
    const qi = spec.quests.findIndex((q) => q.id === start.quest);
    for (const f of start.flags) {
      if (flags.has(f) || reported.has(`f:${f}`)) continue;
      reported.add(`f:${f}`);
      ctx.add("open.plan_unsourced", `quests[${qi}]`,
        `Mission ${start.quest} is planned from a start holding flag ${f}, but nothing a player does before it sets ${f}: its playtest would start where no player can be.`,
        `Set ${f} in a mission before ${start.quest} (a reward), or remove the gate or condition that needs it.`);
    }
    for (const it of Object.keys(start.items)) {
      if (!gateKeys.has(it) || items.has(it) || reported.has(`i:${it}`)) continue;
      reported.add(`i:${it}`);
      ctx.add("open.plan_unsourced", `quests[${qi}]`,
        `Mission ${start.quest} is planned from a start holding ${it}, which a gate asks for, but nothing a player does before it gives ${it}: its playtest would start where no player can be.`,
        `Give ${it} in a mission before ${start.quest} (a reward), or remove the gate that needs it.`);
    }
  }
}
