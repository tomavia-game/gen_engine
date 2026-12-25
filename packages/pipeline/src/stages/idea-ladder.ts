import { applyShape, type GameSpec, type Issue, type PowerId, type Signature, type SubstanceId, type View } from "@gen/spec";
import { fittingUse, otherPowers, powerWords, type PowerPick } from "@gen/design";
import type { ReadyVocab } from "@gen/verify";
import { keepIdeaRefs } from "../compile/idea/refs";
import { late } from "../compile/idea/late";
import { judgeCase, readsVerdict } from "../compile/idea/endings";
import { oneFinale, routesOf } from "../compile/idea/finales";
import { plainQuest } from "../compile/idea/quest";
import { nameRegex, TEXT_KEYS } from "../protected";
import type { Fix } from "./fixes";

export type IdeaPart = "signature" | "shape" | "endings" | "scars";

const OF: readonly [IdeaPart, RegExp][] = [
  ["signature", /(^|\.)(signature|power|stuff)/],
  ["shape", /^(shape|heist|clock|case|hold)\b/],
  ["endings", /^endings?\b/],
  ["scars", /^(world\.scar_breaks|scar\.)/],
];

export const ideaPartOf = (i: Issue): IdeaPart | null => OF.find(([, re]) => re.test(i.code))?.[0] ?? null;

export function ideaOnly(issues: readonly Issue[]): IdeaPart[] {
  const parts = issues.map(ideaPartOf);
  return issues.length && parts.every(Boolean) ? [...new Set(parts as IdeaPart[])] : [];
}

const hasIdea = (s: GameSpec) => !!(s.signature || s.scars || s.endings || (s.shape && s.shape.kind !== "journey") || s.npcs.some((n) => n.memory));

export function keepIdea(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (!hasIdea(spec)) return { spec, changes: [] };
  const s = structuredClone(spec);
  const said = keepIdeaRefs(s);
  const shaped = applyShape(s);
  judgeCase(shaped, (m) => said.push(m));
  const changed = said.length > 0 || JSON.stringify(shaped) !== JSON.stringify(spec);
  return changed ? { spec: shaped, changes: said } : { spec, changes: [] };
}

function fix(name: string, change: (s: GameSpec) => string[]): Fix {
  return {
    name,
    apply(spec) {
      const s = structuredClone(spec);
      const changes = change(s);
      return changes.length ? { spec: s, changes } : { spec, changes: [] };
    },
  };
}

export const easePowerFix: Fix = fix("ease_power", (s) => {
  const p = s.signature;
  if (!p) return [];
  const out: string[] = [];
  if (p.limit !== "free" && (late.limitsFor?.(p.power, p.use) ?? ["free"]).includes("free")) (out.push(`limit ${p.limit} -> free`), (p.limit = "free"));
  if (p.price !== "none") (out.push(`price ${p.price} -> none`), (p.price = "none"));
  if (p.strength < 5) (out.push(`strength ${p.strength} -> 5`), (p.strength = 5));
  return out.length ? [`signature ${p.power}: ${out.join(", ")}`] : [];
});

export const plainPowerFix: Fix = fix("plain_power", (s) => {
  const p = s.signature;
  if (!p) return [];
  const out: string[] = [];
  if (p.twists.length) (out.push(`${p.twists.length} twists left out`), (p.twists = []));
  if (p.second) (out.push(`second power ${p.second.power} left out`), delete p.second);
  if (p.use !== "tap" && fittingUse(p.power, "tap", s.meta.view, p.substance) === "tap") (out.push(`use ${p.use} -> tap`), (p.use = "tap"));
  if (p.finale !== "mastery") (out.push(`finale ${p.finale} -> mastery`), (p.finale = "mastery"));
  return out.length ? [`signature ${p.power}: ${out.join(", ")}`] : [];
});

