import type { FINDING_CAUSES, FindingKind } from "@gen/spec";
import { BRIEF } from "./thresholds";
import { num, percent } from "./text";

export interface Signals {
  kind: FindingKind;
  far: number;
  elsewhere: number;
  pushing: number;
  guided: boolean;
  guideDistance: number | null;
  guideOutside: number;
  source: { name: string; kind: string; tier: number; region?: { name: string; difficulty: number } } | null;
  sourceShare: number;
  sourceFalls: number;
  ground: boolean;
  botAttempts: number | null;
  neverBegan: boolean;
  slowLoad: boolean;
}

export const NO_SIGNALS: Omit<Signals, "kind"> = {
  far: 0, elsewhere: 0, pushing: 0, guided: false, guideDistance: null, guideOutside: 0, source: null, sourceShare: 0, sourceFalls: 0, ground: false, botAttempts: null, neverBegan: false, slowLoad: false,
};

export type CauseWhere = (typeof FINDING_CAUSES)[number];

export interface CauseRule {
  id: string;
  where: CauseWhere;
  when: (s: Signals) => boolean;
  why: (s: Signals) => string[];
}

const fight = (s: Signals) => s.kind === "deaths" || s.kind === "boss";
const botStruggled = (s: Signals) => (s.botAttempts ?? 0) >= BRIEF.botManyTries;
const hardSource = (s: Signals) => !!s.source && s.source.tier >= BRIEF.hardTier;
const mainSource = (s: Signals) => !!s.source && s.sourceShare >= BRIEF.mostDamage;
const hardAndCounted = (s: Signals) => hardSource(s) && s.sourceFalls >= BRIEF.sourceFalls;
const near = (s: Signals) => s.guideDistance !== null && s.guideDistance <= BRIEF.guideNear && s.elsewhere < 0.5;

function sourceWords(s: Signals): string[] {
  const x = s.source!;
  const out: string[] = [];
  if (hardSource(s)) out.push(`${x.name} (${x.kind}) has a tier of ${x.tier} out of 5.`);
  if (mainSource(s)) out.push(`${x.name} dealt ${percent(s.sourceShare, 1)} of all the damage these sessions took.`);
  if (x.region) out.push(`It stands in ${x.region.name}, whose difficulty is ${x.region.difficulty} out of 10. An enemy far above its region is the usual content fault.`);
  return out;
}

export const CAUSE_RULES: readonly CauseRule[] = [
  { id: "engine_kind", where: "engine", when: (s) => s.kind === "fault" || s.kind === "performance" || s.kind === "transport",
    why: () => ["Faults, frame rates and lost data come from the player, the renderer or the network path, not from a game's content."] },
  { id: "guide_outside", where: "engine", when: (s) => s.kind === "stall" && s.guideOutside > 0,
    why: () => [
      "The guide pointed at a place outside the area's grid, where nobody can go. The guide worked out a wrong target; the level is not the first suspect.",
      "Read how the guide turns the objective's place into the target on the screen, also for a step on the way such as an exit, a door or a key.",
    ] },
  { id: "guide_elsewhere", where: "unclear", when: (s) => s.kind === "stall" && s.guided && (s.far > 0.5 || s.elsewhere > 0.5 || (s.guideDistance ?? 0) > BRIEF.guideFar),
    why: (s) => [
      "The guide may point at the wrong place, or the way there is not readable.",
      s.elsewhere > 0.5 ? "The guide pointed into another area than the one people were in." : s.guideDistance !== null ? `The guide's target was ${num(s.guideDistance)} tiles from where people were.` : "Most spells were spent far from the target without closing in.",
    ] },
  { id: "marker_unusable", where: "content", when: (s) => s.kind === "stall" && s.pushing > 0.5 && near(s),
    why: () => ["Players reach the marker and cannot get to or use the target: they held a direction and did not move, within a few tiles of it.", "Look at this stage's target, the region's layout (the generator) and the code that completes the objective."] },
  { id: "marker_unclear", where: "unclear", when: (s) => s.kind === "stall" && near(s),
    why: () => ["People were at the marker and did not find what to do there: the target may not respond, or the instruction does not say how."] },
  { id: "no_marker", where: "unclear", when: (s) => s.kind === "stall" && !s.guided,
    why: () => ["The guide gave no place to go during the stall. Either this objective has no target by design or the guide failed to find one."] },
  { id: "stall_other", where: "unclear", when: (s) => s.kind === "stall",
    why: (s) => [s.pushing > 0.5
      ? "People held a direction and did not move, short of the guide's target: something on the way holds them up, or they were steering at a wall they took for the way."
      : "People kept playing without progress between the guide's target and other places. The numbers do not say whether the way is shut or not seen."] },
  { id: "bot_struggled", where: "unclear", when: (s) => fight(s) && botStruggled(s),
    why: (s) => [`The bot also needed ${num(s.botAttempts!)} attempts, so the checks let through a fight that is hard by their own measure: read the balance pass as well as the tiers.`] },
  { id: "hard_source_and_ground", where: "content", when: (s) => s.kind === "deaths" && s.ground && hardAndCounted(s),
    why: (s) => [
      "Two things knocked people down: the ground at one place, and an enemy whose tiers are high for where it stands. Either may be at fault, so reproduce both.",
      ...sourceWords(s),
      "The ground: a hazard or a fall at one place is the region's geometry, so the content or its generator.",
    ] },
  { id: "ground", where: "content", when: (s) => s.kind === "deaths" && s.ground,
    why: () => ["Most knock-downs came from the ground itself (a hazard or a fall) at one place: the region's geometry, so the content or its generator."] },
  { id: "hard_source", where: "content", when: (s) => fight(s) && (hardSource(s) || mainSource(s)),
    why: (s) => ["One source stands out, so its tiers are the first suspect.", ...sourceWords(s)] },
  { id: "fight_other", where: "unclear", when: fight,
    why: () => ["No single source stands out: the mix of enemies, the player's weapon and health, or the space may be at fault."] },
  { id: "slow_start", where: "engine", when: (s) => s.kind === "first_minute" && (s.neverBegan || s.slowLoad),
    why: (s) => [s.neverBegan ? "Some sessions never began play, so they stopped at loading or on the title screen." : "Loading was very slow for these sessions."] },
  { id: "mission", where: "unclear", when: (s) => s.kind === "mission",
    why: () => ["Either the stage's timer or fail condition is too tight (content), or the stage fails when it should not (engine). Reproduce it to tell."] },
  { id: "words", where: "unclear", when: (s) => s.kind === "slow" || s.kind === "lost",
    why: () => ["The bot knows the way and people do not: the instruction, the marker or the layout's readability is the first suspect."] },
  { id: "rest", where: "unclear", when: () => true,
    why: () => ["The numbers alone do not say why."] },
];

export function causeOf(s: Signals): { rule: string; where: CauseWhere; why: string[] } {
  const rule = CAUSE_RULES.find((r) => r.when(s))!;
  return { rule: rule.id, where: rule.where, why: rule.why(s) };
}
