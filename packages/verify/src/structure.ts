/**
 * Region graph shape and per-region beat sanity.
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { forEachActionList } from "./view";
import { openEnemies } from "./open/presence";

/** Beats that give a layout its purpose: a region needs at least one. */
const LAYOUT_CORE: Record<string, readonly string[]> = {
  side_linear: ["platforming", "gauntlet", "hazards", "moving_platforms", "vertical", "ambush", "exit"],
  side_vertical: ["vertical", "platforming", "moving_platforms", "hazards"],
  side_hub: ["key_door", "teach", "treasure", "platforming", "puzzle", "exit", "secret"],
  side_arena: ["waves", "boss", "miniboss", "ambush"],
  top_dungeon: ["combat_room", "key_door", "puzzle", "maze", "treasure", "boss", "miniboss"],
  top_overworld: ["landmark", "npc", "ambush", "secret", "exit", "treasure", "hazards", "combat_room"],
  top_arena: ["waves", "boss", "miniboss", "ambush"],
  top_chambers: ["combat_room", "choice", "treasure", "ambush", "waves", "miniboss"],
  top_town: ["npc", "shop", "rest", "landmark"],
};
/** Beats that contradict a layout. */
const LAYOUT_CLASH: Record<string, readonly string[]> = {
  top_town: ["combat_room", "ambush", "waves", "boss", "miniboss", "gauntlet"],
  side_arena: ["vertical", "moving_platforms", "maze"],
  top_arena: ["maze", "shop"],
};

const TIER_FIELDS = {
  player: ["hp", "speed", "jump"],
  weapon: ["damage", "speed", "range", "knockback"],
  enemy: ["toughness", "speed", "power", "aggression"],
  attack: ["power", "speed"],
} as const;

export function fixStructure(ctx: Ctx): void {
  const spec = ctx.spec;
  const clamp = (o: Record<string, unknown>, key: string, path: string, lo = 1, hi = 5) => {
    const v = o[key];
    if (typeof v !== "number") return;
    const c = Math.max(lo, Math.min(hi, Math.round(v)));
    if (c !== v) {
      o[key] = c;
      ctx.fixed("tier.clamped", path, `${key} was ${v}; clamped to ${c} (range ${lo}..${hi}).`);
    }
  };
  for (const k of TIER_FIELDS.player) clamp(spec.player as never, k, `player.${k}`);
  spec.weapons.forEach((w, i) => TIER_FIELDS.weapon.forEach((k) => clamp(w as never, k, `weapons[${i}].${k}`)));
  spec.enemies.forEach((e, i) => TIER_FIELDS.enemy.forEach((k) => clamp(e as never, k, `enemies[${i}].${k}`)));
  spec.bosses.forEach((b, bi) => {
    clamp(b as never, "toughness", `bosses[${bi}].toughness`);
    b.phases.forEach((p, pi) => p.attacks.forEach((a, ai) =>
      TIER_FIELDS.attack.forEach((k) => clamp(a as never, k, `bosses[${bi}].phases[${pi}].attacks[${ai}].${k}`))));
  });
  spec.regions.forEach((r, i) => clamp(r as never, "difficulty", `regions[${i}].difficulty`, 1, 10));

  spec.regions.forEach((r, ri) => {
    const bossBeats = r.beats.filter((b) => b.beat === "boss").length;
    if (r.boss && bossBeats === 0) {
      if (r.beats.length >= 16) {
        ctx.add("region.boss_beat_missing", `regions[${ri}].beats`, `${r.id} names boss ${r.boss} but has no boss beat, and its beat list is full.`,
          `Replace one beat of ${r.id} with { beat: "boss" }.`, "error");
      } else {
        const last = r.beats.length - 1;
        const at = r.beats[last]?.beat === "exit" ? last : r.beats.length;
        r.beats.splice(at, 0, { beat: "boss", ref: "" });
        ctx.fixed("region.boss_beat_missing", `regions[${ri}].beats`, `${r.id} names boss ${r.boss} but had no boss beat; added one at position ${at}.`);
      }
    }
    if (r.waves && !r.beats.some((b) => b.beat === "waves")) {
      delete r.waves;
      ctx.fixed("cleanup.empty", `regions[${ri}].waves`, `${r.id} had waves settings but no waves beat; settings removed.`, undefined, "info");
    }
  });

  // Empty optional strings in look refs and titles are noise for later stages.
  if (spec.look.titleCard === "") { delete spec.look.titleCard; ctx.fixed("cleanup.empty", "look.titleCard", "Empty title card removed.", undefined, "info"); }
  ctx.invalidate();
}

