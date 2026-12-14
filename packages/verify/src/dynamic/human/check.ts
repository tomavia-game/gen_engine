/**
 * "Is this boss fight inside the window for this game's difficulty?" for callers outside verify()
 * (a revision's "make the boss harder", a re-balance tool): the game's own profile
 * (PROFILE_FOR[spec.meta.difficulty]) fights the boss with the given multipliers on several seeds,
 * as a chain of attempts each, from the situation the mid-skill bot's playthrough meets it in.
 *
 * Deterministic for (spec, ref, balance, seeds). Costs one playthrough by the mid-skill bot up to
 * the boss plus seeds x tries fights: about 0.5 to 3 s for a regional game. Regional games only.
 */
import { HUMAN, HUMAN_PASS, HUMAN_SEEDS, PROFILE_FOR, type Difficulty, type GameSpec, type HumanBossResult, type HumanProfile } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../../static";
import { playthrough } from "../playtest";
import { planHints } from "../shared";
import { calibrate } from "./calibrate";
import { humanFight } from "./fight";
import { judgeBoss, triesToMeasure } from "./stage";

export interface BossCheck {
  /** False when the boss is never met by the mid-skill bot with these multipliers (nothing was measured). */
  measured: boolean;
  /** Inside the difficulty's window: neither too hard nor trivial. */
  pass: boolean;
  difficulty: Difficulty;
  profile: HumanProfile["id"];
  /** Usual winning try, share of seeds that won, seconds and health lost of the winning attempts, and the verdict. */
  result?: HumanBossResult;
}

export function checkBossFight(spec: GameSpec, ref: string, balance: Record<string, number>, o: { seeds?: number; calibration?: Parameters<typeof calibrate>[2] } = {}): BossCheck {
  const difficulty = spec.meta.difficulty as Difficulty;
  const pass = HUMAN_PASS[difficulty];
  const profile = calibrate(HUMAN[PROFILE_FOR[difficulty]], difficulty, o.calibration);
  const st = runStatic(spec, {});
  const seed = st.spec.meta.seed;
  const world = buildWorld(st.spec, seed);
  const hints = planHints({ static: st });
  // The situation at the fight does not depend on the boss's own multipliers; one attempt is enough to reach it.
  const main = playthrough(st.spec, world, { seed, hints, balance, maxBossAttempts: 1 });
  const at = main.bot.bossStarts.find((s) => s.ref === ref);
  if (!at) return { measured: false, pass: false, difficulty, profile: profile.id };
  const limit = triesToMeasure(profile, pass);
  const fights = Array.from({ length: o.seeds ?? HUMAN_SEEDS }, (_, i) =>
    humanFight(st.spec, world, ref, at.at, balance, profile, seed * 31 + i, hints, { tries: limit, minutesPlayed: (at.seconds / 60) * profile.timeFactor * 0.6, cap: pass.seconds[1] * 2 }));
  const result = judgeBoss(ref, fights, pass, limit);
  return { measured: true, pass: result.verdict === "ok", difficulty, profile: profile.id, result };
}
