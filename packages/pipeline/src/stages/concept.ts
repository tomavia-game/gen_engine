import type { ArtFamily, GameFingerprint } from "@gen/spec";
import { fittingUse, isFingerprint, powerWords, settleOpenPlan, type OpenPlan } from "@gen/design";
import type { ReadyVocab } from "@gen/verify";
import { conceptSchema, openWish, type Concept, type ConceptsOut } from "../idea/concept";
import { partsSchema, partsNeeded, type IdeaParts } from "../idea/parts";
import { pickConcept, settleConcept, type PickContext } from "../idea/pick";
import { conceptOn, readyVocab } from "../idea/switch";
import { conceptSystem, conceptUser, partsSystem, partsUser, withConceptBlock, withWorldShape } from "../prompts/concept";
import { hash } from "../util/text";
import { RefusalError } from "../util/retry";
import { timed, type Run } from "./context";
import { familyDrawn } from "./drawings";
import { withNotes } from "./notes";

export const RECENT_GAMES = 12;
const RECENT_MS = 4000;
const CUTE = /\b(?:cute|cos(?:y|ie)|coz(?:y|ie)\w*|adorable|wholesome|story ?book|fairy ?tale|nursery|toddlers?|(?:for|my) (?:\w+ ){0,3}(?:kids?|child(?:ren)?|daughter|son|toddler))\b/i;

export const asksCute = (prompt: string, axes: Pick<Run["axes"], "mood" | "decided">): boolean =>
  CUTE.test(prompt) || (!!axes.decided?.includes("tone") && (axes.mood === "cozy" || axes.mood === "playful"));

export async function recentGames(run: Pick<Run, "host" | "clock" | "log">): Promise<GameFingerprint[]> {
  if (!run.host.recentGames) return [];
  try {
    const got = await Promise.race([run.host.recentGames(), run.clock.sleep(RECENT_MS).then(() => [])]);
    return (Array.isArray(got) ? got : []).filter(isFingerprint).slice(0, RECENT_GAMES);
  } catch (err) {
    run.log(`[concept] recent games could not be read: ${String((err as Error).message).slice(0, 120)}`);
    return [];
  }
}

function context(run: Run, ready: ReadyVocab, recent: readonly GameFingerprint[]): PickContext {
  return {
    view: run.open ? "top" : run.axes.view, open: !!run.open, ready, recent, peaceful: run.axes.combat === "none", cute: asksCute(run.prompt, run.axes),
    look: run.axes.look as ArtFamily | undefined, seed: run.seed,
  };
}

export async function stageConcept(run: Run): Promise<Concept | null> {
  if (!conceptOn(run.host.env)) return null;
  const ready = readyVocab(run.host.env, run.axes.view, !!run.open);
  const recent = await recentGames(run);
  run.ready = ready;
  run.recent = recent;
  const ctx = context(run, ready, recent);
  try {
    const out = await timed(run, "concept", () => run.models.json<ConceptsOut>({
      role: "top", label: "concept", system: conceptSystem(ctx.view, ctx.open, ready),
      user: withNotes(conceptUser(run.prompt, run.axes, run.preferences, recent, run.axes.look), run.creatorNotes),
      schema: conceptSchema(ctx.view, ctx.open, ready).json, schemaName: "concepts",
      effort: "medium", maxTokens: 14000, timeoutMs: run.deadline.callTimeout(75_000), noRetry: true,
    }));
    const r = pickConcept(out.concepts ?? [], ctx);
    if (r) {
      for (const x of r.all) run.log(`[concept] ${x === r.picked ? "*" : " "} ${x.score} "${x.concept.name}" (${x.concept.power.id}, ${x.concept.shape}; nearest recent ${x.nearest}${x.faults.length ? `; ${x.faults.join(", ")}` : ""})`);
      run.notes.push(`concept: "${r.picked.concept.surprise}" chosen from ${r.all.length}, score ${r.picked.score}, nearest recent game ${r.picked.nearest}`);
      return r.picked.concept;
    }
    run.log("[concept] no concept came back; dealt one by code");
  } catch (err) {
    if (err instanceof RefusalError) throw err;
    run.log(`[concept] failed: ${String((err as Error).message).slice(0, 200)}; dealt one by code`);
  }
  run.notes.push("concept: the model gave none, so code dealt one");
  return dealConcept(run, ctx);
}

