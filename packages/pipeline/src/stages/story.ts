/**
 * The story stages of an open world (docs/FLESHOUT.md, P1).
 *
 * - The story bible (top model) runs right after the brief, alongside the open
 *   world's settings. Its cast joins the brief's, so the skeleton writes every named
 *   character as an NPC, and every later stage reads it.
 * - The missions are then written one call per act (mid model, in parallel), from the
 *   bible's mission plan, so each act's missions agree with the others' ids and a
 *   repair can rewrite one act without touching the rest.
 * Each is optional: without a bible the single missions call of stages/open.ts runs;
 * a failed act leaves the others (compile reconnects the chain).
 */
import { missionsSchema, type MissionOut, type MissionsOut } from "../authoring/open";
import type { BriefOut } from "../authoring/schemas";
import { storySchema, type StoryOut } from "../authoring/story";
import { openPartSystem } from "../prompts/stages";
import { actUser, missionPlan, storySystem, storyUser } from "../prompts/story";
import { storedContext } from "../context/stored";
import { budgetOf } from "../util/budget";
import { slug } from "../util/text";
import { timed, type Run } from "./context";
import { writeTimeout } from "./design";

/** The bible. Null on failure: the game is built without acts, as before. */
export async function stageStory(run: Run, brief: BriefOut): Promise<StoryOut | null> {
  // Stored context (context/stored.ts: names published games close to this one took); no context part when there is none.
  const stored = storedContext(run, "story");
  try {
    const out = await timed(run, "story", () =>
      run.models.json<StoryOut>({
        role: "top", label: "story", system: storySystem(), ...(stored ? { context: stored } : {}), user: storyUser(run.prompt, run.axes, run.open ?? "core", JSON.stringify(brief), run.creatorNotes),
        schema: storySchema().json, schemaName: "story", effort: "medium", maxTokens: 16000, timeoutMs: run.deadline.callTimeout(budgetOf(run).storyMs),
      }),
    );
    return tidyStory(out);
  } catch (err) {
    run.log(`[story] failed: ${String((err as Error).message).slice(0, 200)}`);
    run.notes.push("story bible failed; missions written in one call without acts");
    return null;
  }
}

/** The bible within its documented sizes: at most twelve characters, five acts, three endings. */
export function tidyStory(s: StoryOut): StoryOut {
  return {
    ...s,
    cast: (s.cast ?? []).filter((c) => c?.name).slice(0, 12),
    acts: (s.acts ?? []).filter((a) => a && (a.missions ?? []).length).slice(0, 5).map((a) => ({ ...a, missions: (a.missions ?? []).slice(0, 4), side: (a.side ?? []).slice(0, 2) })),
    choices: (s.choices ?? []).filter((c) => c?.flag).slice(0, 2).map((c) => ({ ...c, flag: slug(c.flag) })),
    endings: (s.endings ?? []).slice(0, 3).map((e) => ({ ...e, flag: e.flag ? slug(e.flag) : "" })),
  };
}

/**
 * The brief with the bible's cast added (same names kept once), so the id plan and the
 * skeleton's people part name every character of the story. The brief's own cast comes first.
 */
export function withStoryCast(brief: BriefOut, story: StoryOut | null): BriefOut {
  if (!story) return brief;
  const cast = [...(brief.cast ?? [])];
  const regionNames = new Set((brief.regions ?? []).map((r) => slug(r.name)));
  const start = brief.regions?.[0]?.name ?? "";
  for (const c of story.cast ?? []) {
    if (cast.length >= 12) break;
    if (cast.some((x) => slug(x.name) === slug(c.name))) continue;
    const concept = [c.wants, c.relation].filter(Boolean).join(" ");
    cast.push({ name: c.name, role: c.role, concept, region: regionNames.has(slug(c.region)) ? c.region : start });
  }
  return { ...brief, cast };
}

/**
 * The missions, one call per act, in parallel. Missions come back in act order with
 * `act` set; null when every act failed (compile then has no missions section).
 */
export async function stageActMissions(run: Run, brief: BriefOut, plans: string, story: StoryOut): Promise<MissionsOut | null> {
  const plan = missionPlan(story);
  const acts = plan.acts.length;
  const t0 = run.clock.now();
  const settled = await Promise.allSettled(plan.acts.map((a) => actMissions(run, brief, plans, story, a.act, acts, plan)));
  run.timings.missions = run.clock.now() - t0;
  const missions: MissionOut[] = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") missions.push(...r.value);
    else {
      run.log(`[missions_act${i + 1}] failed: ${String((r.reason as Error)?.message).slice(0, 200)}`);
      run.notes.push(`missions of act ${i + 1} failed; the story continues without them`);
    }
  });
  return missions.length ? { missions: orderMissions(missions) } : null;
}

async function actMissions(run: Run, brief: BriefOut, plans: string, story: StoryOut, act: number, acts: number, plan: ReturnType<typeof missionPlan>): Promise<MissionOut[]> {
  // Stored context (context/stored.ts: proven open-world set-ups from close published games); no context part when there is none.
  const refs = storedContext(run, "open");
  const out = await timed(run, `missions_act${act}`, () =>
    run.models.json<MissionsOut>({
      role: "mid", label: `missions_act${act}`, system: openPartSystem("missions"), ...(refs ? { context: refs } : {}),
      user: actUser(run.prompt, run.axes, run.open ?? "core", JSON.stringify(brief), plans, story, plan, act),
      schema: missionsSchema({ act, acts }).json, schemaName: "missions", effort: "low", maxTokens: 20000, timeoutMs: writeTimeout(run, budgetOf(run).actMissionsMs),
    }),
  );
  // Only the last act may hold the finale; an act that wrote another act's planned mission keeps it out.
  const others = new Set(plan.acts.filter((a) => a.act !== act).flatMap((a) => a.missions.map((m) => m.id)));
  return (out.missions ?? [])
    .filter((m) => !others.has(slug(m.id || m.title, "")))
    .map((m) => ({ ...m, kind: m.kind === "finale" && act !== acts ? "story" : m.kind, act }));
}

/** Story missions and the finale in act order (the finale last), each act's side content after its story missions. */
export function orderMissions(missions: MissionOut[]): MissionOut[] {
  const act = (m: MissionOut) => m.act ?? 1;
  const rank = (m: MissionOut) => (m.kind === "finale" ? 2 : m.kind === "story" ? 0 : 1);
  const finaleLast = (m: MissionOut) => (m.kind === "finale" ? 1 : 0);
  return missions.map((m, i) => ({ m, i })).sort((a, b) => finaleLast(a.m) - finaleLast(b.m) || act(a.m) - act(b.m) || rank(a.m) - rank(b.m) || a.i - b.i).map((x) => x.m);
}
