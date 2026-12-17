/**
 * A material that runs dry (study round D, Last Ferry Out, #279 to #281; the prevention asked for with them).
 *
 * The playtest bot proves that a path exists. A person does not walk that path: they follow the guide, craft in
 * another order, spend what they hold. In Last Ferry Out the first story stage asks for Scrap. Scrap falls from
 * two breakable radio boxes; every other source of it needs a tool or a recipe that costs Scrap first (the trees
 * need a Hatchet made of Scrap, the Scrap Heaps a pick made of Scrap, the one recipe for Scrap needs Planks made
 * of Scrap). The bot broke the boxes and spent the Scrap in the one order that works. The player made Planks
 * first, as the guide said, and stood with 4 Planks, no Scrap and nothing left in the world to get any from.
 * `open.source_loop` saw nothing: the boxes are a source, so the stage is "in reach".
 *
 * `runsDry` asks the stricter question for the stages of the survival loop (gather, craft, build) of a story
 * mission: can the stage's item be had from sources that LAST? A source lasts when the player can come back to
 * it: a natural block that grows in an open district, a shop, an animal, a recipe whose inputs last. It does not
 * last when it is used up: an object that holds the item, a treasure, searched loot, a hand-out of the story or
 * of talk, a start item. What is never consumed may come from anywhere: an item no recipe takes as an input (a
 * tool, a key) is as good from a chest as from a forge. A stage whose item is in reach only through sources
 * that run out, for something recipes consume, is reported as `open.source_runs_dry`: one wrong craft and the
 * player is stuck for good, whatever the bot proved.
 *
 * Pure and deterministic. It leans on `givenAt` and `reachAt` (held.ts), so "open district", "tool held" and
 * "recipe known" mean here what they mean for `open.source_loop`.
 */
import type { GameSpec, Quest } from "@gen/spec";
import type { Ctx } from "../context";
import { givenAt, questsBefore, reachAt, type HeldSpec } from "./held";

const NATURAL = new Set(["tree", "plant", "rock", "ore", "soil"]);
const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";

export interface RunsDry {
  qi: number;
  si: number;
  quest: string;
  /** What the stage asks for. */
  item: string;
  /** The consumed things on its way that only sources that run out give, the item itself first when it is one. */
  materials: string[];
  /** Those sources, in plain words: "2 objects that hold scrap (looter_radio_box_a, ...)", "a hand-out of the story". */
  from: string[];
}

/** The item a gather, craft or build stage is about, or "". */
function loopItem(s: HeldSpec, q: Quest, si: number): string {
  const o = q.stages[si]!.objective;
  const item = o.type === "gather" || o.type === "craft" ? o.ref : o.type === "build" ? ((s.blocks ?? []).find((b) => b.id === o.ref)?.item ?? "") : "";
  return item && s.items.some((i) => i.id === item) ? item : "";
}

/**
 * Sources that are used up: what they give, and how to name them. With `story` false, only those that wait on
 * nothing the story orders (objects, treasures, loot, talk): the story's own hand-outs are read per point by
 * `givenAt`.
 */
function spent(s: HeldSpec, story = true): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const add = (item: string, what: string) => item && out.set(item, [...(out.get(item) ?? []), what]);
  const holders = new Map<string, string[]>();
  for (const o of s.objects ?? []) if (o.item) holders.set(o.item, [...(holders.get(o.item) ?? []), o.id]);
  for (const [item, ids] of holders) add(item, `${ids.length} ${ids.length > 1 ? "objects that hold" : "object that holds"} it (${ids.slice(0, 3).join(", ")}${ids.length > 3 ? ", ..." : ""})`);
  for (const r of s.regions ?? []) for (const b of r.beats) if (b.beat === "treasure" && b.ref) add(b.ref, `a treasure in ${r.id}`);
  for (const id of s.open?.explore?.loot ?? []) add(id, "the loot of searched buildings");
  for (const d of s.dialogues ?? []) for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "give_item") add(a.ref, "a hand-out in talk");
  if (!story) return out;
  for (const i of s.player.items) add(i.item, "the start items");
  for (const q of s.quests) for (const a of [...q.rewards, ...q.stages.flatMap((st) => [...(st.then ?? []), ...(st.begin ?? [])])]) if ((a.do === "give_item" || a.do === "spawn_item") && a.ref) add(a.ref, `a hand-out of ${q.id}`);
  return out;
}

