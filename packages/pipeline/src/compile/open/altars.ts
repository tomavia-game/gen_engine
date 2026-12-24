/**
 * An altar written as a giver (study round D, #169, the sky-islands game that failed in rounds A, B and D).
 *
 * In the engine an altar TAKES its item: it can be used only while the player holds one. The model wrote four
 * shrine bells as altars whose item is the chime each "gives when rung", and a door that opens for four chimes.
 * Nothing in the game gave a chime, so no shrine could ever be used: every "ring the shrine" stage stood still
 * for a minute, the ladder cut one such mission per full run, and the build ran out of runs.
 *
 * The settle: an altar whose item nothing in the game hands out is what the model meant, a thing that gives.
 *  - one a mission stage asks the player to use stays an altar that asks for nothing (an altar without an item
 *    is used once, freely, and counts for the stage as before), and the stage hands over the item when it is
 *    done. It is not turned into a switch: a district's switches are read by its gates, and the static solver
 *    then found no way through this very game;
 *  - one no stage names becomes a chest holding the item.
 * An altar whose item has a source anywhere (a shop, a drop, a chest, a recipe, a hand-out, the start items)
 * is a real altar and is left alone. Compile only: a stored game is untouched.
 */
import type { Action, GameSpec, Rule } from "@gen/spec";
import { clip } from "../../util/text";

type Spec = Partial<Pick<GameSpec, "items">> & Pick<GameSpec, "player" | "npcs" | "quests" | "objects" | "enemies" | "bosses" | "regions"> & { recipes?: GameSpec["recipes"]; blocks?: GameSpec["blocks"]; rules?: GameSpec["rules"]; dialogues?: GameSpec["dialogues"] };

/** Object types that hand the player their item (as @gen/verify supply.ts GIVING_OBJECTS). */
const GIVING = new Set(["chest", "pickup", "breakable"]);

/** Items something in the game hands to the player. An altar's own item is not one: an altar takes it. */
export function handedOut(s: Spec): Set<string> {
  const out = new Set<string>();
  const acts = (list: readonly Action[] | undefined) => { for (const a of list ?? []) if ((a.do === "give_item" || a.do === "spawn_item") && a.ref) out.add(a.ref); };
  for (const i of s.player.items) out.add(i.item);
  for (const n of s.npcs) for (const x of n.shop) out.add(x.item);
  const altarItem = new Map(s.objects.filter((o) => o.type === "altar" && o.item).map((o) => [o.id, o.item]));
  for (const q of s.quests) {
    acts(q.rewards);
    for (const st of q.stages) {
      // What a stage hands over for using an altar is no source of the item that altar takes: the player
      // would need it to earn it (the sky game's shrines, each "giving" the chime it asks for).
      const taken = st.objective.type === "activate" ? altarItem.get(st.objective.ref) : undefined;
      acts((st.then ?? []).filter((a) => !(taken && a.ref === taken)));
      acts(st.begin);
    }
  }
  for (const r of s.rules ?? []) acts((r as { do?: Action[] }).do);
  // What a character hands over in talk ("Take this offering to the shrine") is a source like any other.
  for (const d of s.dialogues ?? []) for (const n of d.nodes) { acts(n.do); for (const c of n.choices) acts(c.do); }
  for (const o of s.objects) if (o.item && GIVING.has(o.type)) out.add(o.item);
  for (const e of [...s.enemies, ...s.bosses]) for (const d of (e as { drops?: { item: string }[] }).drops ?? []) out.add(d.item);
  for (const r of s.regions) for (const b of r.beats) if ((b.beat === "treasure" || b.beat === "secret") && b.ref) out.add(b.ref);
  for (const r of s.recipes ?? []) out.add(r.item);
  for (const b of s.blocks ?? []) for (const d of b.drops) out.add(d.item);
  return out;
}

type WorldObject = GameSpec["objects"][number];

const gives = (acts: readonly Action[], item: string) => acts.some((a) => a.do === "give_item" && a.ref === item);
const words = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export const givingRule = (rules: readonly Rule[] | undefined, o: Pick<WorldObject, "id">, item: string): Rule | undefined =>
  (rules ?? []).find((r) => r.on === "interact" && r.ref === o.id && gives(r.do, item));

export function sharedTail(a: string, b: string): string {
  const [x, y] = [words(a), words(b)];
  let n = 0;
  while (n < x.length && n < y.length && x[x.length - 1 - n] === y[y.length - 1 - n]) n++;
  return x.slice(x.length - n).join(" ");
}

export function giveRuleFor(rules: Rule[], o: WorldObject, item: { id: string; name: string }): Rule {
  let id = `use_${o.id}`;
  for (let n = 2; rules.some((r) => r.id === id); n++) id = `use_${o.id}_${n}`;
  const text = clip(`You got a ${item.name} at the ${o.name || "altar"}.`.replace(/\ba ([AEIOU])/, "an $1").replace("the The ", "the "), 120);
  return {
    id, on: "interact", ref: o.id, n: 0, if: [], once: true,
    do: [{ do: "give_item", ref: item.id, n: 1, at: "", text: "" }, { do: "toast", ref: "", n: 0, at: "", text }],
  };
}

function settleRuledGivers(s: Spec, fix: (m: string) => void): void {
  const rules = s.rules;
  if (!rules) return;
  const delivered = (o: WorldObject) => s.quests.some((q) => q.stages.some((st) => st.objective.type === "deliver" && st.objective.to === o.id));
  const altars = s.objects.filter((o) => o.type === "altar" && o.item && !delivered(o));
  for (const lead of altars.filter((o) => givingRule(rules, o, o.item))) {
    const id = lead.item;
    if (!id) continue;
    const item = s.items?.find((i) => i.id === id);
    const alike = altars.filter((o) => {
      if (o === lead || o.item !== id) return false;
      if (givingRule(rules, o, id)) return true;
      const tail = sharedTail(o.name, lead.name);
      return !!tail && (tail.includes(" ") || ` ${words(item?.desc ?? "").join(" ")} `.includes(` ${tail} `));
    });
    for (const o of [lead, ...alike]) {
      o.item = "";
      const own = givingRule(rules, o, id);
      if (own) own.if = own.if.filter((c) => !(o.flag && c.test === "flag" && c.ref === o.flag && c.op === "not"));
      else rules.push(giveRuleFor(rules, o, item ?? { id, name: id.replace(/_/g, " ") }));
      for (const q of s.quests) for (const st of q.stages) {
        if (st.objective.type === "activate" && st.objective.ref === o.id && gives(st.then, id)) st.then = st.then.filter((a) => !(a.do === "give_item" && a.ref === id));
      }
      fix(`object ${o.id}: an altar that ${o === lead ? "its own rule makes a giver of" : `is one of the ${lead.name}'s kind, which gives`} ${id} took ${id} instead (an altar takes its item); it asks for nothing and gives one when used`);
    }
  }
}

/**
 * `also`: items with a source this list cannot see from the spec's parts (what animals drop when hunted).
 * Called after the rule that puts down what a collect or deliver stage needs (`settleMissionItems`): a real
 * altar whose offering nothing gave has its offering by then, and stays an altar that takes it.
 */
export function settleGivingAltars(s: Spec, fix: (m: string) => void, also: readonly string[] = []): void {
  settleRuledGivers(s, fix);
  const given = handedOut(s);
  for (const id of also) given.add(id);
  for (const o of s.objects) {
    if (o.type !== "altar" || !o.item || given.has(o.item)) continue;
    // A delivery to the altar is a real altar's work, whatever its own item.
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
