/**
 * The survival tool ladder, tier by tier (docs/OPENWORLD.md, "What compile fills in"; issue #34).
 *
 * A survival game is a ladder: the tier 1 tool mines what makes the tier 2 tool, which opens the seal in front
 * of the next district, and so on. Models writing a setting the reference game does not cover (an ice shelf, a
 * wreck) invent their own blocks, and the rungs do not always meet: the material of a tier's tool grows only
 * behind that tier's own seal, or needs that tier to mine. `alignToolLadder` plays the ladder forward from bare
 * hands, district by district, and mends the first rung that does not meet with the smallest change that keeps
 * the ladder: the block the missing material comes from also grows in front of the seal, or (when it is in
 * reach but too hard) is lowered by one tier; then it plays the ladder again. It never flattens tiers wholesale.
 *
 * `toolLadder` is the same play without changes: which tools stay out of reach and why, used by the repair
 * ladder to tell a tool dead end from any other unreachable win (stages/open-ladder.ts, stripStatic).
 */
import type { Block, GameSpec, Item, Recipe } from "@gen/spec";

const NATURAL = new Set(["tree", "plant", "rock", "ore", "soil"]);

type LadderSpec = Pick<GameSpec, "items" | "npcs" | "quests" | "player" | "start" | "regions"> & { blocks?: Block[]; recipes?: Recipe[]; rules?: GameSpec["rules"] };

/** A tool out of reach and the natural materials its recipe chain still lacks. */
export interface LadderGap {
  tool: Item;
  lacks: string[];
}

export interface LadderPlay {
  have: Set<string>;
  open: Set<string>;
  gaps: LadderGap[];
}

const tierOf = (t: Item) => Math.max(1, Math.round(t.n || 1));

/** What the player is handed outside mining and crafting: start items, shop stock, give_item and spawn_item. */
function givenItems(s: LadderSpec): Set<string> {
  const given = new Set<string>([...s.player.items.map((i) => i.item), ...s.npcs.flatMap((n) => n.shop.map((x) => x.item))]);
  const acts = [
    ...s.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((st) => [...(st.then ?? []), ...(st.begin ?? [])])]),
    ...(s.rules ?? []).flatMap((r) => r.do),
  ];
  for (const a of acts) if (a.do === "give_item" || a.do === "spawn_item") given.add(a.ref);
  return given;
}

/**
 * Plays the tool ladder forward: districts open through ungated ways and tool gates the tools held meet (other
 * gates count as open: their own passes prove them), natural blocks of open districts are mined with the tools
 * held, recipes are made once their inputs and station are held. Returns what is held, the districts open and
 * the tools still out of reach with the natural materials each lacks.
 */
/**
 * The tools the game needs: the lowest tool meeting each tool gate (on a way or an object), the lowest tool
 * mining each natural block whose drop a recipe or a mission needs, and every tool a mission stage names.
 */
export function neededTools(s: LadderSpec & { objects?: GameSpec["objects"] }): Set<string> {
  const tools = s.items.filter((i) => i.kind === "tool").sort((a, b) => tierOf(a) - tierOf(b));
  const out = new Set<string>();
  const lowest = (kind: string, tier: number) => tools.find((t) => t.ref === kind && tierOf(t) >= tier);
  const gates = [...s.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...(s.objects ?? []).map((o) => o.gate)];
  for (const g of gates) if (g?.kind === "tool") { const t = lowest(g.ref, g.n); if (t) out.add(t.id); }
  const wanted = new Set<string>((s.recipes ?? []).flatMap((r) => r.inputs.map((x) => x.item)));
  for (const q of s.quests) for (const st of q.stages) {
    const o = st.objective;
    if (["gather", "collect", "craft", "deliver"].includes(o.type)) wanted.add(o.ref);
    if (tools.some((t) => t.id === o.ref)) out.add(o.ref);
  }
  for (const b of s.blocks ?? []) {
    if (!NATURAL.has(b.kind) || !b.tool || b.tool === "hand" || (b.tier ?? 0) < 1 || !b.drops.some((d) => wanted.has(d.item))) continue;
    const t = lowest(b.tool, b.tier);
    if (t) out.add(t.id);
  }
  return out;
}

export function toolLadder(s: LadderSpec): LadderPlay {
  const blocks = s.blocks ?? [];
  const recipes = s.recipes ?? [];
  const tools = s.items.filter((i) => i.kind === "tool");
  const have = givenItems(s);
  const open = new Set<string>([s.start]);
  const holds = (kind: string, tier: number) => tier <= 0 || tools.some((t) => have.has(t.id) && t.ref === kind && tierOf(t) >= tier);
  const minable = (b: Block) => !b.tool || b.tool === "hand" || holds(b.tool, b.tier ?? 0);
  const grows = (b: Block) => (b.regions?.length ? b.regions.some((r) => open.has(r)) : open.has(s.start));
  for (let changed = true; changed; ) {
    changed = false;
    for (const r of s.regions) {
      if (!open.has(r.id)) continue;
      for (const c of r.connections) {
        if (open.has(c.to)) continue;
        if (c.gate?.kind === "tool" && !holds(c.gate.ref, c.gate.n)) continue;
        open.add(c.to);
        changed = true;
      }
    }
    for (const b of blocks) {
      if (!NATURAL.has(b.kind) || b.abundance <= 0 || !grows(b) || !minable(b)) continue;
      for (const d of b.drops) if (!have.has(d.item)) (have.add(d.item), (changed = true));
    }
    for (const r of recipes) {
      if (have.has(r.item)) continue;
      const st = r.station ? blocks.find((b) => b.id === r.station) : undefined;
      if (r.station && (!st || !st.item || !have.has(st.item))) continue;
      if (r.inputs.every((x) => have.has(x.item))) (have.add(r.item), (changed = true));
    }
  }
  const gaps: LadderGap[] = [];
  for (const tool of [...tools].sort((a, b) => tierOf(a) - tierOf(b))) {
    if (have.has(tool.id)) continue;
    gaps.push({ tool, lacks: [...lacking(tool.id, have, blocks, recipes)] });
  }
  return { have, open, gaps };
}