export function swapSignature(spec: GameSpec, pick: PowerPick): GameSpec {
  const s = structuredClone(spec);
  const was = s.signature!;
  const words = powerWords(pick.power, pick.substance);
  const use = fittingUse(pick.power, "tap", s.meta.view, pick.substance) ?? "tap";
  const limits = late.limitsFor?.(pick.power, use) ?? ["free" as const];
  const next: Signature = {
    name: words.name, rule: words.rule, lesson: words.lesson, power: pick.power as PowerId, ...(pick.substance ? { substance: pick.substance as SubstanceId } : {}),
    use, limit: limits.includes("free") ? "free" : limits[0]!, strength: 4, price: "none", twists: [], finale: "mastery",
  };
  const renamed = replaceName(s, was.name, words.name);
  renamed.signature = next;
  if (/\S/.test(renamed.brief.twist)) renamed.brief.twist = words.rule;
  return renamed;
}

function replaceName<T>(x: T, from: string, to: string, key = ""): T {
  if (!from.trim()) return x;
  if (typeof x === "string") return (TEXT_KEYS.has(key) ? x.replace(nameRegex(from), to) : x) as T;
  if (Array.isArray(x)) return x.map((y) => replaceName(y as unknown, from, to, key)) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, replaceName(v as unknown, from, to, k)])) as T;
  return x;
}

export function swapFix(ready: () => ReadyVocab, view: View, tried: Set<string>): Fix {
  return {
    name: "swap_power",
    apply(spec) {
      const p = spec.signature;
      if (!p) return { spec, changes: [] };
      tried.add(`${p.power}:${p.substance ?? ""}`);
      const pick = otherPowers(p, ready(), view).find((x) => !tried.has(`${x.power}:${x.substance ?? ""}`));
      if (!pick) return { spec, changes: [] };
      return { spec: swapSignature(spec, pick), changes: [`signature ${p.power}${p.substance ? ` ${p.substance}` : ""} -> ${pick.power}${pick.substance ? ` ${pick.substance}` : ""}`] };
    },
  };
}

export const journeyFix: Fix = fix("journey", (s) => {
  const was = s.shape;
  if (!was || was.kind === "journey") return [];
  const kind = was.kind;
  s.shape = { kind: "journey" };
  plainQuest(s, was);
  return [`shape ${kind} -> journey`, ...keepIdeaRefs(s)];
});

export const oneFinaleFix: Fix = fix("one_finale", (s) => {
  const said = oneFinale(s);
  return said ? [said, ...keepIdeaRefs(s)] : [];
});

export const oneEndingFix: Fix = fix("one_ending", (s) => {
  const n = s.endings?.length ?? 0;
  if (n < 2) return [];
  if (s.shape?.kind === "case") {
    const kept = s.endings!.filter((e, i) => i === n - 1 || readsVerdict(e)).slice(-2);
    if (kept.length === n) return [];
    s.endings = kept;
    return [`${n} endings -> ${kept.length}`];
  }
  const plain = s.endings![n - 1]!;
  delete s.endings;
  if (plain.text) s.win.text = plain.text;
  return [`${n} endings -> one`];
});

export const dropScarsFix = (broken: readonly string[]): Fix => fix("drop_scar", (s) => {
  const gone = (s.scars ?? []).filter((x) => !broken.length || broken.includes(x.region));
  if (!gone.length) return [];
  s.scars = s.scars!.filter((x) => !gone.includes(x));
  return [`lasting change ${gone.map((x) => x.id).join(", ")} left out: the place could not be finished after it`, ...keepIdeaRefs(s)];
});

const brokenPlaces = (spec: GameSpec, issues: readonly Issue[]) => issues.filter((i) => i.code === "world.scar_breaks").flatMap((i) => spec.regions[Number(/^regions\[(\d+)\]/.exec(i.path)?.[1])]?.id ?? []);

export const plainGameFix: Fix = fix("no_power", (s) => {
  const p = s.signature;
  if (!p) return [];
  delete s.signature;
  return [`signature ${p.power} left out`, ...keepIdeaRefs(s)];
});

export interface IdeaStep {
  fix: Fix;
  seeds: number;
  note: string;
}

