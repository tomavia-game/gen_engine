/**
 * GameSpec -> the streets and wild sections and the settings of a compiled game: the inverse of
 * the fleshed-out part of compile (prepare.ts, build.ts) for well-formed specs. `settings` marks
 * the sections as a compiled game's, so compile keeps their content and tiers as they are.
 */
import type { GameSpec } from "@gen/spec";
import type { FleshSettings, StreetsOut, WildOut } from "../../../authoring/flesh";

export function decompileFlesh(spec: GameSpec): { streets: StreetsOut | null; wild: WildOut | null; settings: FleshSettings } {
  const open = spec.open!;
  const items = spec.items;
  const ex = open.explore;
  const lf = open.life;
  const settings: FleshSettings = {
    explore: ex ? { interiors: ex.interiors, roofs: ex.roofs, secrets: ex.secrets, collectible: ex.collectible, loot: [...ex.loot] } : null,
    life: lf ? { talk: lf.talk, rob: lf.rob, events: lf.events, eventKinds: [...lf.eventKinds] } : null,
    needs: open.needs ? { ...open.needs } : null,
    peds: (spec.peds ?? []).filter((p) => p.lines?.length || p.nerve).map((p) => ({ id: p.id, lines: [...(p.lines ?? [])], nerve: p.nerve ?? "" })),
  };
  const notes = items.filter((i) => i.kind === "note").map((i) => ({ name: i.id, text: i.desc ?? "", flag: i.ref }));
  const collectible = ex?.collectible ? { name: ex.collectible, lookTags: items.find((i) => i.id === ex.collectible)?.look?.tags ?? "" } : undefined;
  const companions = (lf?.companions ?? []).map((c) => ({ npc: c.npc, role: c.role, weapon: c.weapon, after: c.after }));
  const jobs = spec.jobs ?? [];
  const props = spec.properties ?? [];
  const armor = items.filter((i) => i.kind === "armor");
  const streets = jobs.length || props.length || armor.length || companions.length || notes.length || collectible
    ? {
        jobs: jobs.map((j) => ({ id: j.id, name: j.name, kind: j.kind, at: j.at, region: "", vehicle: j.vehicle, faction: j.faction, target: j.target, item: j.item, pay: j.pay })),
        properties: props.map((p) => ({ id: p.id, name: p.name, at: p.at, region: "", price: p.price, income: p.income, vehicle: p.vehicle })),
        armor: armor.map((i) => ({ name: i.id, lookTags: i.look?.tags ?? "", tier: i.n, seller: spec.npcs.find((n) => n.shop.some((s) => s.item === i.id))?.id ?? "" })),
        companions, notes, ...(collectible ? { collectible } : {}),
      } as StreetsOut
    : null;
  const creatures = spec.creatures ?? [];
  const crops = (spec.blocks ?? []).filter((b) => b.kind === "crop");
  const rod = items.find((i) => i.kind === "tool" && i.ref === "rod");
  const foods = items.filter((i) => i.kind === "food");
  const wild = creatures.length || crops.length || rod || foods.length
    ? ({
        creatures: creatures.map((c) => ({
          id: c.id, name: c.name, kind: c.kind, lookTags: c.look.tags, regions: c.regions, region: "", abundance: c.abundance, hp: c.hp,
          drops: c.drops.map((d) => ({ item: d.item, n: d.n })), food: c.food, gives: c.gives, vehicle: c.vehicle, bite: c.bite, night: c.night,
        })),
        // Cooking recipes are kept with the crafting section; foods carry only their tier here.
        foods: foods.map((i) => ({ name: i.id, tier: i.n, lookTags: i.look?.tags ?? "", cookedFrom: "" })),
        crops: crops.map((b) => {
          const seed = items.find((i) => i.kind === "seed" && i.ref === b.id)?.id ?? "";
          const wildSrc = (spec.blocks ?? []).find((x) => x.kind !== "crop" && x.drops.some((d) => d.item === seed))?.id ?? "";
          return { block: b.id, name: b.name, lookTags: b.look.tags, grow: b.grow ?? 2, gives: b.drops.find((d) => d.item !== seed)?.item ?? "", seed, wild: wildSrc };
        }),
        ...(rod ? { rod: { name: rod.id, lookTags: rod.look?.tags ?? "" } } : {}),
      } as WildOut)
    : null;
  return { streets, wild, settings };
}
