/**
 * The story of an open world (docs/FLESHOUT.md, P1 and M1): the story bible becomes
 * `spec.open.story` (acts, endings, the rival), each mission gets its act, and the
 * narrative's barks become `Npc.barks`.
 *
 * Compile settles what the simulation relies on:
 * - acts are 1..n and a story mission never belongs to an earlier act than the one before it;
 * - endings: those waiting on a flag nothing sets are dropped (with any set_ending naming
 *   them), conditional endings come first and the last one has no conditions, so one
 *   always applies;
 * - barks: at most four per character, conditional lines first and the everyday greeting
 *   last, conditions only on flags something sets and quests that exist.
 */
import type { Action, Cond, Ending, GameSpec, Npc, OpenWorld, Quest } from "@gen/spec";
import { clip, int, slug, str, uniqueSlug } from "../../util/text";
import type { Ctx } from "../logic";
import { list, o, type OpenCtx, type Rec } from "./context";

/** Most barks one character gets (the spec allows six). */
export const MAX_BARKS = 4;

/** Register the bible's ending ids before actions are normalised, so `set_ending` can name them. */
export function registerEndings(oc: OpenCtx, ctx: Ctx): void {
  const used = new Set<string>();
  list(oc.story.endings).slice(0, 4).forEach((e, i) => {
    // The bible's id when it wrote one (set_ending actions name it), else one from the title.
    const id = uniqueSlug(slug(str(e.id).trim() || e.title, `ending_${i + 1}`), used);
    ctx.t.ending.add(id, e.title, `ending_${i + 1}`);
  });
}

/** The act a raw mission names (0 when none). */
export const rawAct = (m: Rec): number => int(o(m.mission).act ?? m.act, 0, 0, 5);

/**
 * `spec.open.story` from the bible, and each mission's act. Returns undefined when the
 * game has no bible (missions then carry no act, as before).
 */
export function buildStory(oc: OpenCtx, ctx: Ctx, s: Pick<GameSpec, "quests" | "npcs" | "dialogues" | "rules">, fix: (m: string) => void): OpenWorld["story"] | undefined {
  const st = oc.story;
  const rawActs = list(st.acts).slice(0, 5);
  const acts = rawActs.map((a, i) => ({ title: clip(a.title || `Act ${i + 1}`, 40), intro: clip(a.intro, 160) }));
  assignActs(s.quests, acts.length, fix);
  const endings = buildEndings(oc, ctx, s, fix);
  const rival = ctx.t.npc.resolve(o(st.rival).name ?? st.rival, undefined, 0.7);
  if (!acts.length && !endings.length && !rival) return undefined;
  return { acts, endings, rival };
}

/**
 * Missions' acts: clamped to the acts that exist, and in order along the story chain (a
 * story mission written for an earlier act than the one before it joins that one's act).
 * Missions without an act take the act of the mission they require. No acts: no act.
 */
export function assignActs(quests: Quest[], acts: number, fix: (m: string) => void): void {
  const missions = quests.filter((q) => q.mission);
  if (!acts) {
    for (const q of missions) delete q.mission!.act;
    return;
  }
  const byId = new Map(missions.map((q) => [q.id, q]));
  let last = 1;
  for (const q of missions) {
    const m = q.mission!;
    if (m.kind !== "story" && m.kind !== "finale") continue;
    let a = Math.min(acts, Math.max(1, m.act ?? last));
    if (a < last) (fix(`mission ${q.id}: act ${a} came after act ${last} in the story chain; it is in act ${last}`), (a = last));
    if (m.kind === "finale") a = acts;
    m.act = a;
    last = a;
  }
  for (const q of missions) {
    const m = q.mission!;
    if (m.kind === "story" || m.kind === "finale") continue;
    const req = m.requires.map((g) => byId.get(g.ref)?.mission?.act).find((x) => x !== undefined);
    m.act = Math.min(acts, Math.max(1, m.act ?? req ?? 1));
  }
}

/** Every action list of the spec, for finding and removing set_ending actions. */
function actionLists(s: Pick<GameSpec, "quests" | "dialogues" | "rules">): Action[][] {
  const out: Action[][] = [];
  for (const q of s.quests) {
    out.push(q.rewards);
    for (const st of q.stages) out.push(st.then, ...(st.begin ? [st.begin] : []));
  }
  for (const d of s.dialogues) for (const n of d.nodes) out.push(n.do, ...n.choices.map((c) => c.do));
  for (const r of s.rules) out.push(r.do);
  return out;
}

