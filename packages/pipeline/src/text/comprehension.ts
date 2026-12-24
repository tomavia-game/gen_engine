import { writtenTextStyle, type GameSpec, type Quest } from "@gen/spec";
import { mentions, targetOf, winNames } from "@gen/verify";
import { S, type Infer } from "../schema/builder";
import { timed, type Run } from "../stages/context";
import { clip } from "../util/text";
import { getText, keyForPath } from "./keys";
import { stepPhrase } from "./templates";
import { firstMission, missionGiver } from "./open";

type Spec = GameSpec;

export interface FirstLook {
  title: string;
  tagline: string;
  goal: string;
  intro: string[];
  conversation: { who: string; lines: string[] } | null;
  quest: { title: string; stages: string[] } | null;
  marker?: string;
  tracker?: string;
}

export interface Truth {
  goalNames: string[];
  firstStep: string;
  firstTarget: string;
  firstPlace: string;
  startRegion: string;
}

function firstQuest(spec: Spec) {
  if (spec.open) return firstMission(spec) ?? spec.quests[0];
  return spec.quests.find((q) => q.main && q.auto) ?? spec.quests.find((q) => q.auto) ?? spec.quests.find((q) => q.main) ?? spec.quests[0];
}

function giverOf(spec: Spec, questId: string) {
  const q = spec.quests.find((x) => x.id === questId);
  if (q?.mission) return missionGiver(spec, q);
  const d = spec.dialogues.find((x) => x.nodes.some((n) => [...n.do, ...n.choices.flatMap((c) => c.do)].some((a) => a.do === "start_quest" && a.ref === questId)));
  return d ? spec.npcs.find((n) => n.dialogue === d.id) : undefined;
}

export function truthOf(spec: Spec): Truth {
  const startRegion = spec.regions.find((r) => r.id === spec.start)?.name ?? "";
  const q = firstQuest(spec);
  let firstStep = "";
  let firstTarget = "";
  let firstPlace = "";
  if (q && !q.auto) {
    const g = giverOf(spec, q.id);
    if (g) {
      const t = targetOf(spec, { type: "talk", ref: g.id, to: "", n: 1 });
      firstStep = stepPhrase(spec, { type: "talk", ref: g.id, to: "", n: 1 });
      firstTarget = t.name;
      firstPlace = t.place;
    }
  }
  if (!firstTarget && q?.stages[0]) {
    const o = q.stages[0].objective;
    const t = targetOf(spec, o);
    firstStep = stepPhrase(spec, o);
    firstTarget = t.name;
    firstPlace = t.place;
  }
  return { goalNames: winNames(spec), firstStep, firstTarget, firstPlace, startRegion };
}

function holdsAtStart(spec: Spec, conds: Spec["dialogues"][number]["starts"][number]["if"]): boolean {
  return conds.every((c) => {
    if (c.test === "quest") {
      const auto = !!spec.quests.find((q) => q.id === c.ref)?.auto;
      return c.op === "active" ? auto : c.op === "inactive" ? !auto : c.op === "done" ? false : c.op === "not";
    }
    if (c.test === "flag") return c.op === "not";
    return ["not", "lt", "le", "eq"].includes(c.op) && !(c.op === "eq" && c.n > 0);
  });
}

export function firstConversation(spec: Spec): FirstLook["conversation"] {
  const q = firstQuest(spec);
  const o = q?.stages[0]?.objective;
  const giver = q && !q.auto ? giverOf(spec, q.id) : undefined;
  const talkTo = giver ?? (o?.type === "talk" ? spec.npcs.find((n) => n.id === o.ref) : undefined);
  const start = spec.regions.find((r) => r.id === spec.start);
  const beatNpc = start?.beats.find((b) => b.beat === "npc" || b.beat === "shop")?.ref;
  const npc = talkTo ?? spec.npcs.find((n) => n.id === beatNpc) ?? spec.npcs.find((n) => n.region === spec.start);
  const d = npc ? spec.dialogues.find((x) => x.id === npc.dialogue) : undefined;
  if (!npc || !d) return null;
  const entry = d.starts.find((s) => holdsAtStart(spec, s.if)) ?? d.starts[d.starts.length - 1];
  return { who: npc.name, lines: walkConversation(spec, npc, entry?.node ?? d.nodes[0]?.id).lines };
}

