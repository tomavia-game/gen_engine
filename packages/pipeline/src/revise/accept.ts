import { bossInSentence, placeInSentence, plural, type GameSpec, type Issue, type RevisionArea, type VerifyReport } from "@gen/spec";
import { evaluateChecklist } from "@gen/verify";
import { blocking, classify, regionOf, verdict } from "../stages/fixes";
import { engineFault } from "../stages/engine-fault";
import { openVerdict } from "../stages/open-ladder";
import type { RepairResult } from "../stages/repair";

export interface AcceptInput {
  before: GameSpec;
  written: GameSpec;
  after: GameSpec;
  report: VerifyReport;
  ladder: RepairResult["ladder"];
  areas: RevisionArea[];
}

export type Acceptance = { ok: true } | { ok: false; reason: string; suggestions: string[] };

const UNCHANGED = "Your game is unchanged.";
const LAST_RESORT = new Set(["spine", "single", "sure", "home"]);

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const some = (xs: string[]) => (xs.length <= 3 ? list(xs) : `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more`);

interface Loss {
  what: string;
  area: RevisionArea;
  kind: "place" | "quest" | "boss" | "goal";
}

function losses(before: GameSpec, written: GameSpec, after: GameSpec, areas: RevisionArea[]): Loss[] {
  const out: Loss[] = [];
  const onPurpose = (inWritten: boolean, area: RevisionArea) => !inWritten && areas.includes(area);
  for (const r of before.regions) {
    if (after.regions.some((x) => x.id === r.id)) continue;
    if (onPurpose(written.regions.some((x) => x.id === r.id), "places")) continue;
    out.push({ what: placeInSentence(r.name), area: "places", kind: "place" });
  }
  const word = before.open ? "mission" : "quest";
  for (const q of before.quests) {
    const required = q.main || q.mission?.kind === "story" || q.mission?.kind === "finale";
    if (!required || after.quests.some((x) => x.id === q.id)) continue;
    if (onPurpose(written.quests.some((x) => x.id === q.id), "missions")) continue;
    out.push({ what: `the ${word} "${q.title}"`, area: "missions", kind: "quest" });
  }
  for (const b of before.bosses) {
    if (after.bosses.some((x) => x.id === b.id)) continue;
    if (onPurpose(written.bosses.some((x) => x.id === b.id), "enemies")) continue;
    out.push({ what: bossInSentence(b.name), area: "enemies", kind: "boss" });
  }
  const w = before.win;
  if (w.ref && (w.kind === "boss" || w.kind === "quest")) {
    const has = (s: GameSpec) => (w.kind === "boss" ? s.bosses.some((b) => b.id === w.ref) : s.quests.some((q) => q.id === w.ref));
    const area: RevisionArea = w.kind === "boss" ? "enemies" : "missions";
    if (!has(after) && !onPurpose(has(written), area) && !out.some((l) => l.kind === (w.kind === "boss" ? "boss" : "quest"))) {
      out.push({ what: "the way to win the game", area, kind: "goal" });
    }
  }
  return out;
}

function broken(before: GameSpec, written: GameSpec, after: GameSpec): string[] {
  const key = (c: GameSpec["brief"]["checklist"][number]) => `${c.check}|${c.ref}|${c.n}`;
  const passes = (s: GameSpec) => {
    const byId = new Map(s.brief.checklist.map((c) => [c.id, c]));
    const m = new Map<string, boolean>();
    for (const r of evaluateChecklist(s)) {
      const c = byId.get(r.id);
      if (c && c.check !== "manual") m.set(key(c), r.pass);
    }
    return m;
  };
  const was = passes(before);
  const wrote = passes(written);
  const now = passes(after);
  const out: string[] = [];
  for (const c of before.brief.checklist) {
    const k = key(c);
    if (!was.get(k) || now.get(k) !== false || wrote.get(k) === false) continue;
    out.push(c.text.replace(/[.!]+$/, ""));
  }
  return out;
}

