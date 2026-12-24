import { HUMAN, HUMAN_PASS, HUMAN_SEEDS, PROFILE_FOR, type Difficulty, type GameSpec, type HumanBossResult, type HumanProfile } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../../static";
import { playthrough } from "../playtest";
import { planHints } from "../shared";
import { calibrate } from "./calibrate";
import { humanFight } from "./fight";
import { judgeBoss, triesToMeasure } from "./stage";

export interface BossCheck {
  measured: boolean;
  pass: boolean;
  difficulty: Difficulty;
  profile: HumanProfile["id"];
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
  const main = playthrough(st.spec, world, { seed, hints, balance, maxBossAttempts: 1 });
  const at = main.bot.bossStarts.find((s) => s.ref === ref);
  if (!at) return { measured: false, pass: false, difficulty, profile: profile.id };
  const limit = triesToMeasure(profile, pass);
  const fights = Array.from({ length: o.seeds ?? HUMAN_SEEDS }, (_, i) =>
    humanFight(st.spec, world, ref, at.at, balance, profile, seed * 31 + i, hints, { tries: limit, minutesPlayed: (at.seconds / 60) * profile.timeFactor * 0.6, cap: pass.seconds[1] * 2 }));
  const result = judgeBoss(ref, fights, pass, limit);
  return { measured: true, pass: result.verdict === "ok", difficulty, profile: profile.id, result };
}