function walkConversation(spec: Spec, npc: Spec["npcs"][number], from: string | undefined): { lines: string[]; paths: string[] } {
  const di = spec.dialogues.findIndex((x) => x.id === npc.dialogue);
  const d = spec.dialogues[di];
  const lines: string[] = [];
  const paths: string[] = [];
  if (!d) return { lines, paths };
  let id = from;
  for (let k = 0; k < 7 && id && id !== "end"; k++) {
    const ni = d.nodes.findIndex((x) => x.id === id);
    const n = d.nodes[ni];
    if (!n) break;
    const who = n.who === "player" ? "You" : n.who === "narrator" ? "Narrator" : spec.npcs.find((x) => x.id === n.who)?.name ?? npc.name;
    lines.push(`${who}: ${n.text}`);
    if (n.who !== "player") paths.push(`dialogues[${di}].nodes[${ni}].text`);
    if (n.choices.length) {
      lines.push(`(Your choices: ${n.choices.map((c) => `"${c.text}"`).join(" / ")})`);
      id = n.choices[0]!.next;
    } else id = n.next;
  }
  return { lines, paths };
}

const trackerLine = (when: string, step: string) => `${when}: the tracker reads "${step}" and a marker stands on that spot.`;

export function firstLook(spec: Spec): FirstLook {
  const look = openingLook(spec);
  const step = writtenTextStyle(spec) ? truthOf(spec).firstStep : "";
  return step ? { ...look, tracker: trackerLine("On screen while playing", step) } : look;
}

function openingLook(spec: Spec): FirstLook {
  const q = firstQuest(spec);
  if (spec.open && q?.mission) {
    const g = missionGiver(spec, q);
    return {
      title: spec.meta.title, tagline: spec.meta.tagline, goal: spec.text.goal, intro: spec.text.intro,
      conversation: firstConversation(spec), quest: null,
      marker: `Map: a mission marker labelled "${g ? `${g.name}: ` : ""}${q.title}".`,
    };
  }
  return {
    title: spec.meta.title,
    tagline: spec.meta.tagline,
    goal: spec.text.goal,
    intro: spec.text.intro,
    conversation: firstConversation(spec),
    quest: q ? { title: q.title, stages: q.stages.slice(0, 2).map((s) => s.text) } : null,
  };
}

export function renderFirstLook(l: FirstLook): string {
  return [
    `Title screen: "${l.title}" - ${l.tagline}`,
    l.goal ? `Goal shown on the title screen: ${l.goal}` : "",
    l.intro.length ? `Opening lines:\n${l.intro.map((x) => `- ${x}`).join("\n")}` : "Opening lines: (none)",
    l.quest ? `Quest log: "${l.quest.title}"\n${l.quest.stages.map((s, i) => `- step ${i + 1}: ${s}`).join("\n")}` : "Quest log: (empty)",
    l.marker ?? "",
    l.tracker ?? "",
    l.conversation ? `Your first conversation (with ${l.conversation.who}):\n${l.conversation.lines.join("\n")}` : "No one talks to you at the start.",
  ].filter(Boolean).join("\n\n");
}

export const comprehensionSchema = () =>
  S.obj({
    goal: S.str("What you must achieve to finish the game, in your own words, using the names you were shown. \"unknown\" if the screens do not say."),
    firstStep: S.str("The first thing you should do. \"unknown\" if the screens do not say."),
    where: S.str("Where you go to do it (the place's name). \"unknown\" if the screens do not say."),
    confusing: S.str("The most confusing thing on these screens, or \"\"."),
  });
export type ComprehensionAnswer = Infer<ReturnType<typeof comprehensionSchema>>;

export const COMPREHENSION_SYSTEM = `You are a person playing a small video game for the very first time. You have seen only the screens described in the message, nothing else. Answer three questions from those screens alone. Do not guess, infer from genre conventions, or invent names: if the screens do not tell you, answer "unknown". Use the exact names the screens use.`;

export interface Judgement {
  pass: boolean;
  goal: boolean;
  step: boolean;
  place: boolean;
  answer: ComprehensionAnswer;
  truth: Truth;
}

const unknown = (s: string) => !s.trim() || /^\s*(unknown|unclear|not sure|n\/a|none)\b/i.test(s);

