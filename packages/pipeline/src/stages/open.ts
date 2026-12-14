/**
 * Open-world stages (docs/OPENWORLD.md, "Generation").
 *
 * Right after the brief, alongside the four skeleton parts and the brief
 * extras: the top model writes the open world's settings (brief_open), which
 * include the plan of vehicle, faction and material names. Then the open
 * parts run in parallel on the mid model, each optional: sandbox (vehicles,
 * factions, pedestrians, guns' ammo; city, core and both), crafting (blocks,
 * recipes, tools, materials; survival and both) and missions (every open
 * world). A part that fails is filled by compile()'s code defaults.
 *
 * Whether a game is an open world, and whether open worlds are switched on,
 * is decided here too (openFamilyOf).
 */
import { LAYOUTS, available, type OpenFamily } from "@gen/spec";
import { openFamilyFor } from "@gen/design";
import type { Axes } from "../authoring/axes";
import {
  briefOpenSchema, craftingSchema, missionsSchema, sandboxSchema, writesCrafting, writesSandbox,
  type BriefOpenOut, type CraftingOut, type MissionsOut, type OpenSections, type SandboxOut,
} from "../authoring/open";
import type { BriefOut } from "../authoring/schemas";
import { briefOpenSystem, briefOpenUser, openPartSystem, openPartUser, openPlanText } from "../prompts/stages";
import { slug, uniqueSlug } from "../util/text";
import { idPlan, writeTimeout } from "./design";
import { timed, type Run } from "./context";
import { stageActMissions } from "./story";
import type { StoryOut } from "../authoring/story";
import { budgetOf } from "../util/budget";
import { runFleshPlan, stageFlesh } from "./flesh";
import { fleshMissionsText } from "../prompts/flesh";
import { referenceBlock } from "../reference/block";

/**
 * Open worlds are generated when the engine can play them (the top_open layout
 * is enabled, which it is), or when PIPELINE_OPEN_WORLD=1 forces them on.
 * PIPELINE_OPEN_WORLD=0 switches them off (an operational kill switch): an
 * open-world request then becomes a regional top-view adventure.
 */
export function openWorldsEnabled(env: Record<string, string | undefined>): boolean {
  if (env.PIPELINE_OPEN_WORLD === "0") return false;
  return env.PIPELINE_OPEN_WORLD === "1" || (available(LAYOUTS, "top") as string[]).includes("top_open");
}

/** The open-world family the axes ask for ("" for a regional game). */
export function openFamilyOf(axes: Axes): OpenFamily | "" {
  const f = openFamilyFor(axes.genre, axes.secondaryGenre);
  if (f) return f;
  return axes.structure === "open_world" ? "core" : "";
}

/** Axes for a regional game when an open world was asked for but open worlds are off. */
export function regionalFallback(axes: Axes): Axes {
  return { ...axes, view: "top", genre: "top_down_adventure", secondaryGenre: "", structure: "connected" };
}

/** The open world's settings and the shared name plan. Failure leaves code defaults (compile copes). */
export async function stageBriefOpen(run: Run, brief: BriefOut): Promise<BriefOpenOut | null> {
  try {
    return await timed(run, "brief_open", () =>
      run.models.json<BriefOpenOut>({
        role: "top", label: "brief_open", system: briefOpenSystem(), user: briefOpenUser(run.prompt, run.axes, run.open!, JSON.stringify(brief)),
        schema: briefOpenSchema().json, schemaName: "brief_open", effort: "low", maxTokens: 8000, timeoutMs: run.deadline.callTimeout(budgetOf(run).briefOpenMs),
      }),
    );
  } catch (err) {
    run.log(`[brief_open] failed: ${String((err as Error).message).slice(0, 200)}`);
    run.notes.push("open-world settings failed; code defaults used");
    return null;
  }
}

