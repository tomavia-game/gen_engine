import type { Block, Quest } from "@gen/spec";
import type { Ctx } from "../context";
import { givenAt, questsBefore, reachAt, type HeldSpec } from "./held";

const NATURAL = new Set(["tree", "plant", "rock", "ore", "soil"]);
const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";
const tierOf = (n: number | undefined) => Math.max(1, Math.round(n || 1));

export interface UnmineableStage {
  qi: number;
  si: number;
  quest: string;
  item: string;
  blocks: string[];
  tool: string;
  tier: number;
  best: number;
}

export const byHand = (b: Pick<Block, "tool" | "tier">): boolean => !b.tool || b.tool === "hand" || (b.tier ?? 0) <= 0;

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

function bestTier(s: HeldSpec, have: ReadonlySet<string>, kind: string): number {
  return Math.max(0, ...s.items.filter((i) => i.kind === "tool" && i.ref === kind && have.has(i.id)).map((i) => tierOf(i.n)));
}

export function stageBlocks(s: HeldSpec, ref: string): Block[] {
  return (s.blocks ?? []).filter((b) => NATURAL.has(b.kind) && b.abundance > 0 && (b.id === ref || b.drops.some((d) => d.item === ref)));
}

export function unmineableStages(s: HeldSpec): UnmineableStage[] {
  const out: UnmineableStage[] = [];
  if (!s.blocks?.length || !s.quests.some((q) => q.mission)) return out;
  s.quests.forEach((q, qi) => {
    if (!story(q)) return;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "gather") return;
      const text = (st.text ?? "").toLowerCase();
      const named = (b: Block) => Number(!!b.name && text.includes(b.name.toLowerCase().replace(/s$/, "")));
      const blocks = stageBlocks(s, o.ref).sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0) || named(b) - named(a));
      if (!blocks.length || blocks.some(byHand)) return;
      const item = blocks.some((b) => b.id === o.ref) ? (blocks[0]!.drops[0]?.item ?? o.ref) : o.ref;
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

export function checkUnmineableStages(ctx: Ctx): void {
  for (const f of unmineableStages(ctx.spec)) {
    const q = ctx.spec.quests[f.qi]!;
    ctx.add("open.stage_unmineable", `quests[${f.qi}].stages[${f.si}].objective`,
      `Stage ${f.si + 1} of ${q.id} gathers ${f.item} from ${f.blocks.join(", ")}, which need a ${f.tool} of tier ${f.tier}, but at that point no ${f.tool} of that tier can be made from what bare hands, the story's hand-outs and sources that do not run out give${f.best ? ` (the best is tier ${f.best})` : ""}.`,
      `Add a ${f.tool} of tier ${f.tier} made from what bare hands mine, or let ${f.blocks[0]} be mined by hand.`);
  }
}
