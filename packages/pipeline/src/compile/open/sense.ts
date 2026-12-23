import type { GameSpec, Quest, QuestStage, Rule } from "@gen/spec";
import { clip } from "../../util/text";
import { dropStage, stagesSplit } from "./stagedrop";

type Fix = (m: string) => void;
type Objects = GameSpec["objects"];

const MAX_STAGES = 8;

function siblingLine(text: string, name: string): string {
  const verb = /^([A-Z][a-z]+)\s/.exec(text)?.[1] ?? "Use";
  const where = /\s((?:at|in|on|inside)\s(?:the\s)?[A-Z].*)$/.exec(text)?.[1] ?? "";
  const thing = /^the\s/i.test(name) ? name.replace(/^The\s/, "the ") : `the ${name}`;
  return clip(`${verb} ${thing}${where ? ` ${where}` : ""}`, 80);
}

export function splitSiblingActivates(quests: Quest[], objects: Objects, fix: Fix, rules?: Rule[]): void {
  const siblings = (ref: string): Objects => {
    const one = objects.find((x) => x.id === ref);
    const m = /^(.+)_[a-z0-9]$/.exec(ref);
    if (!one || !m) return [];
    const kin = objects.filter((x) => x.id.startsWith(`${m[1]}_`) && /^[a-z0-9]$/.test(x.id.slice(m[1]!.length + 1)) && x.type === one.type && x.region === one.region);
    return kin.length > 1 ? [...kin].sort((a, b) => (a.id < b.id ? -1 : 1)) : [];
  };
  for (const q of quests) {
    if (!q.mission) continue;
    for (let si = 0; si < q.stages.length; si++) {
      const st = q.stages[si]!;
      const o = st.objective;
      if (o.type !== "activate" || o.n <= 1) continue;
      const kin = siblings(o.ref);
      if (!kin.length) continue;
      const at = kin.findIndex((x) => x.id === o.ref);
      const order = [...kin.slice(at), ...kin.slice(0, at)];
      const room = MAX_STAGES - (q.stages.length - 1);
      const take = order.slice(0, Math.max(1, Math.min(o.n, room)));
      const parts: QuestStage[] = take.map((x, k) => {
        const part: QuestStage = { text: siblingLine(st.text, x.name), objective: { ...o, ref: x.id, n: 1 }, then: k === take.length - 1 ? st.then : [] };
        if (k === 0 && st.begin) part.begin = st.begin;
        if (k === 0 && st.timer !== undefined) part.timer = st.timer;
        if (k === 0 && st.fail) part.fail = st.fail;
        return part;
      });
      q.stages.splice(si, 1, ...parts);
      for (const m of stagesSplit(rules, q.id, si, parts.length)) fix(m);
      si += parts.length - 1;
      fix(`mission ${q.id} stage ${si - parts.length + 2}: used ${o.ref} ${o.n} times while its siblings stand beside it; now one stage for each of ${take.map((x) => x.id).join(", ")}`);
    }
  }
}

export function dropRouteToGiver(quests: Quest[], s: Pick<GameSpec, "npcs" | "regions"> & { rules?: Rule[] }, fix: Fix): void {
  const regionOf = (lm: string) => s.regions.find((r) => r.landmarks.some((l) => l.id === lm))?.id ?? "";
  for (const q of quests) {
    const m = q.mission;
    const st = q.stages[0];
    if (!m || !st || q.stages.length < 2) continue;
    const o = st.objective;
    const giver = s.npcs.find((n) => n.id === m.giver);
    const here = giver ? giver.at : m.at;
    const district = giver ? giver.region : regionOf(m.at) || (s.regions.some((r) => r.id === m.at) ? m.at : "");
    const dest = o.type === "drive" ? o.to : o.type === "reach" ? o.ref : "";
    if (!dest) continue;
    const there = (!!here && dest === here) || (o.type === "reach" && !!district && dest === district && s.regions.some((r) => r.id === dest));
    if (!there) continue;
    dropStage(q, 0, { rules: s.rules, fix });
    fix(`mission ${q.id}: its first stage went to ${dest}, where the mission is offered; dropped`);
  }
}

const USED_UP = new Set(["consumable", "heal", "food", "seed", "ammo", "block", "material", "currency"]);

function keptForever(spec: GameSpec, item: string): boolean {
  const it = spec.items.find((x) => x.id === item);
  if (!it || USED_UP.has(it.kind)) return false;
  if (spec.quests.some((q) => q.stages.some((st) => st.objective.type === "deliver" && st.objective.ref === item))) return false;
  if ((spec.recipes ?? []).some((r) => r.inputs.some((x) => x.item === item))) return false;
  if ((spec.creatures ?? []).some((c) => c.food === item)) return false;
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((x) => x.gate)];
  return !gates.some((g) => g && (g.kind === "key" || g.kind === "items") && g.ref === item);
}

export function settleHeldCollects(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const cur = spec.progression.currency;
  const start = new Map<string, number>();
  for (const x of spec.player.items) start.set(x.item, (start.get(x.item) ?? 0) + x.n);
  for (const q of spec.quests) {
    if (!q.mission) continue;
    for (let si = 0; si < q.stages.length; si++) {
      const o = q.stages[si]!.objective;
      if (o.type !== "collect" || !o.ref) continue;
      const money = !!cur && o.ref === cur && (start.get(o.ref) ?? 0) >= Math.max(1, o.n);
      const held = !money && o.ref !== cur && (start.get(o.ref) ?? 0) >= Math.max(1, o.n) && keptForever(spec, o.ref);
      if (!money && !held) continue;
      const why = money ? `the player starts with ${start.get(o.ref)} ${o.ref}, the game's currency` : `the player starts with ${start.get(o.ref)} ${o.ref} and never loses them`;
      if (q.stages.length > 1) {
        dropStage(q, si, { rules: spec.rules, fix, keepBegin: (a) => !((a.do === "spawn_item" || a.do === "give_item") && a.ref === o.ref) });
        si--;
        fix(`mission ${q.id} stage ${si + 2}: collect ${o.n} ${o.ref} was met before it began (${why}); dropped`);
      } else if (q.mission.giver) {
        const st = q.stages[0]!;
        st.objective = { type: "talk", ref: q.mission.giver, to: "", n: 1 };
        st.begin = (st.begin ?? []).filter((a) => !((a.do === "spawn_item" || a.do === "give_item") && a.ref === o.ref));
        if (!st.begin.length) delete st.begin;
        const name = spec.npcs.find((n) => n.id === q.mission!.giver)?.name ?? q.mission.giver;
        st.text = clip(`Talk to ${name}`, 80);
        fix(`mission ${q.id}: its only stage, collect ${o.n} ${o.ref}, was met before it began (${why}); it is a talk with ${q.mission.giver}`);
      }
    }
    const given = new Set(q.stages.flatMap((st) => st.then).filter((a) => a.do === "give_item").map((a) => a.ref));
    const n = q.rewards.length;
    q.rewards = q.rewards.filter((a) => a.do !== "give_item" || !given.has(a.ref));
    if (q.rewards.length < n) fix(`mission ${q.id}: a reward its own stage already gave was dropped`);
  }
}
