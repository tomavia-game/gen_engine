import type { Action, GameSpec } from "@gen/spec";

type Spec = Pick<GameSpec, "player" | "npcs" | "quests" | "objects" | "enemies" | "bosses" | "regions"> & { recipes?: GameSpec["recipes"]; blocks?: GameSpec["blocks"]; rules?: GameSpec["rules"]; dialogues?: GameSpec["dialogues"] };

const GIVING = new Set(["chest", "pickup", "breakable"]);

export function handedOut(s: Spec): Set<string> {
  const out = new Set<string>();
  const acts = (list: readonly Action[] | undefined) => { for (const a of list ?? []) if ((a.do === "give_item" || a.do === "spawn_item") && a.ref) out.add(a.ref); };
  for (const i of s.player.items) out.add(i.item);
  for (const n of s.npcs) for (const x of n.shop) out.add(x.item);
  const altarItem = new Map(s.objects.filter((o) => o.type === "altar" && o.item).map((o) => [o.id, o.item]));
  for (const q of s.quests) {
    acts(q.rewards);
    for (const st of q.stages) {
      const taken = st.objective.type === "activate" ? altarItem.get(st.objective.ref) : undefined;
      acts((st.then ?? []).filter((a) => !(taken && a.ref === taken)));
      acts(st.begin);
    }
  }
  for (const r of s.rules ?? []) acts((r as { do?: Action[] }).do);
  for (const d of s.dialogues ?? []) for (const n of d.nodes) { acts(n.do); for (const c of n.choices) acts(c.do); }
  for (const o of s.objects) if (o.item && GIVING.has(o.type)) out.add(o.item);
  for (const e of [...s.enemies, ...s.bosses]) for (const d of (e as { drops?: { item: string }[] }).drops ?? []) out.add(d.item);
  for (const r of s.regions) for (const b of r.beats) if ((b.beat === "treasure" || b.beat === "secret") && b.ref) out.add(b.ref);
  for (const r of s.recipes ?? []) out.add(r.item);
  for (const b of s.blocks ?? []) for (const d of b.drops) out.add(d.item);
  return out;
}

export function settleGivingAltars(s: Spec, fix: (m: string) => void, also: readonly string[] = []): void {
  const given = handedOut(s);
  for (const id of also) given.add(id);
  for (const o of s.objects) {
    if (o.type !== "altar" || !o.item || given.has(o.item)) continue;
    if (s.quests.some((q) => q.stages.some((st) => st.objective.type === "deliver" && st.objective.to === o.id))) continue;
    const item = o.item;
    const stages = s.quests.flatMap((q) => q.stages.filter((st) => st.objective.type === "activate" && st.objective.ref === o.id).map((st) => ({ q, st })));
    if (stages.length) {
      o.item = "";
      const { q, st } = stages[0]!;
      if (!(st.then ?? []).some((a) => a.do === "give_item" && a.ref === item)) st.then = [...(st.then ?? []), { do: "give_item", ref: item, n: 1, at: "", text: "" }];
      fix(`object ${o.id}: an altar whose item ${item} nothing gives (an altar takes its item) asks for nothing; mission ${q.id} hands over ${item} when it is used`);
    } else {
      o.type = "chest";
      fix(`object ${o.id}: an altar whose item ${item} nothing gives (an altar takes its item) is a chest that holds it`);
    }
  }
}
