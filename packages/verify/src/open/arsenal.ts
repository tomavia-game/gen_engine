/**
 * Every gun the player can hold can be loaded (issue #4; docs/OPENWORLD.md "Static checks").
 *
 * Both run from checkOpenProgress, on the solver's item sources (the same list every other source check reads):
 * - `checkArsenal`:
 *   - `open.ammo_split`: two or more ammo items name the same gun. The gun loads only the one its `ammo`
 *     names, so the other sits in the bag and never loads it (the shipped case: the armory sold Dart Packs
 *     while the pistol loaded Darts, which nothing gave).
 *   - `open.ammo_unsourced`: a gun the player can get (a start weapon, or a weapon item something gives)
 *     loads an ammo item that nothing gives: no shop, drop, chest, find, recipe or hand-out.
 * - `checkArsenalPlan` (with the mission plan): `open.ammo_unsourced` when the only sources
 *   of a gun's ammo are missions the player finishes after the one that hands out the gun, so the gun sits
 *   empty in between. A mission that hands out both is fine (the rounds come with the gun).
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "../context";
import type { Model } from "../solver/model";
import type { MissionPlan } from "./plan";

const fires = (kind: string) => kind !== "none" && !kind.startsWith("melee");

function startWeapons(spec: GameSpec): Set<string> {
  return new Set([spec.player.primary, spec.player.secondary, spec.player.special].filter(Boolean));
}

/** Guns the player can hold: start weapons and weapons whose pickup item has a source. */
function obtainable(spec: GameSpec, model: Pick<Model, "itemSources">): Set<string> {
  const out = startWeapons(spec);
  for (const it of spec.items) if (it.kind === "weapon" && it.ref && model.itemSources.get(it.id)?.length) out.add(it.ref);
  return out;
}

export function checkArsenal(ctx: Ctx, model: Pick<Model, "itemSources">): void {
  const spec = ctx.spec;
  if (!spec.open) return;
  spec.weapons.forEach((w) => {
    if (!fires(w.kind)) return;
    const mine = spec.items.map((it, i) => ({ it, i })).filter(({ it }) => it.kind === "ammo" && it.ref === w.id);
    if (mine.length > 1) {
      const loaded = mine.find(({ it }) => it.id === w.ammo);
      for (const { it, i } of mine) {
        if (it.id === w.ammo) continue;
        ctx.add("open.ammo_split", `items[${i}]`,
          `${it.name} (${it.id}) is ammo for ${w.name}, but ${w.name} loads ${loaded ? `${loaded.it.name} (${loaded.it.id})` : w.ammo || "nothing"}: ${it.name} sits in the bag and never loads it.`,
          `Keep one ammo item per gun: point every shop, drop and hand-out of ${it.id} at ${w.ammo || it.id}, and remove ${it.id}.`);
      }
    }
  });
  const held = obtainable(spec, model);
  spec.weapons.forEach((w, wi) => {
    if (!w.ammo || !fires(w.kind) || !held.has(w.id)) return;
    if (!spec.items.some((i) => i.id === w.ammo)) return; // ref.missing
    if (model.itemSources.get(w.ammo)?.length) return;
    ctx.add("open.ammo_unsourced", `weapons[${wi}].ammo`,
      `The player can get ${w.name}, but nothing gives its ammo ${w.ammo}: no shop sells it, nothing drops it and no mission hands it out, so ${w.name} can never fire.`,
      `Sell ${w.ammo} where ${w.name} is sold or at an armory, or hand it out with ${w.name}.`);
  });
}

/** The ammo of a gun a mission hands out comes before or with that gun, not only from later missions. */
export function checkArsenalPlan(ctx: Ctx, model: Pick<Model, "itemSources">, plan: MissionPlan): void {
  const spec = ctx.spec;
  if (!spec.open || !plan.won) return;
  const order = new Map(plan.missions.map((m) => [m.quest, m.order]));
  const isMission = (quest: string) => !!spec.quests.find((q) => q.id === quest)?.mission;
  /** Quests that hand the item out (mission ones only); null when it can be had outside the missions. */
  const missionOnly = (item: string): string[] | null => {
    const out: string[] = [];
    for (const s of model.itemSources.get(item) ?? []) {
      if (s.type === "action" && s.home.type === "quest" && isMission(s.home.quest)) out.push(s.home.quest);
      else return null;
    }
    return out;
  };
  const starts = startWeapons(spec);
  spec.weapons.forEach((w, wi) => {
    if (!w.ammo || !fires(w.kind) || starts.has(w.id)) return;
    const ammo = missionOnly(w.ammo);
    if (!ammo?.length) return; // free, or no source at all (checkArsenal)
    const pickups = spec.items.filter((i) => i.kind === "weapon" && i.ref === w.id).map((i) => i.id);
    const gunQuests: string[] = [];
    for (const p of pickups) {
      const q = missionOnly(p);
      if (q === null) return; // the gun can be had outside the missions: checkArsenal's case
      gunQuests.push(...q);
    }
    const first = (qs: string[]) => Math.min(...qs.map((q) => order.get(q) ?? Infinity));
    const gunAt = first(gunQuests);
    if (gunAt === Infinity) return;
    const ammoAt = first(ammo);
    if (ammoAt <= gunAt) return;
    const gunQuest = gunQuests.find((q) => order.get(q) === gunAt)!;
    const qi = spec.quests.findIndex((q) => q.id === gunQuest);
    ctx.add("open.ammo_unsourced", `weapons[${wi}].ammo`,
      `Mission ${gunQuest} hands out ${w.name}, but its ammo ${w.ammo} only comes from ${ammoAt === Infinity ? "missions the story never reaches" : `a later mission (${ammo.join(", ")})`}: ${w.name} sits empty until then.`,
      `Hand out ${w.ammo} with ${w.name} in ${gunQuest} (quests[${qi}].rewards), or sell it at an armory.`);
  });
}
