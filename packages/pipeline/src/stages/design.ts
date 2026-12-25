import { lessonsBlock } from "../lessons";
import { BRIEF_EXTRA_KEYS, OPEN_SKELETON_PARTS, SKELETON_PARTS, briefSchema, skeletonSchema, type BriefOut, type SkeletonOut } from "../authoring/schemas";
import { briefExtrasUser, briefSystem, briefUser, designKnowledge, skeletonSystem, skeletonUser, type SkeletonPart } from "../prompts/stages";
import { pick } from "../schema/builder";
import { slug, uniqueSlug } from "../util/text";
import { timed, type Run } from "./context";
import { budgetOf } from "../util/budget";
import { notesBlock } from "../prompts/story";
import { makingBlock, makingOf } from "./making";
import { withReferenceBlock } from "../reference/block";
import { briefCollisions, renameLine } from "../reference/names";
import { storedContext } from "../context/stored";
import { storyFaults } from "./fit";

export function withNotes(user: string, notes: string | undefined): string {
  const fresh = (notes ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !user.includes(l)).join("\n");
  const block = notesBlock(fresh || undefined);
  return block ? `${user}\n\n${block}` : user;
}

export function designContext(run: Run): string {
  const genres = [run.axes.genre, run.axes.secondaryGenre].filter(Boolean);
  const knowledge = designKnowledge(run.open ? "top" : run.axes.view, genres, run.axes.tags, 6);
  const lessons = lessonsBlock({ view: run.axes.view, ...(run.open ? { open: run.open } : {}), difficulty: run.axes.difficulty }, run.lessons ?? [], run.host.env);
  return lessons ? `${knowledge}\n\n${lessons}` : knowledge;
}

const RENAME_RESERVE_MS = 120_000;

export async function stageBrief(run: Run, role: "top" | "mid" = "top"): Promise<BriefOut> {
  const full = briefSchema(run.axes.view, !!run.open).json;
  const coreKeys = Object.keys(full.properties ?? {}).filter((k) => !(BRIEF_EXTRA_KEYS as readonly string[]).includes(k));
  const user = withNotes(briefUser(run.prompt, run.axes, run.preferences), run.creatorNotes);
  const call = (extra?: string) => timed(run, "brief", () =>
    run.models.json<BriefOut>({
      role, label: role === "top" ? "brief" : "brief_mid", system: briefSystem(run.axes.view, !!run.open), context: withReferenceBlock(designContext(run), storedContext(run, "brief")),
      user: extra ? `${user}\n\n${extra}` : user, schema: pick(full, coreKeys), schemaName: "brief",
      effort: "medium", maxTokens: 16000, timeoutMs: run.deadline.callTimeout(role === "top" ? 65_000 : 50_000), noRetry: role === "top",
    }),
  );
  let core = await call();
  const found = briefCollisions(core, run.takenNames);
  const faults = storyFaults(core, run.prompt);
  const wrong = (b: BriefOut) => briefCollisions(b, run.takenNames).length + storyFaults(b, run.prompt).length;
  if (found.length || faults.length) {
    if (found.length) run.log(`[names] brief used taken names: ${found.map((c) => `${c.what} ${c.name}`).join(", ")}`);
    if (faults.length) run.log(`[story] ${faults.join(" ")}`);
    if (run.deadline.has(RENAME_RESERVE_MS)) {
      try {
        const again = await call([found.length ? renameLine(found) : "", ...faults].filter(Boolean).join("\n"));
        if (wrong(again) <= found.length + faults.length) core = again;
      } catch (err) {
        run.log(`[brief] second brief failed, keeping the first: ${String((err as Error).message).slice(0, 160)}`);
      }
    }
  }
  return { ...core, checklist: [], designNotes: [], titleCard: "" };
}