/** Ids for the names the open world's settings planned (vehicles, factions, materials). */
export function openIdPlan(bo: BriefOpenOut | null): string {
  if (!bo) return "";
  const lines: string[] = [];
  const section = (title: string, xs: { name: string; kind: string }[]) => {
    const used = new Set<string>();
    if (!xs.length) return;
    lines.push(`${title}:`);
    for (const x of xs) lines.push(`- ${uniqueSlug(slug(x.name), used)} = "${x.name}" (${x.kind})`);
  };
  section("vehicles", bo.vehicles ?? []);
  section("factions", bo.factions ?? []);
  section("natural blocks", bo.materials ?? []);
  if (bo.home) lines.push(`home landmark: ${slug(bo.home)} = "${bo.home}"`);
  return lines.join("\n");
}

async function openPart<T>(run: Run, part: "sandbox" | "crafting" | "missions", schema: ReturnType<typeof sandboxSchema | typeof craftingSchema | typeof missionsSchema>, user: string): Promise<T | null> {
  // Proven open-world set-ups from close published games (reference/block.ts); no context part when there are none.
  const refs = referenceBlock(run.references, "open");
  try {
    return await timed(run, part, () =>
      run.models.json<T>({
        role: "mid", label: part, system: openPartSystem(part), ...(refs ? { context: refs } : {}), user, schema: schema.json, schemaName: part,
        effort: "low", maxTokens: 20000, timeoutMs: writeTimeout(run, budgetOf(run).openPartMs),
      }),
    );
  } catch (err) {
    run.log(`[${part}] failed: ${String((err as Error).message).slice(0, 200)}`);
    run.notes.push(`open-world ${part} part failed; code defaults used`);
    return null;
  }
}

/**
 * The open parts, in parallel, after the open world's settings. Missions are
 * written for every family; sandbox and crafting only where the family has them.
 *
 * With a story bible (stages/story.ts) the missions are written one call per act from
 * its mission plan, once the bible is there; sandbox and crafting do not wait for it.
 * `brief` is the brief with the bible's cast already added. Without a bible (or when it
 * failed) one call writes every mission, as before.
 */
export async function stageOpenParts(run: Run, brief: BriefOut, briefOpen: BriefOpenOut | null, story: Promise<StoryOut | null> | StoryOut | null = null): Promise<OpenSections> {
  const family = run.open!;
  const b = JSON.stringify(brief);
  const plans = [`Id plan:\n${idPlan(brief)}`, openPlanText(openIdPlan(briefOpen)), briefOpen ? `Open-world settings:\n${JSON.stringify({ ...briefOpen, places: undefined })}` : ""].filter(Boolean).join("\n\n");
  // The missions learn which systems and new objectives this game has (docs/FLESHOUT.md).
  const flesh = runFleshPlan(run);
  const missionPlans = [plans, flesh ? fleshMissionsText(flesh) : ""].filter(Boolean).join("\n\n");
  const user = (p: "sandbox" | "crafting" | "missions") => openPartUser(run.prompt, run.axes, family, b, p === "missions" ? missionPlans : plans, p);
  const t0 = run.clock.now();
  const writeMissions = async (): Promise<{ missions: MissionsOut | null; story: StoryOut | null }> => {
    const st = await story;
    if (st?.acts?.length) {
      const byAct = await stageActMissions(run, brief, missionPlans, st);
      if (byAct) return { missions: byAct, story: st };
      run.notes.push("missions by act all failed; written in one call");
    }
    return { missions: await openPart<MissionsOut>(run, "missions", missionsSchema(), user("missions")), story: st };
  };
  const [sandbox, crafting, written, fleshed] = await Promise.all([
    writesSandbox(family) ? openPart<SandboxOut>(run, "sandbox", sandboxSchema(), user("sandbox")) : Promise.resolve(null),
    writesCrafting(family) ? openPart<CraftingOut>(run, "crafting", craftingSchema(), user("crafting")) : Promise.resolve(null),
    writeMissions(),
    stageFlesh(run, b, plans),
  ]);
  run.timings.open_parts = run.clock.now() - t0;
  return {
    family, briefOpen, sandbox, crafting, missions: written.missions, ...(written.story ? { story: written.story } : {}),
    ...(fleshed.streets ? { streets: fleshed.streets } : {}), ...(fleshed.wild ? { wild: fleshed.wild } : {}),
  };
}