function why(after: GameSpec, report: VerifyReport): { text: string; hint?: string } {
  if (engineFault(report)) return { text: "our own test player stopped working, which is a fault of ours", hint: "Try the same request again later." };
  if (after.open) {
    const ov = openVerdict(after, report);
    const q = after.quests.find((x) => x.id === ov.unproven[0]);
    if (q) return { text: `the mission "${q.title}" could not be finished`, hint: `Ask for a smaller change to the mission "${q.title}".` };
  }
  const issues = blocking(report);
  const first = (pred: (i: Issue) => boolean) => issues.find(pred);
  const boss = first((i) => classify(i) === "boss");
  if (boss) {
    const m = /bosses\[(\d+)\]/.exec(boss.path);
    const b = (m ? after.bosses[Number(m[1])] : undefined) ?? after.bosses.find((x) => boss.message.includes(x.id) || boss.message.includes(x.name));
    const fight = report.playtests.flatMap((p) => Object.entries(p.bossFights)).find(([, f]) => !f.won)?.[0];
    const named = b ?? after.bosses.find((x) => x.id === fight);
    if (named) return { text: `it could not beat ${bossInSentence(named.name)}`, hint: `Ask to make ${bossInSentence(named.name)} easier.` };
    return { text: "it could not win a fight", hint: "Ask for easier fights." };
  }
  const nav = first((i) => classify(i) === "nav");
  if (nav) {
    const r = regionOf(after, nav) ?? report.playtests.find((p) => p.stuck)?.stuck?.area;
    const region = after.regions.find((x) => x.id === r);
    if (region) return { text: `the way to ${placeInSentence(region.name)} was blocked`, hint: `Ask for a smaller change to ${placeInSentence(region.name)}.` };
    return { text: "the way through the game was blocked", hint: "Ask for a smaller change to one place." };
  }
  const count = first((i) => classify(i) === "count");
  if (count) {
    const item = after.items.find((x) => count.message.includes(x.id) || count.message.includes(x.name));
    if (item) return { text: `it asks for more ${plural(item.name)} than the game holds`, hint: "Ask for fewer things to collect." };
    return { text: "a step of a quest could not be finished", hint: "Ask for a smaller change to one quest." };
  }
  const stuck = report.playtests.find((p) => p.outcome !== "won");
  if (stuck?.outcome === "lost") return { text: "it kept losing", hint: "Ask for an easier game." };
  if (stuck?.stuck) {
    const region = after.regions.find((x) => x.id === stuck.stuck!.area);
    if (region) return { text: `it got stuck in ${placeInSentence(region.name)}`, hint: `Ask for a smaller change to ${placeInSentence(region.name)}.` };
  }
  if (issues.length) return { text: "the new version broke a rule that keeps games playable" };
  return { text: "it could not reach the end" };
}

const regret = (s: string) => `The new version could not be finished by our playtest: ${s}. ${UNCHANGED}`;

function refuse(reason: string, areas: RevisionArea[], ...tips: (string | undefined)[]): Acceptance {
  const suggestions = [...new Set([...tips.filter((t): t is string => !!t), ...(areas.length > 1 ? ["Ask for one change at a time."] : []), "Ask for a smaller change."])].slice(0, 3);
  return { ok: false, reason, suggestions };
}

export function acceptRevision(input: AcceptInput): Acceptance {
  const { before, written, after, report, ladder, areas } = input;

  if (ladder.path === "unplayed" || ladder.path === "failed" || !report.playtests.length) {
    return refuse(`We could not play the new version through, so we could not prove it works. ${UNCHANGED}`, areas, "Try the same request again.");
  }
  const pass = after.open ? openVerdict(after, report).pass : verdict(report).pass && report.playtests.some((p) => p.outcome === "won");
  if (!report.ok || !pass) {
    const w = why(after, report);
    return refuse(regret(w.text), areas, w.hint);
  }

  if (ladder.path === "last_resort" || ladder.steps.some((s) => LAST_RESORT.has(s))) {
    return refuse(`To make the new version playable we would have had to cut most of the game. ${UNCHANGED}`, areas, areas.length > 1 ? undefined : "Ask for a smaller version of the same change.");
  }

  const lost = losses(before, written, after, areas);
  if (lost.length) {
    const tips = [
      lost.some((l) => l.kind === "boss") ? "Ask to change the boss without removing its room." : undefined,
      lost.some((l) => l.kind === "place") ? "Ask to change a place rather than remove it." : undefined,
      lost.some((l) => l.kind === "quest" || l.kind === "goal") ? `Ask to change a ${before.open ? "mission" : "quest"}'s steps rather than remove it.` : undefined,
    ];
    return refuse(`The new version would have lost ${some(lost.map((l) => l.what))}, which you did not ask to remove. ${UNCHANGED}`, areas, ...tips);
  }

  const gone = broken(before, written, after);
  if (gone.length) return refuse(`The new version would have lost something your game promised: ${some(gone)}. ${UNCHANGED}`, areas);

  return { ok: true };
}