export async function stageBriefExtras(run: Run, brief: BriefOut): Promise<Pick<BriefOut, "checklist" | "designNotes" | "titleCard">> {
  try {
    const out = await timed(run, "brief_extras", () =>
      run.models.json<Pick<BriefOut, "checklist" | "designNotes" | "titleCard">>({
        role: "top", label: "brief_extras", system: briefSystem(run.axes.view, !!run.open), context: designContext(run),
        user: withNotes(briefExtrasUser(run.prompt, run.axes, run.preferences, JSON.stringify(brief)), run.creatorNotes),
        schema: pick(briefSchema(run.axes.view, !!run.open).json, [...BRIEF_EXTRA_KEYS]), schemaName: "brief_extras",
        effort: "low", maxTokens: 8000, timeoutMs: run.deadline.callTimeout(60_000),
      }),
    );
    return { checklist: out.checklist ?? [], designNotes: out.designNotes ?? [], titleCard: out.titleCard ?? "" };
  } catch (err) {
    run.log(`[brief_extras] failed: ${String((err as Error).message).slice(0, 200)}`);
    run.notes.push("brief extras failed; no checklist or design notes");
    return { checklist: [], designNotes: [], titleCard: "" };
  }
}

export function writeTimeout(run: Run, capMs: number): number {
  const reserve = run.open ? budgetOf(run).verifyReserveMs : 35_000;
  return Math.min(run.deadline.callTimeout(capMs), Math.max(30_000, run.deadline.remaining() - reserve));
}

export function idPlan(brief: BriefOut): string {
  const lines: string[] = [];
  const section = (title: string, xs: { name: string; extra: string }[]) => {
    const used = new Set<string>();
    if (!xs.length) return;
    lines.push(`${title}:`);
    for (const x of xs) lines.push(`- ${uniqueSlug(slug(x.name), used)} = "${x.name}"${x.extra ? ` (${x.extra})` : ""}`);
  };
  section("regions (in play order)", (brief.regions ?? []).map((r) => ({ name: r.name, extra: `${r.biome}, ${r.layout}` })));
  section("landmarks", (brief.regions ?? []).flatMap((r) => (r.landmarks ?? []).map((l) => ({ name: l, extra: `in ${r.name}` }))));
  section("npcs", (brief.cast ?? []).map((c) => ({ name: c.name, extra: c.role })));
  section("weapons", (brief.weapons ?? []).map((w) => ({ name: w.name, extra: `${w.kind}, ${w.role}` })));
  section("enemies", (brief.enemies ?? []).map((e) => ({ name: e.name, extra: e.archetype })));
  section("bosses", (brief.bosses ?? []).map((b) => ({ name: b.name, extra: b.region })));
  section("items", (brief.items ?? []).map((i) => ({ name: i.name, extra: i.kind })));
  return lines.join("\n");
}

async function part(run: Run, brief: BriefOut, plan: string, which: SkeletonPart): Promise<Partial<SkeletonOut>> {
  const making = makingOf(run.axes.makes ?? "");
  const user = skeletonUser(run.prompt, run.axes, JSON.stringify(brief), plan, which, !!run.open);
  const keys: readonly string[] = (run.open ? OPEN_SKELETON_PARTS : SKELETON_PARTS)[which];
  return timed(run, `skeleton_${which}`, () =>
    run.models.json<Partial<SkeletonOut>>({
      role: "mid", label: `skeleton_${which}`, system: skeletonSystem(run.axes.view, !!run.open), context: withReferenceBlock(designContext(run), storedContext(run, "skeleton")),
      user: making && which === "logic" ? `${user}\n\n${makingBlock(making)}` : user,
      schema: pick(skeletonSchema(run.axes.view, !!run.open).json, [...keys]), schemaName: `skeleton_${which}`,
      effort: "low", maxTokens: 24000, timeoutMs: writeTimeout(run, budgetOf(run).skeletonPartMs),
    }),
  );
}

export async function stageSkeleton(run: Run, brief: BriefOut): Promise<SkeletonOut> {
  const plan = idPlan(brief);
  const t0 = run.clock.now();
  const parts = ["fighters", "people", "regions", "logic"] as const;
  const settled = await Promise.allSettled(parts.map((p) => part(run, brief, plan, p)));
  run.timings.skeleton = run.clock.now() - t0;
  if (settled.every((r) => r.status === "rejected")) throw (settled[0] as PromiseRejectedResult).reason;
  const out: Partial<SkeletonOut> = {};
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") Object.assign(out, r.value);
    else {
      run.log(`[skeleton_${parts[i]}] failed: ${String((r.reason as Error)?.message).slice(0, 200)}`);
      run.notes.push(`skeleton ${parts[i]} part failed; built from the brief and code defaults`);
    }
  });
  return out as SkeletonOut;
}
