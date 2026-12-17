/**
 * A story stage that asks the player to mine a block nobody can mine at that point (issue #279, Last Ferry Out).
 *
 * "Gather 6 Scrap from Scrap Heaps": the Scrap Heap needs a pick of tier 1, the only pick was a Crowbar made of
 * Scrap at a Workbench made of Scrap, and the model's "wood pick" recipe had become a Scrap recipe. A gather stage
 * counts only what is mined, harvested or hunted during it (the sim's `gathered`), so a pickup of the item never
 * advances it: the block has to be broken with a tool of its class and tier.
 *
 * `open.source_loop` (held.ts `sourceLoops`) did not see it, for two reasons: it asks whether the stage's ITEM is in
 * reach, not whether the stage's BLOCK can be mined; and its reach counts every one-off source as a supply, so the
 * two breakable radio boxes holding Scrap closed the Crowbar's chain as sets (Scrap, then Planks, a Workbench, the
 * Crowbar), though two boxes cannot pay the nine Scrap that chain costs.
 *
 * The reading here: the stage's blocks are the natural blocks that drop its item (or the block it names). The stage
 * is fine when one of them is mined by hand, when an animal gives the item, or when a tool of the block's class and
 * tier is in reach at that point of the story (held.ts `givenAt` and `reachAt`) without counting the one-off
 * sources (chests, pickups, breakables, treasure, loot, dialogue gifts) of the item the stage gathers: a tool whose
 * making needs that item can only be bootstrapped from a source that runs dry. Pure and deterministic; used by
 * verify's `open.stage_unmineable` and by compile (pipeline compile/open/rungs.ts `settleStageTools`).
 */
import type { Block, Quest } from "@gen/spec";
import type { Ctx } from "../context";
import { givenAt, questsBefore, reachAt, type HeldSpec } from "./held";

const NATURAL = new Set(["tree", "plant", "rock", "ore", "soil"]);
const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";
const tierOf = (n: number | undefined) => Math.max(1, Math.round(n || 1));

/** A story gather stage none of whose blocks can be mined at that point. */
export interface UnmineableStage {
  qi: number;
  si: number;
  quest: string;
  /** The item the stage gathers. */
  item: string;
  /** The stage's blocks, lowest tier first (at one tier, a block the stage's line names first). */
  blocks: string[];
  /** The tool class and tier of the lowest block. */
  tool: string;
  tier: number;
  /** The highest tier of that class the player can hold there (0: none). */
  best: number;
}

/** True when a block asks for no tool (bare hands, or tier 0). */
export const byHand = (b: Pick<Block, "tool" | "tier">): boolean => !b.tool || b.tool === "hand" || (b.tier ?? 0) <= 0;

/** The spec without the one-off sources of `item` (see the file comment). */
function withoutOneOff(s: HeldSpec, item: string): HeldSpec {
  const drop = <T>(xs: T[] | undefined, keep: (x: T) => boolean) => (xs ? xs.filter(keep) : xs);
  return {
    ...s,
    objects: drop(s.objects, (o) => o.item !== item),
    regions: s.regions?.map((r) => ({ ...r, beats: r.beats.filter((b) => !(b.beat === "treasure" && b.ref === item)) })),
    dialogues: s.dialogues?.map((d) => ({ ...d, nodes: d.nodes.map((n) => ({ ...n, do: n.do.filter((a) => !(a.do === "give_item" && a.ref === item)), choices: n.choices.map((c) => ({ ...c, do: c.do.filter((a) => !(a.do === "give_item" && a.ref === item)) })) })) })),
    ...(s.open?.explore ? { open: { ...s.open, explore: { ...s.open.explore, loot: (s.open.explore.loot ?? []).filter((x) => x !== item) } } } : {}),
  } as HeldSpec;
}

/** The highest tier of tool class `kind` held in `have` (0: none). */
function bestTier(s: HeldSpec, have: ReadonlySet<string>, kind: string): number {
  return Math.max(0, ...s.items.filter((i) => i.kind === "tool" && i.ref === kind && have.has(i.id)).map((i) => tierOf(i.n)));
}

/** The blocks a gather stage asks to mine: natural blocks dropping its item, or the block its ref names. */
export function stageBlocks(s: HeldSpec, ref: string): Block[] {
  return (s.blocks ?? []).filter((b) => NATURAL.has(b.kind) && b.abundance > 0 && (b.id === ref || b.drops.some((d) => d.item === ref)));
}

/** Story gather stages none of whose blocks the player can mine at that point (see the file comment). In spec order. */
export function unmineableStages(s: HeldSpec): UnmineableStage[] {
  const out: UnmineableStage[] = [];
  if (!s.blocks?.length || !s.quests.some((q) => q.mission)) return out;
  s.quests.forEach((q, qi) => {
    if (!story(q)) return;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "gather") return;
      // Lowest tier first; at one tier, a block the stage's line names first ("from Scrap Heaps").
      const text = (st.text ?? "").toLowerCase();
      const named = (b: Block) => Number(!!b.name && text.includes(b.name.toLowerCase().replace(/s$/, "")));
      const blocks = stageBlocks(s, o.ref).sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0) || named(b) - named(a));
      if (!blocks.length || blocks.some(byHand)) return;
      const item = blocks.some((b) => b.id === o.ref) ? (blocks[0]!.drops[0]?.item ?? o.ref) : o.ref;
      // An animal that gives it is hunted: a gather stage counts that too.
      if ((s.creatures ?? []).some((c) => c.drops.some((d) => d.item === item))) return;
      const given = givenAt(s, { quest: q.id, stage: si });
      const have = reachAt(withoutOneOff(s, item), given, questsBefore(s, q.id));
      if (blocks.some((b) => bestTier(s, have, b.tool) >= (b.tier ?? 0))) return;
      const low = blocks[0]!;
      out.push({ qi, si, quest: q.id, item, blocks: blocks.map((b) => b.id), tool: low.tool, tier: low.tier ?? 0, best: bestTier(s, have, low.tool) });
    });
  });
  return out;
}

/**
 * `open.stage_unmineable` (issue #279): a warning, so stored games keep the verdict they were published with; compile
 * mends it in every new game (rungs.ts `settleStageTools`). The playtest bot can still pass such a stage by finding
 * the one-off sources (it did in Last Ferry Out); a person following the recipes cannot.
 */
export function checkUnmineableStages(ctx: Ctx): void {
  for (const f of unmineableStages(ctx.spec)) {
    const q = ctx.spec.quests[f.qi]!;
    ctx.add("open.stage_unmineable", `quests[${f.qi}].stages[${f.si}].objective`,
      `Stage ${f.si + 1} of ${q.id} gathers ${f.item} from ${f.blocks.join(", ")}, which need a ${f.tool} of tier ${f.tier}, but at that point no ${f.tool} of that tier can be made from what bare hands, the story's hand-outs and sources that do not run out give${f.best ? ` (the best is tier ${f.best})` : ""}.`,
      `Add a ${f.tool} of tier ${f.tier} made from what bare hands mine, or let ${f.blocks[0]} be mined by hand.`);
  }
}
