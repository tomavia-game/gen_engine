import type { GameSpec, Item, Recipe } from "@gen/spec";
import { buildModel, skippedTiers, unmineableStages, type HeldSpec, type SkippedTier } from "@gen/verify";
import { alignToolLadder, minedLine } from "./tiers";
import { titleish } from "./context";

const TOOLISH = new Set(["tool", "weapon"]);
const NATURAL = new Set(["tree", "plant", "rock", "ore", "soil"]);

export function settleToolTiers(s: GameSpec, fix: (m: string) => void): void {
  if (!s.open || !s.blocks?.length || !s.items.some((i) => i.kind === "tool")) return;
  const tries = new Map<string, number>();
  let changed = false;
  for (let round = 0; round < 12; round++) {
    const f = skippedTiers(buildModel(s)).find((x) => (tries.get(x.tool) ?? 0) < 3);
    if (!f) break;
    tries.set(f.tool, (tries.get(f.tool) ?? 0) + 1);
    if (mendRung(s, f, fix)) changed = true;
    else tries.set(f.tool, 3);
  }
  if (changed) for (const m of alignToolLadder(s, "a tool tier was made a step of its own")) fix(m);
}

function mendRung(s: GameSpec, f: SkippedTier, fix: (m: string) => void): boolean {
  const recipes = (s.recipes ??= []);
  const blocks = s.blocks ?? [];
  const kindOf = new Map(s.items.map((i) => [i.id, i.kind] as const));
  const mats = f.materials.filter((m) => !TOOLISH.has(kindOf.get(m) ?? ""));
  const tool = s.items.find((i) => i.id === f.tool);
  if (!mats.length || !tool) return false;
  const matName = (m: string) => s.items.find((i) => i.id === m)?.name ?? m;
  const stationOk = (r: Recipe) => {
    if (!r.station) return true;
    const b = blocks.find((x) => x.id === r.station);
    return !b || (!!b.item && f.reach.has(b.item)) || b.abundance > 0;
  };
  const skips = (r: Recipe) => stationOk(r) && r.inputs.every((x) => f.reach.has(x.item));
  const own = recipes.filter((r) => r.item === tool.id);
  let bad = own.filter(skips);
  const good = own.filter((r) => !skips(r));
  const rung = s.items.some((i) => i.kind === "tool" && i.ref === f.kind && i.id !== tool.id && Math.round(i.n) >= f.below && Math.round(i.n) < f.tier);
  const blockNames = f.blocks.map((b) => blocks.find((x) => x.id === b)?.name ?? b);
  let changed = false;

  const mined = new Set(blocks.filter((b) => NATURAL.has(b.kind) && b.abundance > 0 && b.tool === f.kind && (b.tier ?? 0) >= f.below).flatMap((b) => b.drops.map((d) => d.item)));
  let leaked = false;
  for (const r of [...recipes]) {
    if (r.item === tool.id || !mined.has(r.item) || !skips(r) || referenced(s, r.id)) continue;
    recipes.splice(recipes.indexOf(r), 1);
    fix(`recipe ${r.id} removed: it made ${matName(r.item)}, which a ${f.kind} of tier ${f.below} mines, from lower materials, so the ${tool.name} skipped that tier (issue #196)`);
    leaked = true;
  }
  if (leaked) return true;

  if (!rung && bad.length) {
    const named = bad.find((r) => r.id !== `r_${tool.id}` && /^r_[a-z0-9_]+$/.test(r.id) && !s.items.some((i) => i.id === r.id.slice(2)));
    const id = uniqueId(s, named ? named.id.slice(2) : `${f.kind}_tier_${f.below}`);
    const name = uniqueName(s, named ? titleish(id) : `Rough ${titleish(f.kind)}`);
    const item: Item = { id, name, kind: "tool", look: structuredClone(tool.look), desc: clipDesc(`Mines ${list(blockNames)}.`), ref: f.kind, n: f.below };
    s.items.push(item);
    if (named && own.length > 1) {
      named.item = id;
      bad = bad.filter((r) => r !== named);
      fix(`recipe ${named.id} makes the ${name} (a ${f.kind} of tier ${f.below}), not the ${tool.name}: no ${f.kind} of tier ${f.below} existed, and the ${tool.name} was made without it (issue #196)`);
    } else {
      const r = structuredClone(bad[0]!);
      r.id = uniqueRecipe(s, `r_${id}`);
      r.item = id;
      r.n = 1;
      recipes.push(r);
      fix(`tool ${id} added (a ${f.kind} of tier ${f.below}, recipe ${r.id}): no ${f.kind} of tier ${f.below} existed, and the ${tool.name} was made without it (issue #196)`);
    }
    changed = true;
  }

  const used = new Set(recipes.flatMap((r) => r.inputs.map((x) => x.item)));
  const mat = mats.find((m) => used.has(m)) ?? mats[0]!;
  for (const r of bad) {
    if (good.length && !referenced(s, r.id)) {
      recipes.splice(recipes.indexOf(r), 1);
      fix(`recipe ${r.id} removed: it made the ${tool.name} (tier ${f.tier}) without anything a tier ${f.below} ${f.kind} mines; recipe ${good[0]!.id} still makes it (issue #196)`);
      changed = true;
      continue;
    }
    if (r.inputs.some((x) => x.item === mat)) continue;
    if (r.inputs.length >= 4) r.inputs.pop();
    r.inputs.push({ item: mat, n: 2 });
    fix(`recipe ${r.id}: the ${tool.name} (tier ${f.tier}) also takes 2 ${matName(mat)}, mined with a ${f.kind} of tier ${f.below}, so that tier is a step (issue #196)`);
    changed = true;
  }

  return changed;
}

export function settleStageTools(s: HeldSpec, fix: (m: string) => void): void {
  const blocks = s.blocks ?? [];
  for (let round = 0; round < 8; round++) {
    const f = unmineableStages(s)[0];
    if (!f) return;
    const b = blocks.find((x) => x.id === f.blocks[0]);
    if (!b || (b.tier ?? 0) <= f.best) return;
    const was = b.tier ?? 0;
    b.tier = f.best;
    const q = s.quests[f.qi]!;
    fix(`${minedLine(b.id, was, b.tier)}: stage ${f.si + 1} of ${q.id} gathers ${f.item} from it, and ${f.best ? `the best ${f.tool} the player can make by then is tier ${f.best}` : `no ${f.tool} can be made by then from what bare hands reach`} (issue #279)`);
  }
}

function referenced(s: GameSpec, id: string): boolean {
  const { recipes: _r, ...rest } = s;
  return JSON.stringify(rest).includes(`"${id}"`);
}

function uniqueId(s: GameSpec, base: string): string {
  let id = base;
  for (let n = 2; s.items.some((i) => i.id === id); n++) id = `${base}_${n}`;
  return id;
}

function uniqueRecipe(s: GameSpec, base: string): string {
  let id = base;
  for (let n = 2; (s.recipes ?? []).some((r) => r.id === id); n++) id = `${base}_${n}`;
  return id;
}

function uniqueName(s: GameSpec, base: string): string {
  const taken = (n: string) => s.items.some((i) => i.name.toLowerCase() === n.toLowerCase());
  if (!taken(base)) return base;
  for (const w of ["Rough", "Plain", "Simple"]) if (!taken(`${w} ${base}`)) return `${w} ${base}`;
  return `${base} ${s.items.length}`;
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const clipDesc = (t: string) => (t.length <= 140 ? t : `${t.slice(0, 137).replace(/[ ,]+\S*$/, "")}.`);