export function judge(answer: ComprehensionAnswer, truth: Truth): Judgement {
  const a = { goal: String(answer.goal ?? ""), firstStep: String(answer.firstStep ?? ""), where: String(answer.where ?? ""), confusing: String(answer.confusing ?? "") };
  const goal = !unknown(a.goal) && (truth.goalNames.length ? truth.goalNames.some((n) => mentions(a.goal, n)) : true);
  const stepText = `${a.firstStep} ${a.where}`;
  const step = !unknown(a.firstStep) && (!truth.firstTarget || mentions(stepText, truth.firstTarget));
  const place = !truth.firstPlace || mentions(stepText, truth.firstPlace) || (!!truth.startRegion && truth.firstPlace === truth.startRegion && /\b(here|start|home)\b/i.test(stepText));
  return { pass: goal && step && place, goal, step, place, answer: a, truth };
}

export function writtenProblems(j: Judgement): string[] {
  const out: string[] = [];
  if (!j.goal) out.push(`A first-time tester could not tell the goal (they answered "${j.answer.goal}"). Winning requires ${j.truth.goalNames.map((n) => `"${n}"`).join(" or ") || "finishing the main quest"}: the goal must name it.`);
  return out;
}

export function comprehensionProblems(j: Judgement): string[] {
  const out: string[] = [];
  if (!j.goal) out.push(`A first-time tester could not tell the goal (they answered "${j.answer.goal}"). Winning requires ${j.truth.goalNames.map((n) => `"${n}"`).join(" or ") || "finishing the main quest"}: the goal and the first intro line must say so plainly.`);
  if (!j.step) out.push(`The tester could not tell what to do first (they answered "${j.answer.firstStep}"). The first step is "${j.truth.firstStep}": say it in the intro and in the first conversation.`);
  if (!j.place) out.push(`The tester could not tell where to go first (they answered "${j.answer.where}"). The first step happens at "${j.truth.firstPlace}": name it.`);
  if (j.answer.confusing) out.push(`The tester found this confusing: ${j.answer.confusing}`);
  return out;
}

export const MISSION_LOOK_MAX = 11;

export interface MissionLook {
  key: string;
  quest: string;
  title: string;
  giver: string;
  offer: string;
  lines: string[];
  paths: string[];
  tracker?: string;
}

export interface MissionTruth {
  step: string;
  target: string;
  place: string;
  district: string;
}

const lmOf = (spec: Spec, id: string): { name: string; district: string } | undefined => {
  for (const r of spec.regions) {
    const l = r.landmarks.find((x) => x.id === id);
    if (l) return { name: l.name, district: r.name };
  }
  return undefined;
};

export function missionTruth(spec: Spec, q: Quest): MissionTruth {
  const st = q.stages[0]!;
  const o = st.objective;
  const step = stepPhrase(spec, o);
  const spawnAt = (st.begin ?? []).find((a) => a.at && /^(spawn_|give_vehicle)/.test(a.do))?.at ?? "";
  const vehicle = (spec.vehicles ?? []).find((v) => v.id === o.ref)?.name;
  const npc = spec.npcs.find((n) => n.id === o.ref)?.name;
  const item = spec.items.find((i) => i.id === o.ref)?.name;
  const block = (spec.blocks ?? []).find((b) => b.id === o.ref)?.name;
  let target = "";
  let at = "";
  switch (o.type) {
    case "steal": target = vehicle ?? ""; at = spawnAt || o.to; break;
    case "chase": target = vehicle ?? spec.enemies.find((e) => e.id === o.ref)?.name ?? ""; at = spawnAt; break;
    case "escort": target = npc ?? ""; at = o.to; break;
    case "race": at = o.to || o.ref; break;
    case "drive": at = o.to; break;
    case "destroy": {
      const obj = spec.objects.find((x) => x.id === o.ref || x.id.startsWith(`${o.ref}_`));
      target = obj?.name || vehicle || "";
      at = obj?.at ?? "";
      break;
    }
    case "gather": case "craft": target = item ?? ""; break;
    case "build": target = block ?? ""; break;
    case "escape": break;
    case "job": { const j = (spec.jobs ?? []).find((x) => x.id === o.ref); target = j?.name ?? ""; at = j?.at ?? ""; break; }
    case "buy": { const p = (spec.properties ?? []).find((x) => x.id === o.ref); target = p?.name ?? ""; at = p?.at ?? ""; break; }
    case "tail": target = npc ?? ""; at = o.to; break;
    case "tame": {
      const c = (spec.creatures ?? []).find((x) => x.id === o.ref);
      const where = spec.regions.find((r) => r.id === c?.regions[0])?.name ?? "";
      return { step, target: c?.name ?? "", place: where, district: where };
    }
    case "discover": return { step, target: "", place: "", district: "" };
    default: {
      const t = targetOf(spec, o);
      return { step, target: t.name, place: t.place, district: "" };
    }
  }
  const lm = at ? lmOf(spec, at) : undefined;
  return { step, target, place: lm?.name ?? "", district: lm?.district ?? "" };
}

