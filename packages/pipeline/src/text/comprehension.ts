/**
 * The comprehension check: can a new player tell what the game wants?
 *
 * A small model sees only what a player sees in the first two minutes (title,
 * tagline, goal, intro lines, the first conversation, the first quest's title
 * and stage lines) and answers three questions: what is the goal, what do you
 * do first, and where. Code then compares the answers with the truth taken
 * from the spec: the names of what the win condition needs, and the first
 * step's target and place. One short call.
 */
import type { GameSpec } from "@gen/spec";
import { mentions, targetOf, winNames } from "@gen/verify";
import { S, type Infer } from "../schema/builder";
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
  /** Open worlds: the first mission's map marker and the guide line; the quest log is empty until it is accepted. */
  marker?: string;
}

export interface Truth {
  /** Any one of these names in the goal answer counts. */
  goalNames: string[];
  firstStep: string;
  firstTarget: string;
  /** Where the first target is; "" when the target is a place. */
  firstPlace: string;
  /** The region the player starts in (counts as a place when the target is there). */
  startRegion: string;
}

/** The quest the player is following at the start. */
function firstQuest(spec: Spec) {
  // Open worlds: the first mission offered on the map.
  if (spec.open) return firstMission(spec) ?? spec.quests[0];
  return spec.quests.find((q) => q.main && q.auto) ?? spec.quests.find((q) => q.auto) ?? spec.quests.find((q) => q.main) ?? spec.quests[0];
}

/** Who gives a quest that does not start by itself. */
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

/** Conditions as they stand when play begins: auto quests active, nothing done, no flags, nothing held. */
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

/** The first conversation a new player has: with the first step's person, else the first person in the start region. */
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
  const lines: string[] = [];
  let id = entry?.node ?? d.nodes[0]?.id;
  for (let k = 0; k < 7 && id && id !== "end"; k++) {
    const n = d.nodes.find((x) => x.id === id);
    if (!n) break;
    const who = n.who === "player" ? "You" : n.who === "narrator" ? "Narrator" : spec.npcs.find((x) => x.id === n.who)?.name ?? npc.name;
    lines.push(`${who}: ${n.text}`);
    if (n.choices.length) {
      lines.push(`(Your choices: ${n.choices.map((c) => `"${c.text}"`).join(" / ")})`);
      id = n.choices[0]!.next;
    } else id = n.next;
  }
  return { who: npc.name, lines };
}

export function firstLook(spec: Spec): FirstLook {
  const q = firstQuest(spec);
  if (spec.open && q?.mission) {
    // An open world starts with a marker on the map and the engine's guide line, not an active quest.
    const t = truthOf(spec);
    const g = missionGiver(spec, q);
    return {
      title: spec.meta.title, tagline: spec.meta.tagline, goal: spec.text.goal, intro: spec.text.intro,
      conversation: firstConversation(spec), quest: null,
      marker: `Map: a mission marker for "${q.title}"${g ? ` at ${g.name}` : ""}. Guide line: "${t.firstStep}".`,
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

/** Compare a tester's answers with the spec's truth. */
export function judge(answer: ComprehensionAnswer, truth: Truth): Judgement {
  const a = { goal: String(answer.goal ?? ""), firstStep: String(answer.firstStep ?? ""), where: String(answer.where ?? ""), confusing: String(answer.confusing ?? "") };
  const goal = !unknown(a.goal) && (truth.goalNames.length ? truth.goalNames.some((n) => mentions(a.goal, n)) : true);
  const stepText = `${a.firstStep} ${a.where}`;
  const step = !unknown(a.firstStep) && (!truth.firstTarget || mentions(stepText, truth.firstTarget));
  const place = !truth.firstPlace || mentions(stepText, truth.firstPlace) || (!!truth.startRegion && truth.firstPlace === truth.startRegion && /\b(here|start|home)\b/i.test(stepText));
  return { pass: goal && step && place, goal, step, place, answer: a, truth };
}

/** Issue lines for a repair prompt, saying what the tester got wrong and what is true. */
export function comprehensionProblems(j: Judgement): string[] {
  const out: string[] = [];
  if (!j.goal) out.push(`A first-time tester could not tell the goal (they answered "${j.answer.goal}"). Winning requires ${j.truth.goalNames.map((n) => `"${n}"`).join(" or ") || "finishing the main quest"}: the goal and the first intro line must say so plainly.`);
  if (!j.step) out.push(`The tester could not tell what to do first (they answered "${j.answer.firstStep}"). The first step is "${j.truth.firstStep}": say it in the intro and in the first conversation.`);
  if (!j.place) out.push(`The tester could not tell where to go first (they answered "${j.answer.where}"). The first step happens at "${j.truth.firstPlace}": name it.`);
  if (j.answer.confusing) out.push(`The tester found this confusing: ${j.answer.confusing}`);
  return out;
}
