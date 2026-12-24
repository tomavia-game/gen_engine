/**
 * Brief checklist evaluation: each machine check against the finished spec.
 */
import type { ChecklistItem, GameSpec, VerifyReport } from "@gen/spec";
import { forEachActionList } from "./view";
import { usedEnemies } from "./structure";
import { scatteredItems, staticSupply } from "./supply";
import { fightsIn, playerWeaponIds } from "./peace";
import { choiceNodes } from "./opened";
import { regionsWithoutFact } from "./facts";
import { readings } from "./reading";
import { madeItems } from "./making";
import { absentAnimals } from "./animals";

export type ChecklistResult = VerifyReport["checklist"][number];

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/**
 * Abilities the player has at start or can gain. An ability item counts only when something
 * gives it (a chest, a drop, a shop, an action): an item defined but never placed grants nothing,
 * which is what a cut region leaves behind.
 */
export function obtainableAbilities(spec: GameSpec): Set<string> {
  const out = new Set<string>(spec.player.abilities);
  const scattered = scatteredItems(spec);
  for (const it of spec.items) if (it.kind === "ability" && it.ref && staticSupply(spec, it.id, scattered).sources > 0) out.add(it.ref);
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "grant_ability") out.add(a.ref); }));
  return out;
}

const COUNTED_OBJECTIVES = new Set(["collect", "deliver", "activate", "defeat", "destroy", "gather", "craft", "build", "tame", "discover"]);

export function wavesOf(spec: GameSpec): { waves: number; regions: number } {
  const run = spec.regions.filter((r) => r.waves && r.beats.some((b) => b.beat === "waves"));
  return { waves: run.reduce((n, r) => n + r.waves!.count, 0), regions: run.length };
}

export function objectiveCount(spec: GameSpec, type: string): number {
  const stages = spec.quests.flatMap((q) => q.stages).filter((s) => s.objective.type === type);
  const counted = COUNTED_OBJECTIVES.has(type) || (type === "survive" && !spec.open && wavesOf(spec).waves > 0);
  return stages.reduce((n, s) => n + (counted ? Math.max(1, s.objective.n) : 1), 0);
}

export function itemKindCount(spec: GameSpec, kind: string): number {
  const items = spec.items.filter((i) => i.kind === kind);
  const scattered = scatteredItems(spec);
  const copies = items.reduce((n, i) => {
    const s = staticSupply(spec, i.id, scattered);
    return n + (s.renewable ? Infinity : s.finite);
  }, 0);
  return Math.max(items.length, copies);
}

