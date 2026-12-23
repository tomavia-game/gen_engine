import type { Item } from "@gen/spec";
import { IdTable } from "../ids";
import type { Ctx } from "../logic";
import { slug, str } from "../../util/text";
import { titleish, type OpenCtx, type Rec } from "./context";
import { blockNeed } from "./tables";

const TOOL_WORDS: Record<string, string> = {
  pick: "pick", pickaxe: "pick", picks: "pick", mattock: "pick",
  axe: "axe", axes: "axe", hatchet: "axe",
  shovel: "shovel", spade: "shovel", shovels: "shovel",
};

function headWords(ref: unknown): string[] {
  const ws = str(ref).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  while (ws.length > 1 && ["r", "recipe", "make", "craft", "build"].includes(ws[0]!)) ws.shift();
  return ws;
}

export function toolClassOf(ref: unknown, classes: ReadonlyMap<string, number>): string {
  const ws = headWords(ref);
  const cls = TOOL_WORDS[ws[ws.length - 1] ?? ""] ?? "";
  return classes.has(cls) ? cls : "";
}

export function blockClasses(blocks: readonly Rec[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const b of blocks) {
    const { tool, tier } = blockNeed(b);
    if (!tool || tool === "hand" || tool === "rod") continue;
    const t = Math.max(1, tier);
    out.set(tool, Math.min(out.get(tool) ?? 5, t));
  }
  return out;
}

const singular = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const STEM: Record<string, string> = { wooden: "wood", golden: "gold" };
const stems = (ref: unknown) => str(ref).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1).map((w) => STEM[w] ?? singular(w));

export function sameThing(ref: unknown, entry: string): boolean {
  const a = stems(ref);
  const b = stems(entry);
  if (!a.length || !b.length || a[a.length - 1] !== b[b.length - 1]) return false;
  return b.every((w) => a.includes(w));
}

export function planToolOutputs(oc: OpenCtx, ctx: Ctx, rawItems: Rec[]): string[] {
  const fixes: string[] = [];
  const outputs = new Map<number, string>();
  oc.outputs = outputs;
  const classes = blockClasses(oc.raw.blocks);
  if (!classes.size || !oc.raw.recipes.length) return fixes;
  const known = new IdTable("item");
  rawItems.forEach((x, i) => known.add(x.id, x.name, `item_${i + 1}`));
  const kindAt = (id: string) => str(rawItems[known.ids.indexOf(id)]?.kind);
  const exact = (ref: unknown) => known.resolve(ref, undefined, 1.01);
  oc.raw.recipes.forEach((r, i) => {
    const out = str(r.item);
    const hit = exact(out) || "";
    const placesBlock = !hit && !!ctx.t.block.resolve(out, undefined, 1.01);
    if (placesBlock) return;
    const byOut = toolClassOf(out, classes);
    const ownWords = [str(r.id), str(r.name)].find((w) => toolClassOf(w, classes)) ?? "";
    const byOwn = ownWords ? toolClassOf(ownWords, classes) : "";
    let cls = "";
    let named = "";
    if (hit) {
      const k = kindAt(hit);
      if (!byOwn || k === "tool" || k === "weapon" || k === "block") return;
      if (headWords(ownWords).some((w) => headWords(out).includes(w))) return;
      cls = byOwn;
      named = headWords(ownWords).join("_");
    } else if (byOut) {
      cls = byOut;
      named = out;
    } else if (byOwn && !rawItems.some((x) => sameThing(out, str(x.id)) || sameThing(out, str(x.name)))) {
      cls = byOwn;
      named = headWords(ownWords).join("_");
    } else return;
    const have = exact(named);
    if (have && kindAt(have) === "tool") {
      outputs.set(i, have);
      if (hit) fixes.push(`recipe ${str(r.id) || i + 1}: written for the ${titleish(named)} but made ${hit}; it makes the ${titleish(named)} (issue #279)`);
      return;
    }
    const id = uniqueSlug(known, slug(named, `${cls}_tool`));
    const name = titleish(id);
    const tier = classes.get(cls) ?? 1;
    const tool: Rec = { id, name, kind: "tool", lookTags: name.toLowerCase(), ref: cls, n: tier, desc: "" };
    rawItems.push(tool);
    known.add(id, name);
    outputs.set(i, id);
    fixes.push(`recipe ${str(r.id) || i + 1}: ${hit ? `written for the ${name} but made ${hit}` : `made "${out}", which the game does not have`}; it makes the ${name} now (a ${cls} of tier ${tier}, issue #279)`);
  });
  return fixes;
}

function uniqueSlug(known: IdTable, base: string): string {
  let id = base;
  for (let n = 2; known.has(id) || known.resolve(id, undefined, 1.01); n++) id = `${base}_${n}`;
  return id;
}

export function describePlannedTools(oc: OpenCtx, items: Item[], blocks: readonly { name: string; kind: string; tool: string; tier?: number }[]): void {
  const planned = new Set(oc.outputs?.values() ?? []);
  for (const it of items) {
    if (!planned.has(it.id) || it.kind !== "tool" || it.desc) continue;
    const mined = blocks.filter((b) => (MINED.has(b.kind)) && b.tool === it.ref && (b.tier ?? 0) <= it.n);
    const hard = mined.filter((b) => (b.tier ?? 0) >= 1);
    const names = [...new Set((hard.length ? hard : mined).map((b) => b.name))].slice(0, 3);
    if (names.length) it.desc = `Mines ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`}.`.slice(0, 140);
  }
}

const MINED = new Set(["tree", "plant", "rock", "ore", "soil", "seal"]);
