import type { Action, Cond, Ending, GameSpec, Npc, OpenWorld, Quest } from "@gen/spec";
import { clip, int, slug, str, uniqueSlug } from "../../util/text";
import type { Ctx } from "../logic";
import { list, o, type OpenCtx, type Rec } from "./context";

export const MAX_BARKS = 4;

export function registerEndings(oc: OpenCtx, ctx: Ctx): void {
  const used = new Set<string>();
  list(oc.story.endings).slice(0, 4).forEach((e, i) => {
    const id = uniqueSlug(slug(str(e.id).trim() || e.title, `ending_${i + 1}`), used);
    ctx.t.ending.add(id, e.title, `ending_${i + 1}`);
  });
}

export const rawAct = (m: Rec): number => int(o(m.mission).act ?? m.act, 0, 0, 5);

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
  const conditional = out.filter((e) => e.if.length);
  const plain = out.filter((e) => !e.if.length);
  const sorted = [...conditional, ...plain];
  if (plain.length > 1) fix(`endings: ${plain.length} had no conditions; only the first of them can show`);
  const lastE = sorted[sorted.length - 1]!;
  if (lastE.if.length) (lastE.if = []), fix(`ending ${lastE.id}: the last ending always applies`);
  const kept = new Set(sorted.map((e) => e.id));
  for (const l of actionLists(s)) {
    for (let i = l.length - 1; i >= 0; i--) {
      const a = l[i]!;
      if (a.do === "set_ending" && !kept.has(a.ref)) (l.splice(i, 1), fix(`set_ending ${a.ref}: the ending is gone; removed`));
    }
  }
  return sorted;
}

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