/** The item and everything on its way: recipe inputs and stations, and the tools of the blocks that drop it, all the way down. */
function wayOf(s: HeldSpec, item: string): Set<string> {
  const out = new Set<string>([item]);
  const blocks = s.blocks ?? [];
  const todo = [item];
  const add = (x: string) => { if (x && !out.has(x)) (out.add(x), todo.push(x)); };
  while (todo.length) {
    const cur = todo.pop()!;
    for (const r of s.recipes ?? []) {
      if (r.item !== cur) continue;
      for (const i of r.inputs) add(i.item);
      if (r.station) add(blocks.find((b) => b.id === r.station)?.item ?? "");
    }
    for (const b of blocks) {
      if (!NATURAL.has(b.kind) || b.abundance <= 0 || !b.drops.some((d) => d.item === cur) || !b.tool || b.tool === "hand") continue;
      for (const t of s.items) if (t.kind === "tool" && t.ref === b.tool) add(t.id);
    }
  }
  return out;
}

/** The natural blocks that drop `item` and grow where the story starts or anywhere (the ones a mend can open by hand), easiest first. */
export function lastingBlocks(s: HeldSpec, item: string): string[] {
  return (s.blocks ?? [])
    .filter((b) => NATURAL.has(b.kind) && b.abundance > 0 && b.drops.some((d) => d.item === item) && (!b.regions?.length || b.regions.includes(s.start)))
    .sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0))
    .map((b) => b.id);
}

export function runsDry(s: HeldSpec): RunsDry[] {
  const out: RunsDry[] = [];
  const blocks = s.blocks ?? [];
  const recipes = s.recipes ?? [];
  if (!s.quests.some((q) => q.mission) || (!blocks.length && !recipes.length)) return out;
  const designed = (item: string) => recipes.some((r) => r.item === item) || blocks.some((b) => NATURAL.has(b.kind) && b.abundance > 0 && b.drops.some((d) => d.item === item));
  const consumed = new Set(recipes.flatMap((r) => r.inputs.map((i) => i.item)));
  const shops = new Set(s.npcs.flatMap((n) => n.shop.map((x) => x.item)));
  const used = spent(s);
  const free = spent(s, false);
  // The same game with every source that runs out taken away (animals stay: they come back).
  const lean: HeldSpec = {
    ...s,
    objects: [],
    dialogues: [],
    regions: (s.regions ?? []).map((r) => ({ ...r, beats: r.beats.filter((b) => b.beat !== "treasure") })) as HeldSpec["regions"],
    ...(s.open ? { open: { ...s.open, ...(s.open.explore ? { explore: { ...s.open.explore, loot: [] } } : {}) } as HeldSpec["open"] } : {}),
  };
  const told = new Set<string>();
  s.quests.forEach((q, qi) => {
    if (!story(q)) return;
    const done = questsBefore(s, q.id);
    for (let si = 0; si < q.stages.length; si++) {
      const item = loopItem(s, q, si);
      if (!item || !designed(item)) continue;
      const given = givenAt(s, { quest: q.id, stage: si });
      const have = reachAt(s, given, done);
      if (!have.has(item)) continue; // open.source_loop's finding
      // What lasts at this point: shop stock, and of everything else in reach only what no recipe consumes.
      const seeds = new Set<string>([...shops, ...[...given, ...free.keys()].filter((x) => !consumed.has(x))]);
      const lasting = reachAt(lean, seeds, done);
      if (lasting.has(item)) continue;
      // What the item is made of or mined with, all the way down; of that, what recipes consume and nothing lasting gives.
      const way = wayOf(s, item);
      const materials = [...way].filter((m) => consumed.has(m) && have.has(m) && !lasting.has(m) && used.has(m));
      if (!materials.length) continue;
      // Said once per material: the first story stage that meets it.
      if (materials.every((m) => told.has(m))) continue;
      for (const m of materials) told.add(m);
      out.push({ qi, si, quest: q.id, item, materials, from: materials.map((m) => `${m}: ${[...new Set(used.get(m) ?? [])].slice(0, 3).join("; ")}`) });
    }
  });
  return out;
}

/** `open.source_runs_dry`: see the file comment. */
export function checkRunsDry(ctx: Ctx): void {
  for (const d of runsDry(ctx.spec)) {
    const q = ctx.spec.quests[d.qi]!;
    ctx.add("open.source_runs_dry", `quests[${d.qi}].stages[${d.si}].objective`,
      `Stage ${d.si + 1} of ${q.id} needs ${d.item}, and at that point of the story ${d.materials.join(" and ")} can be had only from sources that run out (${d.from.join(" | ")}); every lasting source needs ${d.materials[0]} first. A player who spends it in another order than the playtest did is stuck.`,
      `Give ${d.materials[0]} a source that lasts and needs nothing made of it: a block mined by hand that grows in an open district, or a shop.`);
  }
}