function buildEndings(oc: OpenCtx, ctx: Ctx, s: Pick<GameSpec, "quests" | "dialogues" | "rules">, fix: (m: string) => void): Ending[] {
  const raw = list(oc.story.endings).slice(0, 4);
  const ids = ctx.t.ending.ids;
  const chosen = new Set(actionLists(s).flatMap((l) => l.filter((a) => a.do === "set_ending").map((a) => a.ref)));
  const out: Ending[] = [];
  raw.forEach((e, i) => {
    const id = ids[i];
    const text = clip(e.text, 240);
    if (!id || !text) return;
    const flag = str(e.flag).trim() ? slug(e.flag) : "";
    let cond: Cond[] = [];
    if (flag) {
      if (ctx.flagsSet.has(flag)) cond = [{ test: "flag", ref: flag, op: e.set === false ? "not" : "is", n: 0 }];
      else if (!chosen.has(id)) return fix(`ending ${id}: waits on flag ${flag}, which nothing sets; dropped`);
    }
    out.push({ id, title: clip(e.title || "The End", 50), text, if: cond });
  });
  if (!out.length) return out;
  // Conditional endings first, then one that always applies (the sim shows the first whose conditions hold).
  const conditional = out.filter((e) => e.if.length);
  const plain = out.filter((e) => !e.if.length);
  const sorted = [...conditional, ...plain];
  if (plain.length > 1) fix(`endings: ${plain.length} had no conditions; only the first of them can show`);
  const lastE = sorted[sorted.length - 1]!;
  if (lastE.if.length) (lastE.if = []), fix(`ending ${lastE.id}: the last ending always applies`);
  // set_ending naming an ending that did not survive is removed.
  const kept = new Set(sorted.map((e) => e.id));
  for (const l of actionLists(s)) {
    for (let i = l.length - 1; i >= 0; i--) {
      const a = l[i]!;
      if (a.do === "set_ending" && !kept.has(a.ref)) (l.splice(i, 1), fix(`set_ending ${a.ref}: the ending is gone; removed`));
    }
  }
  return sorted;
}

/**
 * Barks from the narrative section: `{ npc, text, when, ref }` records. `when` is
 * always, flag, not_flag, quest_done or quest_active.
 */
export function buildBarks(raw: unknown, ctx: Ctx, npcs: Npc[], quests: Quest[], fix: (m: string) => void, acts = 0): void {
  const by = new Map<string, { cond: Cond[]; text: string }[]>();
  for (const b of list(raw)) {
    const npc = ctx.t.npc.resolve(b.npc);
    const text = clip(str(b.text).replace(/\s+/g, " ").trim(), 100);
    if (!npc || !text) continue;
    const when = slug(b.when, "always");
    let cond: Cond[] = [];
    if (when === "flag" || when === "not_flag") {
      const flag = str(b.ref).trim() ? slug(b.ref) : "";
      if (!flag || !ctx.flagsSet.has(flag)) continue;
      cond = [{ test: "flag", ref: flag, op: when === "flag" ? "is" : "not", n: 0 }];
    } else if (when === "quest_done" || when === "quest_active" || when === "quest_waiting") {
      const q = ctx.t.quest.resolve(b.ref);
      if (!q || !quests.some((x) => x.id === q)) continue;
      cond = [{ test: "quest", ref: q, op: when === "quest_done" ? "done" : when === "quest_active" ? "active" : "inactive", n: 0 }];
    } else if (when === "act") {
      // From that act on; a game without acts, or an act it does not have, keeps no such line.
      const n = int(b.ref, 0, 0, 5);
      if (n < 1 || n > acts) continue;
      cond = [{ test: "act", ref: "", op: "ge", n }];
    } else if (when === "night" || when === "day") {
      cond = [{ test: "night", ref: "", op: when === "night" ? "is" : "not", n: 0 }];
    }
    const lines = by.get(npc) ?? by.set(npc, []).get(npc)!;
    if (!lines.some((l) => l.text === text)) lines.push({ cond, text });
  }
  for (const n of npcs) {
    const lines = by.get(n.id);
    if (!lines?.length) continue;
    const ordered = [...lines.filter((l) => l.cond.length), ...lines.filter((l) => !l.cond.length).slice(0, 1)].slice(-MAX_BARKS);
    if (ordered.length < lines.length) fix(`npc ${n.id}: ${lines.length} barks; kept ${ordered.length}`);
    n.barks = ordered.map((l) => ({ if: l.cond, text: l.text }));
  }
}