export function ideaSteps(spec: GameSpec, ready: () => ReadyVocab, issues: readonly Issue[] = []): Record<IdeaPart | "last", IdeaStep[]> {
  if (!hasIdea(spec) || spec.open) return { signature: [], shape: [], endings: [], scars: [], last: [] };
  const tried = new Set<string>();
  const swap = () => ({ fix: swapFix(ready, spec.meta.view, tried), seeds: 2, note: "Trying another power" });
  return {
    signature: spec.signature ? [{ fix: easePowerFix, seeds: 1, note: "Making the power easier to use" }, { fix: plainPowerFix, seeds: 1, note: "Keeping the power simple" }, swap(), swap()] : [],
    shape: [{ fix: journeyFix, seeds: 2, note: "Telling it as one journey" }],
    endings: [...(routesOf(spec).length ? [{ fix: oneFinaleFix, seeds: 1, note: "Keeping one last task" }] : []), { fix: oneEndingFix, seeds: 1, note: "Keeping one ending" }],
    scars: spec.scars?.length ? [{ fix: dropScarsFix(brokenPlaces(spec, issues)), seeds: 1, note: "Leaving out a change to a place" }] : [],
    last: spec.signature ? [{ fix: plainGameFix, seeds: 2, note: "Leaving the power out" }] : [],
  };
}

export function orderIdeaSteps<T extends IdeaStep>(around: T[], idea: Record<IdeaPart | "last", IdeaStep[]>, issues: readonly Issue[]): (T | IdeaStep)[] {
  const all = [...idea.scars, ...idea.signature, ...idea.shape, ...idea.endings];
  if (!all.length) return around;
  const scarred = issues.some((i) => ideaPartOf(i) === "scars") ? idea.scars : [];
  const first = [...new Set([...scarred, ...ideaOnly(issues).flatMap((p) => idea[p])])];
  if (first.length) return [...first, ...around.filter((s) => !isSpine(s)), ...all.filter((s) => !first.includes(s)), ...idea.last, ...around.filter(isSpine)];
  return [...around.filter((s) => !isSpine(s)), ...all, ...idea.last, ...around.filter(isSpine)];
}

const isSpine = (s: IdeaStep) => s.fix.name === "spine" || s.fix.name === "single";

const quoted = (s: Signature) => `"${s.name}"`;

export function ideaLines(authored: GameSpec, spec: GameSpec): string[] {
  const out: string[] = [];
  const a = authored.signature, b = spec.signature;
  if (a && !b) out.push(`The game was planned around a power, ${quoted(a)}. The test player could not finish it with that or with another one, so this game has no special power.`);
  else if (a && b && (a.power !== b.power || a.substance !== b.substance)) out.push(`The test player could not finish the game with ${quoted(a)}, so the power is now ${quoted(b)}: ${b.rule}`);
  else if (a && b) {
    const eased = [a.limit !== b.limit ? "it no longer runs out" : "", a.price !== b.price ? "it costs nothing to use" : "", a.second && !b.second ? "no second power joins it" : "", a.twists.length > b.twists.length ? "it works the same everywhere" : ""].filter(Boolean);
    if (eased.length) out.push(`${quoted(a)} is simpler than first planned: ${eased.join(", ")}.`);
  }
  const was = authored.shape?.kind ?? "journey", is = spec.shape?.kind ?? "journey";
  if (was !== is) out.push(`The game was planned as ${SHAPE_NOUN[was] ?? was}. The test player could not finish it that way, so it is now a journey from place to place.`);
  const lost = (authored.scars ?? []).filter((x) => !spec.scars?.some((y) => y.id === x.id) && spec.regions.some((r) => r.id === x.region));
  if (lost.length) out.push(`${[...new Set(lost.map((x) => `"${spec.regions.find((r) => r.id === x.region)!.name}"`))].join(" and ")} no longer changes for good: the test player could not finish the game after it.`);
  const had = authored.endings?.length ?? 0, has = spec.endings?.length ?? 0;
  if (had > 1 && has < had) out.push(has > 1 ? `${had - has === 1 ? "One ending was" : `${had - has} endings were`} left out because nothing in the game decides ${had - has === 1 ? "it" : "them"} any more.` : `The game has one ending. The ${had} that were planned could not all be reached.`);
  if (routesOf(authored).length && !routesOf(spec).length) out.push("The last task is the same however the game was played. The ones that were planned could not all be reached.");
  return out;
}

const SHAPE_NOUN: Record<string, string> = { heist: "a heist", clock: "a race against the clock", case: "a case to solve", hold: "a place to defend" };