export function checkStructure(ctx: Ctx): void {
  const { spec, ix } = ctx;

  // Connectivity ignoring gates; portals and teleports count as edges.
  const edges = regionEdges(spec);
  const seen = new Set<string>();
  const stack = ix.regions.has(spec.start) ? [spec.start] : [];
  while (stack.length) {
    const r = stack.pop()!;
    if (seen.has(r)) continue;
    seen.add(r);
    for (const t of edges.get(r) ?? []) stack.push(t);
  }
  const teleportTargets = new Set<string>();
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "teleport") teleportTargets.add(a.ref); }));
  spec.regions.forEach((r, ri) => {
    if (seen.has(r.id) || teleportTargets.has(r.id)) return;
    const from = spec.regions.filter((o) => seen.has(o.id)).map((o) => o.id);
    ctx.add("region.disconnected", `regions[${ri}]`, `No chain of connections leads from start (${spec.start}) to ${r.id}.`,
      `Add { to: "${r.id}" } to the connections of one of: ${from.join(", ")}.`);
  });

  spec.regions.forEach((r, ri) => {
    const rp = `regions[${ri}]`;
    const kinds = r.beats.map((b) => b.beat);
    const core = LAYOUT_CORE[r.layout] ?? [];
    if (core.length && !kinds.some((k) => core.includes(k))) {
      ctx.add("region.layout_beats", `${rp}.beats`, `${r.id} is a ${r.layout} region but none of its beats suit that layout.`,
        `Add one of: ${core.join(", ")}.`);
    }
    for (const [i, k] of kinds.entries()) {
      if (LAYOUT_CLASH[r.layout]?.includes(k)) {
        ctx.add("region.layout_beats", `${rp}.beats[${i}]`, `A "${k}" beat clashes with the ${r.layout} layout of ${r.id}.`,
          `Move it to another region or change the layout.`);
      }
    }
    const bossBeats = kinds.filter((k) => k === "boss").length;
    if (bossBeats > 1) {
      ctx.add("region.multiple_boss_beats", `${rp}.beats`, `${r.id} has ${bossBeats} boss beats; a region holds at most one boss.`,
        `Keep one boss beat and move the other boss to its own region.`);
    }
    if (bossBeats > 0 && !r.boss) {
      const named = r.beats.find((b) => b.beat === "boss" && b.ref)?.ref;
      ctx.add("region.boss_beat_orphan", `${rp}.beats[${kinds.indexOf("boss")}]`, `${r.id} has a boss beat but names no boss.`,
        named ? `Set ${r.id}.boss to "${named}".` : `Set ${r.id}.boss to one of: ${spec.bosses.map((b) => b.id).join(", ") || "(define a boss)"}, or remove the beat.`);
    }
    if (kinds.includes("waves") && !r.waves) {
      ctx.add("region.waves_missing", `${rp}.waves`, `${r.id} has a waves beat but no waves settings.`,
        `Add waves: { count: 5, seconds: 30 } (tune count and seconds to the pacing).`);
    }
    if (kinds.includes("waves") && r.enemies.length === 0) {
      ctx.add("region.waves_missing", `${rp}.enemies`, `${r.id} has a waves beat but no enemy mix to fill the waves.`,
        `Add enemies to ${r.id}.enemies.`);
    }
  });

  const placements = new Map<string, string[]>();
  for (const r of spec.regions) if (r.boss) placements.set(r.boss, [...(placements.get(r.boss) ?? []), r.id]);
  spec.bosses.forEach((b, bi) => {
    const where = placements.get(b.id) ?? [];
    if (where.length > 1) {
      ctx.add("boss.multiple_regions", `bosses[${bi}]`, `Boss ${b.id} is placed in ${where.join(" and ")}; a boss can only be defeated once.`,
        `Keep ${b.id} in one region and give the others their own boss.`);
    }
    if (where.length === 0) {
      ctx.add("boss.unplaced", `bosses[${bi}]`, `Boss ${b.id} is not placed in any region.`, `Set boss: "${b.id}" on the region where it is fought, or delete it.`);
    }
  });

  const used = usedEnemies(spec);
  spec.enemies.forEach((e, i) => {
    if (!used.has(e.id)) ctx.add("enemy.unused", `enemies[${i}]`, `Enemy ${e.id} never appears: no region mix, minion slot or spawn names it.`,
      `Add it to a region's enemies or delete it.`);
  });
}

/** Region adjacency from connections and portals (gates ignored). */
export function regionEdges(spec: GameSpec): Map<string, string[]> {
  const m = new Map<string, string[]>();
  const add = (a: string, b: string) => m.set(a, [...(m.get(a) ?? []), b]);
  for (const r of spec.regions) for (const c of r.connections) add(r.id, c.to);
  for (const o of spec.objects) if (o.type === "portal" && o.text) add(o.region, o.text);
  return m;
}

/** Enemies that can appear anywhere: region mixes, minions, spawns, miniboss beats. */
export function usedEnemies(spec: GameSpec): Set<string> {
  const used = new Set<string>();
  for (const r of spec.regions) {
    for (const e of r.enemies) used.add(e.enemy);
    for (const b of r.beats) if (b.beat === "miniboss" && b.ref) used.add(b.ref);
  }
  for (const e of spec.enemies) if (e.minion && used.has(e.id)) used.add(e.minion);
  // A second pass catches minions of minions.
  for (const e of spec.enemies) if (e.minion && used.has(e.id)) used.add(e.minion);
  for (const b of spec.bosses) for (const p of b.phases) for (const a of p.attacks) if (a.minion) used.add(a.minion);
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "spawn_enemy") used.add(a.ref); }));
  for (const b of spec.behaviors) for (const s of b.states) for (const st of [...s.enter, ...s.tick]) if (st.do === "spawn_minion" && st.ref) used.add(st.ref);
  for (const e of openEnemies(spec)) used.add(e);
  return used;
}