function holdsAfter(spec: Spec, conds: Spec["dialogues"][number]["starts"][number]["if"], done: Set<string>, flags: Set<string>): boolean {
  return conds.every((c) => {
    if (c.test === "quest") return c.op === "active" ? false : c.op === "inactive" || c.op === "not" ? !done.has(c.ref) : done.has(c.ref);
    if (c.test === "flag") return c.op === "not" ? !flags.has(c.ref) : flags.has(c.ref);
    return holdsAtStart(spec, [c]);
  });
}

export function missionLooks(spec: Spec, max = MISSION_LOOK_MAX): MissionLook[] {
  if (!spec.open) return [];
  const left = spec.quests.map((q, i) => ({ q, i })).filter((x) => x.q.mission && (x.q.mission.kind === "story" || x.q.mission.kind === "finale"));
  const done = new Set<string>();
  const flags = new Set<string>();
  const out: MissionLook[] = [];
  while (left.length && out.length < max) {
    const k = left.findIndex(({ q }) => q.mission!.requires.every((g) => g.kind !== "quest" || done.has(g.ref)));
    const { q, i } = left.splice(Math.max(0, k), 1)[0]!;
    const g = missionGiver(spec, q);
    let seen: { lines: string[]; paths: string[] } = { lines: [], paths: [] };
    const d = g ? spec.dialogues.find((x) => x.id === g.dialogue) : undefined;
    if (g && d) {
      const entry = d.starts.find((s) => holdsAfter(spec, s.if, done, flags)) ?? d.starts[d.starts.length - 1];
      seen = walkConversation(spec, g, entry?.node ?? d.nodes[0]?.id);
    }
    const place = q.mission!.at ? lmOf(spec, q.mission!.at)?.name ?? "" : "";
    out.push({ key: `M${out.length + 1}`, quest: q.id, title: q.title, giver: g?.name ?? place, offer: q.desc, lines: seen.lines, paths: [`quests[${i}].desc`, ...seen.paths], ...(writtenTextStyle(spec) ? { tracker: trackerLine("On screen once you accept", missionTruth(spec, q).step) } : {}) });
    done.add(q.id);
    for (const a of q.rewards) if (a.do === "set_flag" && a.ref) flags.add(a.ref);
  }
  return out;
}

export function renderMissionLooks(looks: MissionLook[]): string {
  return looks.map((l) => [
    `${l.key}. Map marker: "${l.giver ? `${l.giver}: ` : ""}${l.title}"`,
    `Offer card: "${l.title}". ${l.offer || "(no description)"}`,
    l.lines.length ? `What ${l.giver} says when you walk up:\n${l.lines.join("\n")}` : `${l.giver || "Nobody"} says nothing before the offer card.`,
    ...(l.tracker ? [l.tracker] : []),
  ].join("\n")).join("\n\n");
}

export const missionsSchema = () =>
  S.obj({
    missions: S.arr(S.obj({
      key: S.str("The mission's key as given (M1, M2...)."),
      firstStep: S.str("The first thing this mission asks you to do, using the names you were shown. \"unknown\" if its screens do not say."),
      where: S.str("Where you go to do it (the place's name). \"unknown\" if its screens do not say."),
      confusing: S.str("The most confusing thing about this mission's screens, or \"\"."),
    }), "One entry per mission, in the order given."),
  });
export type MissionsAnswer = Infer<ReturnType<typeof missionsSchema>>;

export const MISSIONS_SYSTEM = `You are a person playing an open-world video game for the first time. For each mission below you have seen only its map marker, its offer card and what the person offering it says. For each, answer from that mission's own screens alone what it asks you to do first and where. Do not guess, infer from genre conventions or invent names: if the screens do not tell you, answer "unknown". Use the exact names the screens use.`;

export interface MissionJudgement {
  key: string;
  quest: string;
  pass: boolean;
  step: boolean;
  place: boolean;
  answer: { firstStep: string; where: string; confusing: string };
  truth: MissionTruth;
}