export function evaluateItem(spec: GameSpec, c: ChecklistItem): ChecklistResult {
  const res = (pass: boolean, note: string): ChecklistResult => ({ id: c.id, pass, note });
  const atLeast = (have: number, what: string, need = Math.max(1, c.n)) => res(have >= need, `${plural(have, what)} (need ${need})`);
  switch (c.check) {
    case "has_ability": {
      const all = obtainableAbilities(spec);
      return res(all.has(c.ref), all.has(c.ref) ? `${c.ref} is available` : `${c.ref} is never available (has: ${[...all].join(", ") || "none"})`);
    }
    case "min_regions": return atLeast(spec.regions.length, "region");
    case "min_enemies": return atLeast(spec.enemies.length, "enemy type");
    case "has_boss": {
      const placed = spec.bosses.filter((b) => spec.regions.some((r) => r.boss === b.id));
      if (c.ref) return res(placed.some((b) => b.id === c.ref), placed.some((b) => b.id === c.ref) ? `${c.ref} is placed` : `${c.ref} is not placed in any region`);
      return atLeast(placed.length, "placed boss");
    }
    case "boss_min_phases": {
      const bosses = c.ref ? spec.bosses.filter((b) => b.id === c.ref) : spec.bosses;
      if (!bosses.length) return res(false, c.ref ? `no boss ${c.ref}` : "no bosses");
      const best = Math.max(...bosses.map((b) => b.phases.length));
      return atLeast(best, "phase");
    }
    case "min_npcs": return atLeast(spec.npcs.length, "NPC");
    case "has_objective": {
      return atLeast(objectiveCount(spec, c.ref), `${c.ref} objective`);
    }
    case "min_quests": return atLeast(spec.quests.length, "quest");
    case "has_choice": {
      const { offered, unopened } = choiceNodes(spec);
      const r = atLeast(offered.length, "dialogue node with a choice");
      return r.pass || !unopened.length ? r : { ...r, note: `${r.note}; never shown to the player: ${unopened.slice(0, 4).join(", ")}` };
    }
    case "has_shop": {
      const n = spec.npcs.filter((x) => x.shop.length > 0).length;
      return atLeast(n, "shopkeeper");
    }
    case "has_upgrades": {
      let n = spec.progression.xp ? spec.progression.draft.length : 0;
      n += spec.items.filter((i) => i.kind === "upgrade").length;
      forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "grant_upgrade" || a.do === "offer_upgrade") n++; }));
      return atLeast(n, "upgrade source");
    }
    case "uses_archetype": {
      const used = usedEnemies(spec);
      const n = spec.enemies.filter((e) => e.archetype === c.ref && used.has(e.id)).length;
      return atLeast(n, `${c.ref} enemy`, 1);
    }
    case "uses_layout": return atLeast(spec.regions.filter((r) => r.layout === c.ref).length, `${c.ref} region`, 1);
    case "uses_weapon_kind": {
      // "none" is the brief's way of saying "no fighting" (peace.ts): kept only when nothing in the game is a fight.
      if (c.ref === "none") {
        const fights = fightsIn(spec);
        return res(!fights.length, fights.length ? `the game has fighting: ${fights.slice(0, 4).map((f) => f.words).join("; ")}` : "nothing in the game is a fight");
      }
      const ids = playerWeaponIds(spec);
      const n = spec.weapons.filter((w) => w.kind === c.ref && ids.has(w.id)).length;
      return res(n >= 1, `${plural(n, `${c.ref} weapon`)} the player can use (need 1)`);
    }
    case "has_item_kind": {
      const n = itemKindCount(spec, c.ref);
      return n === Infinity ? res(true, `${c.ref} items without limit`) : atLeast(n, `${c.ref} item`);
    }
    case "min_dialogue_nodes": return atLeast(spec.dialogues.reduce((k, d) => k + d.nodes.length, 0), "dialogue node");
    case "has_waves": {
      const { waves, regions } = wavesOf(spec);
      const need = Math.max(1, c.n);
      return res(waves >= need, `${plural(waves, "wave")} in ${plural(regions, "region")} (need ${need})`);
    }
    case "fact_per_region": {
      const none = regionsWithoutFact(spec);
      return res(!none.length, none.length ? `no fact is shown in ${none.map((r) => r.name).join(", ")}` : `a fact is shown in each of ${plural(spec.regions.length, "region")}`);
    }
    case "makes_item": {
      const made = madeItems(spec)[0];
      return res(!!made, made ? `${made.from.join(", ")} become ${made.item}, which is then handed over` : "no step takes two different things the player gathered, gives one new thing for them and has it handed to someone");
    }
    case "text_per_item": {
      const { found, unread } = readings(spec);
      if (!found) return res(false, `the game has no ${c.ref || "thing"} to read`);
      return res(!unread.length, unread.length ? `nothing of its own to read in ${unread.map((u) => `${u.missing} of ${u.of} ${u.name}`).join(", ")}` : `each of ${plural(found, "thing")} to read shows a text of its own`);
    }
    case "has_animals": {
      const absent = absentAnimals(spec, c.ref);
      return res(!absent.length, absent.length ? `no creature of the game is: ${absent.join(", ")}` : `${c.ref} live in the world`);
    }
    case "manual": return { ...res(true, "manual check: not machine-verified"), unchecked: true };
  }
}

export function evaluateChecklist(spec: GameSpec): ChecklistResult[] {
  return spec.brief.checklist.map((c) => evaluateItem(spec, c));
}