/** The natural drops making `item` still lacks: its first recipe's inputs and station, recursively, not yet held. */
function lacking(item: string, have: Set<string>, blocks: Block[], recipes: Recipe[], seen = new Set<string>()): Set<string> {
  const out = new Set<string>();
  if (have.has(item) || seen.has(item)) return out;
  seen.add(item);
  if (blocks.some((b) => NATURAL.has(b.kind) && b.abundance > 0 && b.drops.some((d) => d.item === item))) out.add(item);
  const r = recipes.find((x) => x.item === item);
  if (!r) return out;
  const st = r.station ? blocks.find((b) => b.id === r.station) : undefined;
  for (const x of [...r.inputs.map((i) => i.item), ...(st?.item ? [st.item] : [])]) for (const y of lacking(x, have, blocks, recipes, seen)) out.add(y);
  return out;
}

/**
 * The district in front of a block's districts: an open district with a way into one of them (the seal's near
 * side), else the start.
 */
function frontOf(s: LadderSpec, b: Block, open: Set<string>): string {
  const behind = new Set(b.regions ?? []);
  const front = s.regions.find((r) => open.has(r.id) && r.connections.some((c) => behind.has(c.to)));
  return front?.id ?? s.start;
}

/**
 * Mends the tool ladder rung by rung (see the file comment). Each round fixes, for the lowest tool out of reach,
 * one block per material it lacks: a block growing only in closed districts also grows in front of them; a block
 * in reach that the tools held cannot mine is lowered one tier. Returns the changes; `s` is changed in place.
 */
export function alignToolLadder(s: LadderSpec & { objects?: GameSpec["objects"] }, reason?: string): string[] {
  const blocks = s.blocks ?? [];
  if (!blocks.length || !s.items.some((i) => i.kind === "tool")) return [];
  const changes: string[] = [];
  for (let round = 0; round < 16; round++) {
    const play = toolLadder(s);
    const need = neededTools(s);
    const gap = play.gaps.find((g) => need.has(g.tool.id) && g.lacks.length);
    if (!gap) break;
    let mended = false;
    for (const item of gap.lacks) {
      const src = blocks.filter((b) => NATURAL.has(b.kind) && b.abundance > 0 && b.drops.some((d) => d.item === item));
      if (!src.length) continue;
      const grows = (b: Block) => (b.regions?.length ? b.regions.some((r) => play.open.has(r)) : play.open.has(s.start));
      const reachable = src.filter(grows).sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0))[0];
      if (reachable) {
        if ((reachable.tier ?? 0) <= 0) continue;
        const was = reachable.tier;
        reachable.tier = was - 1;
        changes.push(`${minedLine(reachable.id, was, reachable.tier)}: ${reason ?? `the ${gap.tool.name} needs its ${item}`}`);
        mended = true;
        continue;
      }
      const b = [...src].sort((x, y) => (x.tier ?? 0) - (y.tier ?? 0))[0]!;
      const at = frontOf(s, b, play.open);
      b.regions = [...(b.regions ?? []), at];
      changes.push(`block ${b.id} also grows in ${at}: the ${gap.tool.name} needs its ${item}, which grew only past the seal it opens${reason ? ` (${reason})` : ""}`);
      mended = true;
    }
    if (!mended) break;
  }
  return changes;
}

/**
 * The repair ladder's line for a block whose tier went down (stages/changes.ts reads it): "mined by hand" when it
 * reaches 0, as the line has always said; "mined one tier lower" otherwise.
 */
export function minedLine(id: string, from: number, to: number): string {
  return `block ${id} is mined ${to <= 0 ? "by hand" : "one tier lower"} (tier ${from} -> ${to})`;
}

/**
 * The tool ladder's verdict on a compiled survival game, for the pipeline's notes: run on the skeleton and
 * crafting before dialogue, text and art are written (issue #45), it costs milliseconds and no model call.
 */
export function ladderNote(s: LadderSpec & { objects?: GameSpec["objects"] }): string {
  const need = neededTools(s);
  const play = toolLadder(s);
  const gaps = play.gaps.filter((g) => need.has(g.tool.id));
  const tools = s.items.filter((i) => need.has(i.id)).sort((a, b) => tierOf(a) - tierOf(b)).map((t) => `${t.id} ${tierOf(t)}`);
  if (!gaps.length) return `tool ladder before the fill: whole (${tools.join(", ") || "no tools"})`;
  return `tool ladder before the fill: ${gaps.map((g) => `${g.tool.id} out of reach${g.lacks.length ? ` (lacks ${g.lacks.join(", ")})` : ""}`).join("; ")}`;
}