export function judgeMissions(spec: Spec, looks: MissionLook[], answer: MissionsAnswer): MissionJudgement[] {
  const byKey = new Map((answer.missions ?? []).map((m) => [String(m.key ?? "").trim().toUpperCase(), m] as const));
  return looks.map((l) => {
    const q = spec.quests.find((x) => x.id === l.quest)!;
    const truth = missionTruth(spec, q);
    const m = byKey.get(l.key);
    const a = { firstStep: String(m?.firstStep ?? ""), where: String(m?.where ?? ""), confusing: String(m?.confusing ?? "") };
    const text = `${a.firstStep} ${a.where}`;
    const step = !unknown(a.firstStep) && (!truth.target || mentions(text, truth.target));
    const place = !truth.place || mentions(text, truth.place) || (!!truth.district && mentions(text, truth.district));
    return { key: l.key, quest: l.quest, pass: step && place, step, place, answer: a, truth };
  });
}

export function missionProblem(j: MissionJudgement, title: string): string {
  const parts: string[] = [];
  if (!j.step) parts.push(`could not tell what "${title}" asks first (they answered "${j.answer.firstStep}"); the first step is "${j.truth.step}"`);
  if (!j.place) parts.push(`could not tell where (they answered "${j.answer.where}"); it is at ${j.truth.place}${j.truth.district ? ` in ${j.truth.district}` : ""}`);
  const s = `A first-time tester ${parts.join(", and ")}. Say it plainly in the offer card and in what the giver says.`;
  return j.answer.confusing ? `${s} They found this confusing: ${j.answer.confusing}` : s;
}

export function withMissionCandidates<C extends { path: string; text: string; problems: string[] }>(spec: Spec, cands: C[], looks: MissionLook[], js: MissionJudgement[] | null): C[] {
  if (!js || writtenTextStyle(spec)) return cands;
  const out = new Map<string, C>(cands.map((c) => [c.path, { ...c, problems: [...c.problems] }]));
  for (const j of js) {
    if (j.pass) continue;
    const l = looks.find((x) => x.key === j.key);
    if (!l) continue;
    const problem = missionProblem(j, l.title);
    l.paths.forEach((path, k) => {
      if (looks.some((x) => x !== l && x.paths.includes(path))) return;
      const text = getText(spec, path);
      if (text === undefined) return;
      const c = out.get(path) ?? ({ path, text, problems: [] } as unknown as C);
      if (k === 0 && !c.problems.includes(problem)) c.problems.push(problem);
      out.set(path, c);
    });
  }
  return [...out.values()];
}

export function missionFallbackFixes(spec: Spec, js: MissionJudgement[] | null): Record<string, string> {
  const fixes: Record<string, string> = {};
  if (writtenTextStyle(spec)) return fixes;
  for (const j of js ?? []) {
    if (j.pass) continue;
    const qi = spec.quests.findIndex((q) => q.id === j.quest);
    const q = spec.quests[qi];
    if (!q || !j.truth.step) continue;
    const lead = j.truth.step.replace(/[.!?]+$/, "");
    if (q.desc.toLowerCase().startsWith(lead.toLowerCase())) continue;
    fixes[keyForPath(spec, `quests[${qi}].desc`)] = clip(`${lead}. ${q.desc}`, 200);
  }
  return fixes;
}

export const missionsFailed = (js: MissionJudgement[] | null): boolean => !!js?.some((j) => !j.pass);

export function missionNote(label: string, js: MissionJudgement[] | null): string {
  if (!js) return `mission comprehension ${label}: not run`;
  const bad = js.filter((j) => !j.pass);
  return `mission comprehension ${label}: ${js.length - bad.length}/${js.length} understood${bad.length ? ` (not: ${bad.map((j) => `${j.quest}${j.step ? "" : " step"}${j.place ? "" : " place"}`).join(", ")})` : ""}`;
}

export async function comprehendMissions(run: Run, spec: Spec): Promise<{ looks: MissionLook[]; judged: MissionJudgement[] } | null> {
  const looks = missionLooks(spec);
  if (!looks.length) return null;
  try {
    const answer = await timed(run, "comprehension_missions", () =>
      run.models.json<MissionsAnswer>({
        role: "small", label: "comprehension_missions", system: MISSIONS_SYSTEM, user: renderMissionLooks(looks),
        schema: missionsSchema().json, schemaName: "comprehension_missions", effort: "low", maxTokens: 3000, timeoutMs: run.deadline.callTimeout(25_000),
      }),
    );
    return { looks, judged: judgeMissions(spec, looks, answer) };
  } catch (err) {
    run.log(`[comprehension_missions] failed: ${String((err as Error).message).slice(0, 200)}`);
    return null;
  }
}
