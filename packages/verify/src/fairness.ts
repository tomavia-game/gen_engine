/**
 * Fairness floors and balance sanity, computed from the tier tables in
 * tuning.ts. These are static estimates; auto-balance (a later stage) tunes
 * the real numbers from playtests.
 */
import {
  BOSS_HP, BOSS_TELL_TIME, DIFFICULTY_SETTING, ENEMY_HP, ENEMY_TELL_TIME, FAIR, WEAPON_DAMAGE,
  difficultyHpMul, t5, type GameSpec,
} from "@gen/spec";
import type { Ctx } from "./context";
import { outranges, startReach, standoff, waveRoster } from "@gen/sim/logic/roster";

/** Patterns that never threaten the player on their own. */
export const PASSIVE_PATTERNS = new Set(["enrage", "shield_phase"]);
const NON_DAMAGING = new Set(["none", "heal_pulse"]);

/** Hits to defeat beyond which a fight is a slog. */
export const MAX_ENEMY_HITS = 20;
export const MAX_BOSS_HITS = 120;
/** Playthrough length (minutes) beyond which permadeath is harsh. */
export const PERMADEATH_MINUTES = 20;

export function fixBossPhases(ctx: Ctx): void {
  ctx.spec.bosses.forEach((b, bi) => {
    const before = b.phases.map((p) => p.untilHpPct);
    b.phases.sort((x, y) => y.untilHpPct - x.untilHpPct);
    const k = b.phases.length;
    b.phases[k - 1]!.untilHpPct = 0;
    const head = b.phases.slice(0, -1).map((p) => p.untilHpPct);
    const strictly = head.every((v, i) => v > 0 && v <= 99 && (i === 0 || v < head[i - 1]!));
    if (!strictly) b.phases.forEach((p, i) => { p.untilHpPct = Math.round((100 * (k - 1 - i)) / k); });
    const after = b.phases.map((p) => p.untilHpPct);
    if (before.join() !== after.join()) {
      ctx.fixed("boss.phase_order", `bosses[${bi}].phases`,
        `Boss ${b.id} phase thresholds [${before.join(", ")}] were not strictly descending to 0; normalised to [${after.join(", ")}].`,
        `Write untilHpPct in strictly descending order with the last phase at 0.`);
    }
  });
}

/** Best damage per hit the player can ever deal, or 0. */
export function playerHitDamage(spec: GameSpec): number {
  const weaponIds = new Set([spec.player.primary, spec.player.secondary, spec.player.special].filter(Boolean));
  for (const it of spec.items) if (it.kind === "weapon" && it.ref) weaponIds.add(it.ref);
  let best = 0;
  for (const w of spec.weapons) {
    if (weaponIds.has(w.id) && !NON_DAMAGING.has(w.kind)) best = Math.max(best, t5(WEAPON_DAMAGE, w.damage));
  }
  if (spec.meta.view === "side" && spec.player.abilities.some((a) => a === "stomp" || a === "ground_pound")) {
    best = Math.max(best, t5(WEAPON_DAMAGE, 2));
  }
  return best;
}