export function dealConcept(run: Pick<Run, "prompt" | "seed" | "axes">, ctx: PickContext): Concept {
  const h = hash(`${run.seed}|${run.prompt}`);
  const of = <T>(xs: readonly T[], k: number): T => xs[(h >>> k) % xs.length]!;
  const power = ctx.ready.powers.length ? of(ctx.ready.powers, 3) : null;
  const substance = power === "pour" ? of(ctx.ready.substances, 7) : undefined;
  const w = power ? powerWords(power, substance) : null;
  const dealt: Concept = {
    name: "", familiar: "", surprise: w?.rule ?? "", minute: "", onlyHere: "",
    power: {
      id: power ?? "none", substance: substance ?? "none", use: (power && fittingUse(power, of(["tap", "land", "strike", "beat"], 11), ctx.view, substance)) || "tap", limit: of(["cooldown", "meter", "charges"] as const, 13),
      price: of(["none", "noise", "dark", "wear"] as const, 17), strength: 3, name: w?.name ?? "", rule: w?.rule ?? "", lesson: w?.lesson ?? "", finale: of(["escape", "mastery"] as const, 19),
    },
    shape: "journey", shapeHow: "", steps: [], opening: "", finale: "", boss: "", endings: [], changes: [], people: "",
    look: { family: ctx.cute ? "storybook" : of(["grit", "ink", "minimal"] as const, 5), ground: "", dark: "", light: "", accent: "", second: "", grain: 2, line: 2 },
    screen: { motif: of(["instrument", "dossier", "stencil", "glass", "poster", "thread"] as const, 9), gauge: of(["cells", "dial", "pulse", "column"] as const, 21), face: "condensed", place: of(["corners", "top", "bottom", "left"] as const, 23), motion: "ease", ink: "", paper: "", accent: "", health: "", power: "", goal: "" },
  };
  return settleConcept(dealt, ctx).concept;
}

export async function stageIdeaParts(run: Run, briefJson: string, plan: string): Promise<IdeaParts> {
  const c = run.concept;
  if (!c || !run.ready || !partsNeeded(c, run.ready)) return {};
  const ready = run.ready;
  try {
    return await timed(run, "skeleton_idea", () => run.models.json<IdeaParts>({
      role: "mid", label: "skeleton_idea", system: partsSystem(run.axes.view, ready),
      user: partsUser(run.prompt, c, briefJson, plan),
      schema: partsSchema(c, ready).json, schemaName: `idea_${c.shape}`, effort: "low", maxTokens: 12000, timeoutMs: run.deadline.callTimeout(80_000),
    }));
  } catch (err) {
    run.log(`[skeleton_idea] failed: ${String((err as Error).message).slice(0, 200)}`);
    run.notes.push("the parts of the concept were not written; code settled them from the concept");
    return {};
  }
}

export const worldShapeOf = (run: Pick<Run, "seed" | "prompt" | "open" | "axes">, c: Concept | null | undefined): OpenPlan =>
  settleOpenPlan(c ? openWish(c) : null, { seed: hash(`${run.seed}|${run.prompt}|world`), family: run.open || "core", length: run.axes.length, fights: run.axes.combat !== "none" });

export async function chooseConcept(run: Run, planned?: Concept | null): Promise<void> {
  const c = planned === undefined ? await stageConcept(run) : planned;
  run.drawn = familyDrawn(c?.look.family ?? run.axes.look);
  if (run.open) {
    run.world = worldShapeOf(run, c);
    run.models = withWorldShape(run.models, run.world);
    run.notes.push(`world: ${run.world.districts} districts, story missions by act ${run.world.acts.join("+")}, finale ${run.world.finale}${run.world.boss ? " with a boss" : ", no boss"}`);
  }
  if (!c) return;
  run.concept = c;
  run.ready ??= readyVocab(run.host.env, run.axes.view, !!run.open);
  run.models = withConceptBlock(run.models, c, !!run.open);
}
