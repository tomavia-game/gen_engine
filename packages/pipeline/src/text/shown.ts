import { splitSentences, wholeSentences, type GameSpec, type Quest } from "@gen/spec";
import { forEachActionList, namesPhrase, sameSentence } from "@gen/verify";
import { alarms, lawName } from "./cards";
import { shapeLine, stepPhrase, stepText } from "./templates";

type Spec = GameSpec;
type Stage = Quest["stages"][number];

function winRewards(spec: Spec): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [];
  forEachActionList(spec, (list, path) => list.forEach((a, i) => { if (a.do === "win" && a.text.trim()) out.push({ path: `${path}[${i}].text`, text: a.text }); }));
  return out;
}

const endsByReward = (spec: Spec): boolean => spec.win.kind === "quest" && !!spec.quests.find((q) => q.id === spec.win.ref)?.rewards.some((a) => a.do === "win" && a.text.trim());

export function neverShown(spec: Spec): Set<string> {
  if (!wholeSentences(spec.meta.text)) return new Set();
  if (spec.open?.story?.endings.length) return new Set(["win.text", ...winRewards(spec).map((w) => w.path)]);
  return new Set(endsByReward(spec) ? ["win.text"] : []);
}

export function sayWhatIsShown(spec: Spec): void {
  const hidden = neverShown(spec);
  if (!hidden.size) return;
  const endings = spec.open?.story?.endings ?? [];
  const shown = (endings.find((e) => !e.if.length) ?? endings.at(-1))?.text ?? winRewards(spec)[0]?.text ?? "";
  if (!shown.trim()) return;
  spec.win.text = shown;
  forEachActionList(spec, (list, path) => list.forEach((a, i) => { if (hidden.has(`${path}[${i}].text`)) a.text = shown; }));
}

const REACHES = /^(?:reach|go|get to|enter|return|ride|drive|walk|head|climb|cross|come|sail|follow the)\b/i;
const last = (name: string) => name.split(" ").pop()!;

const STANDS_STILL: ReadonlySet<string> = new Set(["talk", "deliver", "reach", "clear", "activate", "defend"]);

function strays(spec: Spec, q: Quest, s: Stage, own: string): boolean {
  if (s.objective.type === "reach" && !REACHES.test(s.text)) return true;
  const marks = spec.regions.flatMap((r) => [{ id: r.id, name: r.name }, ...r.landmarks]);
  const groups = (spec.factions ?? []).flatMap((f) => [f.name, last(f.name), f.name.split(" ").slice(0, -1).join(" ")]).filter((n) => n.length > 4);
  const people = [...spec.npcs, ...spec.bosses].map((n) => n.name);
  const theirs = STANDS_STILL.has(s.objective.type) ? [] : q.stages.flatMap((x) => [x.objective.ref, x.objective.to, ...(x.begin ?? []).map((a) => a.at)]);
  const target = [s.objective.ref, s.objective.to].filter(Boolean);
  const homes = [
    ...spec.npcs.filter((n) => target.includes(n.id)).map((n) => n.region),
    ...spec.regions.filter((r) => r.landmarks.some((l) => target.includes(l.id)) || r.beats.some((b) => target.includes(b.ref))).map((r) => r.id),
  ];
  const near = marks.filter((m) => [s.objective.to, ...homes, ...theirs].includes(m.id)).map((m) => m.name);
  const about = [own, stepPhrase(spec, s.objective), ...near, s.objective.type === "escape" ? lawName(spec) : ""].join(" ").toLowerCase();
  const known = (n: string) => about.includes(n.toLowerCase().replace(/^the /, ""));
  if ([...marks.map((m) => m.name), ...people].some((n) => namesPhrase(s.text, n) && !known(n))) return true;
  return ["escape", "discover", "tail", "chase"].includes(s.objective.type) && groups.some((n) => namesPhrase(s.text, n) && !known(n));
}

export function trackerWords(spec: Spec, q: Quest, s: Stage): string {
  if (shapeLine(spec, s.objective)) return "";
  const own = stepText(spec, s.objective);
  const same = own.toLowerCase() === s.text.trim().toLowerCase();
  if (same || !own || !strays(spec, q, s, own)) return "";
  if (s.objective.type === "steal" && alarms(spec, { ...q, desc: s.text }) !== alarms(spec, { ...q, desc: own })) return "";
  return own;
}

export const saidOnCard = (spec: Spec): string[] => splitSentences(spec.meta.synopsis).filter((s) => sameSentence(s, spec.meta.tagline));

export function oneTelling(spec: Spec): string {
  const twice = saidOnCard(spec);
  const rest = splitSentences(spec.meta.synopsis).filter((s) => !twice.includes(s));
  return twice.length && rest.length ? rest.join(" ") : "";
}

const TAUGHT_BY_ENGINE: ReadonlySet<string> = new Set(["vehicle_entered", "property_bought"]);
const HINT_WORDS: Record<string, string> = {
  interact: "Talk to people, read signs and open chests.",
  puzzle: "Use the switch or push the block onto the plate to open the way.",
};

export function engineHints(spec: Spec): void {
  for (const h of spec.text.hints) if (HINT_WORDS[h.about]) h.text = HINT_WORDS[h.about]!;
  const pushes = spec.meta.view === "top" && spec.regions.some((r) => r.beats.some((b) => b.beat === "puzzle"));
  if (pushes && !spec.text.hints.some((h) => h.about === "puzzle")) spec.text.hints.push({ about: "puzzle", text: HINT_WORDS.puzzle! });
  for (const r of spec.rules) {
    if (r.on === "wanted_changed") for (const a of r.do) if (a.do === "hint" && a.text.trim()) a.text = "Get out of sight and leave the search circle.";
    if (TAUGHT_BY_ENGINE.has(r.on)) for (const a of r.do) if (a.do === "hint") a.text = "";
  }
}