export function checkFairness(ctx: Ctx): void {
  const { spec, ix } = ctx;
  const setting = DIFFICULTY_SETTING[spec.meta.difficulty];

  spec.bosses.forEach((b, bi) => {
    b.phases.forEach((p, pi) => {
      const path = `bosses[${bi}].phases[${pi}]`;
      if (p.attacks.every((a) => PASSIVE_PATTERNS.has(a.pattern))) {
        ctx.add("boss.phase_passive", `${path}.attacks`,
          `Phase ${pi + 1} of ${b.id} only uses ${[...new Set(p.attacks.map((a) => a.pattern))].join(" and ")}, so the boss never attacks in it.`,
          `Add an attacking pattern such as fan, slam or charge to this phase.`);
      }
      p.attacks.forEach((a, ai) => {
        if (a.pattern !== "summon" && a.pattern !== "shield_phase") return;
        const ap = `${path}.attacks[${ai}].minion`;
        if (!a.minion || !ix.enemies.has(a.minion)) {
          ctx.add("boss.minion_missing", ap,
            a.minion ? `${a.pattern} in ${b.id} names minion "${a.minion}", which is not an enemy.` : `${a.pattern} in ${b.id} has no minion.`,
            `Set minion to a weak enemy id: ${spec.enemies.filter((e) => e.toughness <= 2).map((e) => e.id).slice(0, 5).join(", ") || "(define one)"}.`);
        }
      });
    });
  });

  spec.enemies.forEach((e, ei) => {
    if (e.archetype !== "spawner" && e.archetype !== "splitter") return;
    if (!e.minion || !ix.enemies.has(e.minion)) {
      ctx.add("enemy.minion_missing", `enemies[${ei}].minion`,
        `${e.archetype} ${e.id} ${e.minion ? `names minion "${e.minion}", which is not an enemy` : "has no minion"}.`,
        `Set minion to another enemy id, e.g. ${spec.enemies.filter((x) => x.id !== e.id).map((x) => x.id).slice(0, 4).join(", ") || "(define one)"}.`);
      return;
    }
    // Follow minion links; a loop back to a spawner or splitter multiplies forever.
    const chain = [e.id];
    let cur = ix.enemies.get(e.minion);
    while (cur && (cur.archetype === "spawner" || cur.archetype === "splitter")) {
      if (chain.includes(cur.id)) {
        ctx.add("enemy.minion_loop", `enemies[${ei}].minion`, `Minion chain ${[...chain, cur.id].join(" → ")} loops, so enemies multiply without end.`,
          `Make the last minion in the chain an ordinary enemy (not a spawner or splitter).`);
        break;
      }
      chain.push(cur.id);
      cur = cur.minion ? ix.enemies.get(cur.minion) : undefined;
    }
  });

  // Can the player hurt what they must defeat?
  const dmg = playerHitDamage(spec);
  const mustFight = mustDefeat(spec);
  if (dmg === 0 && mustFight.length) {
    ctx.add("player.cannot_damage", "player.primary",
      `The player has no damaging weapon, but must defeat ${mustFight.slice(0, 3).join("; ")}.`,
      `Give the player a primary weapon whose kind is not "none" or "heal_pulse", or remove the fights.`);
  }

  if (dmg > 0) {
    const regionDifficulty = new Map<string, number>();
    for (const r of spec.regions) for (const m of r.enemies) regionDifficulty.set(m.enemy, Math.max(regionDifficulty.get(m.enemy) ?? 1, r.difficulty));
    spec.enemies.forEach((e, ei) => {
      const hp = t5(ENEMY_HP, e.toughness) * difficultyHpMul(regionDifficulty.get(e.id) ?? 1) * setting.enemyHp;
      const hits = Math.ceil(hp / dmg);
      if (hits > MAX_ENEMY_HITS) {
        ctx.add("enemy.too_tough", `enemies[${ei}].toughness`, `${e.id} takes about ${hits} of the player's best hits to defeat.`,
          `Lower its toughness or raise the player's weapon damage.`);
      }
    });
    spec.bosses.forEach((b, bi) => {
      const region = spec.regions.find((r) => r.boss === b.id);
      const hp = t5(BOSS_HP, b.toughness) * difficultyHpMul(region?.difficulty ?? 5) * setting.enemyHp;
      const hits = Math.ceil(hp / dmg);
      if (hits > MAX_BOSS_HITS) {
        ctx.add("boss.too_tough", `bosses[${bi}].toughness`, `${b.id} takes about ${hits} of the player's best hits to defeat.`,
          `Lower the boss's toughness or raise the player's weapon damage.`);
      }
    });
  }

  // Tell floors: every tier must leave at least FAIR.minTell of warning.
  BOSS_TELL_TIME.forEach((t, i) => { if (t < FAIR.minTell) ctx.add("fair.tell_floor", "tuning.BOSS_TELL_TIME", `Boss tell for speed tier ${i + 1} is ${t}s, under the ${FAIR.minTell}s floor.`, "Raise the tuning table."); });
  ENEMY_TELL_TIME.forEach((t, i) => { if (t < FAIR.minTell) ctx.add("fair.tell_floor", "tuning.ENEMY_TELL_TIME", `Enemy tell for aggression tier ${i + 1} is ${t}s, under the ${FAIR.minTell}s floor.`, "Raise the tuning table."); });

  checkWaveOne(ctx);

  if (spec.lose.death === "permadeath" && spec.meta.minutes > PERMADEATH_MINUTES) {
    ctx.add("lose.permadeath_long", "lose.death", `Permadeath in a ${spec.meta.minutes}-minute game makes one mistake cost the whole run.`,
      `Use death: "respawn", or shorten the game to ${PERMADEATH_MINUTES} minutes or less.`);
  }
}

/** Fights the player cannot avoid, described for messages. */
export function mustDefeat(spec: GameSpec): string[] {
  const out: string[] = [];
  for (const r of spec.regions) {
    if (r.boss) out.push(`boss ${r.boss} in ${r.id}`);
    for (const b of r.beats) if (b.beat === "combat_room" || b.beat === "miniboss" || b.beat === "waves") out.push(`the ${b.beat} in ${r.id}`);
    for (const c of r.connections) if (c.gate?.kind === "clear") out.push(`the enemies guarding ${r.id} → ${c.to}`);
  }
  for (const q of spec.quests) for (const s of q.stages) {
    if (s.objective.type === "defeat" || s.objective.type === "clear") out.push(`${s.objective.type} ${s.objective.ref} for quest ${q.id}`);
  }
  return out;
}

/**
 * Wave 1 must be answerable with the starting weapon: the sim's roster (sim logic/roster.ts)
 * keeps ranged enemies that stand off farther than the primary weapon reaches out of wave 1
 * of a multi-wave region whenever the mix has anything else. Reported when it has nothing else.
 */
export function checkWaveOne(ctx: Ctx): void {
  const spec = ctx.spec;
  if (spec.open) return;
  const reach = startReach(spec);
  spec.regions.forEach((r, ri) => {
    if (!r.waves || r.waves.count < 2 || !r.enemies.length) return;
    for (const e of waveRoster(spec, r, 1)) {
      if (!outranges(spec, e)) continue;
      ctx.add("fair.wave_outrange", `regions[${ri}].enemies`,
        `Wave 1 in ${r.id} can only field ${e.id}, a ${e.archetype} that attacks from about ${Math.round(standoff(e))} tiles, beyond the ${Math.round(reach * 10) / 10}-tile reach of the starting weapon ${spec.player.primary || "(none)"}.`,
        `Add a weaker close-range enemy to ${r.id}'s mix, or give the player a ranged primary weapon with more range.`);
    }
  });
}
