/**
 * Stages 2 and 3: design brief (top model) and spec skeleton (mid model).
 *
 * The skeleton is written by two parallel calls (cast; world and logic) that
 * share one cached system prompt and follow an id plan derived in code from
 * the brief's names, which roughly halves the stage's latency. compile()
 * reconciles any reference that still differs (aliases and nearest match).
 */
import { selectCards, genreRecipe } from "../adapters/design";
import { SKELETON_CAST_KEYS, SKELETON_WORLD_KEYS, briefSchema, skeletonSchema, type BriefOut, type SkeletonOut } from "../authoring/schemas";
import { briefSystem, briefUser, cardsText, skeletonSystem, skeletonUser, type SkeletonPart } from "../prompts/stages";
import { pick } from "../schema/builder";
import { slug, uniqueSlug } from "../util/text";
import { timed, type Run } from "./context";

export function designContext(run: Run): string {
  const genres = [run.axes.genre, run.axes.secondaryGenre].filter(Boolean);
  const cards = selectCards({ view: run.axes.view, genres, tags: run.axes.tags }, 6);
  return cardsText(cards, genreRecipe(run.axes.genre), run.axes.genre);
}

export async function stageBrief(run: Run): Promise<BriefOut> {
  return timed(run, "brief", () =>
    run.models.json<BriefOut>({
      role: "top", label: "brief", system: briefSystem(run.axes.view), context: designContext(run),
      user: briefUser(run.prompt, run.axes, run.preferences), schema: briefSchema(run.axes.view).json, schemaName: "brief",
      effort: "medium", maxTokens: 16000, timeoutMs: run.deadline.callTimeout(80_000),
    }),
  );
}

/** Ids for every named entity in the brief, one line per entity. */
export function idPlan(brief: BriefOut): string {
  const lines: string[] = [];
  const section = (title: string, xs: { name: string; extra: string }[]) => {
    const used = new Set<string>();
    if (!xs.length) return;
    lines.push(`${title}:`);
    for (const x of xs) lines.push(`- ${uniqueSlug(slug(x.name), used)} = "${x.name}"${x.extra ? ` (${x.extra})` : ""}`);
  };
  section("regions (in play order)", (brief.regions ?? []).map((r) => ({ name: r.name, extra: `${r.biome}, ${r.layout}` })));
  section("npcs", (brief.cast ?? []).map((c) => ({ name: c.name, extra: c.role })));
  section("weapons", (brief.weapons ?? []).map((w) => ({ name: w.name, extra: `${w.kind}, ${w.role}` })));
  section("enemies", (brief.enemies ?? []).map((e) => ({ name: e.name, extra: e.archetype })));
  section("bosses", (brief.bosses ?? []).map((b) => ({ name: b.name, extra: b.region })));
  section("items", (brief.items ?? []).map((i) => ({ name: i.name, extra: i.kind })));
  return lines.join("\n");
}

async function part(run: Run, brief: BriefOut, plan: string, which: SkeletonPart): Promise<Partial<SkeletonOut>> {
  const keys: readonly string[] = which === "cast" ? SKELETON_CAST_KEYS : SKELETON_WORLD_KEYS;
  return timed(run, `skeleton_${which}`, () =>
    run.models.json<Partial<SkeletonOut>>({
      role: "mid", label: `skeleton_${which}`, system: skeletonSystem(run.axes.view), context: designContext(run),
      user: skeletonUser(run.prompt, run.axes, JSON.stringify(brief), plan, which),
      schema: pick(skeletonSchema(run.axes.view).json, [...keys]), schemaName: `skeleton_${which}`,
      effort: "low", maxTokens: 24000, timeoutMs: run.deadline.callTimeout(80_000),
    }),
  );
}

export async function stageSkeleton(run: Run, brief: BriefOut): Promise<SkeletonOut> {
  const plan = idPlan(brief);
  const t0 = run.clock.now();
  const [cast, world] = await Promise.all([part(run, brief, plan, "cast"), part(run, brief, plan, "world")]);
  run.timings.skeleton = run.clock.now() - t0;
  return { ...cast, ...world } as SkeletonOut;
}
