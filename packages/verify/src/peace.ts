/**
 * The "no fighting" promise. A brief writes it as the checklist entry `uses_weapon_kind none`
 * (compile gives a game whose sheet answer is `combat: none` a weapon of kind none, the engine's
 * "no attack"). Holding a weapon of kind none is not enough to keep it: a game that also hands
 * the player a sword, asks them to defeat something, is won by beating a boss or sends fighting
 * companions along has fighting, whatever the player starts with. `fightsIn` lists every such
 * thing in plain words; the checklist passes the entry only when it finds none.
 *
 * What does not count as fighting: enemies to dodge (hazards that move), a stomp ability in a
 * side-view game, animals and the law in an open world. The promise is about what the player is
 * asked to do and what they carry, not about danger.
 */
import type { GameSpec } from "@gen/spec";

/** Weapon kinds that do not hurt. */
export const HARMLESS_WEAPONS = new Set(["none", "heal_pulse"]);

/** Region beats that ask the player to defeat what is in them. */
export const FIGHT_BEATS = new Set(["combat_room", "miniboss", "waves"]);

/** Companion roles that fight. */
export const FIGHTING_ROLES = new Set(["fighter", "gunner"]);

export interface Fight {
  kind: "weapon" | "boss" | "win" | "stage" | "beat" | "gate" | "companion";
  /** The thing's id (weapon, boss, quest, region, companion npc). */
  id: string;
  /** Spec path, for the verify report. */
  path: string;
  /** In plain words for the creator: "the boss Rumble", "the Shepherd's Crook, which hurts". */
  words: string;
}

/** Does the brief promise a game without fighting? */
export function promisesPeace(spec: GameSpec): boolean {
  return spec.brief.checklist.some((c) => c.check === "uses_weapon_kind" && c.ref === "none");
}

/** Weapon ids the player holds or can get (start weapons and weapon items). */
export function playerWeaponIds(spec: GameSpec): Set<string> {
  const ids = new Set([spec.player.primary, spec.player.secondary, spec.player.special].filter(Boolean));
  for (const it of spec.items) if (it.kind === "weapon" && it.ref) ids.add(it.ref);
  return ids;
}

/** Everything in the game that is a fight, in plain words. Empty for a peaceful game. */
export function fightsIn(spec: GameSpec): Fight[] {
  const out: Fight[] = [];
  const held = playerWeaponIds(spec);
  spec.weapons.forEach((w, i) => {
    if (held.has(w.id) && !HARMLESS_WEAPONS.has(w.kind)) out.push({ kind: "weapon", id: w.id, path: `weapons[${i}].kind`, words: `the ${w.name}, which hurts` });
  });
  const bossName = (id: string) => spec.bosses.find((b) => b.id === id)?.name ?? id;
  if (spec.win.kind === "boss" && spec.win.ref) out.push({ kind: "win", id: spec.win.ref, path: "win", words: `an ending won by beating ${bossName(spec.win.ref)}` });
  spec.regions.forEach((r, ri) => {
    if (r.boss) out.push({ kind: "boss", id: r.boss, path: `regions[${ri}].boss`, words: `the boss ${bossName(r.boss)}` });
    for (const b of r.beats) if (FIGHT_BEATS.has(b.beat)) out.push({ kind: "beat", id: r.id, path: `regions[${ri}].beats`, words: `a fight in ${r.name}` });
    r.connections.forEach((c, ci) => {
      if (c.gate?.kind === "clear" || c.gate?.kind === "boss") out.push({ kind: "gate", id: r.id, path: `regions[${ri}].connections[${ci}].gate`, words: `a way out of ${r.name} that opens only after a fight` });
    });
  });
  const enemyName = (id: string) => spec.enemies.find((e) => e.id === id)?.name ?? spec.bosses.find((b) => b.id === id)?.name ?? id;
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    const o = st.objective;
    const foe = spec.enemies.some((e) => e.id === o.ref) || spec.bosses.some((b) => b.id === o.ref);
    if (o.type === "defeat" || (o.type === "chase" && foe)) out.push({ kind: "stage", id: q.id, path: `quests[${qi}].stages[${si}]`, words: `"${q.title}" asks you to defeat ${enemyName(o.ref)}` });
    else if (o.type === "clear") out.push({ kind: "stage", id: q.id, path: `quests[${qi}].stages[${si}]`, words: `"${q.title}" asks you to clear ${spec.regions.find((r) => r.id === o.ref)?.name ?? o.ref} of enemies` });
  }));
  (spec.open?.life?.companions ?? []).forEach((c, i) => {
    if (FIGHTING_ROLES.has(c.role)) out.push({ kind: "companion", id: c.npc, path: `open.life.companions[${i}].role`, words: `${spec.npcs.find((n) => n.id === c.npc)?.name ?? c.npc}, who fights beside you` });
  });
  // One line per thing: a boss is named once even when it is the win, a region and a stage.
  const seen = new Set<string>();
  return out.filter((f) => (seen.has(f.words) ? false : (seen.add(f.words), true)));
}
