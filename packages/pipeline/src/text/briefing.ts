import { wholeSentences, type GameSpec } from "@gen/spec";
import { isFoe, winNames } from "@gen/verify";
import { truthOf } from "./comprehension";
import { LONG_FORM, directionLine, foeLine, goalTemplate, itemEffect, stepPhrase } from "./templates";
import { missionGiver } from "./open";

type Spec = GameSpec;

function needsGiver(spec: Spec, q: Spec["quests"][number]): boolean {
  if (q.auto || q.mission) return false;
  if (spec.quests.some((x) => x.next === q.id)) return false;
  const acts = [...spec.rules.flatMap((r) => r.do), ...spec.quests.flatMap((x) => [...x.rewards, ...x.stages.flatMap((s) => s.then)])];
  return !acts.some((a) => a.do === "start_quest" && a.ref === q.id);
}

interface Phrases {
  offers(title: string, step: string): string;
  met(quest: string, stage: string, step: string): string;
  starts(quest: string, step: string): string;
  sells(goods: string): string;
  foe(line: string): string;
  idle(line: string): string;
  ahead(enemy: string, kind: string, place: string): string;
  end: string;
}

const SPELL_IT_OUT: Phrases = {
  offers: (title, step) => `offers the mission "${title}" (accepted at their map marker): say its first step "${step}" and what the player gets`,
  met: (quest, stage, step) => `when quest ${quest} reaches "${stage}", say the next step: "${step}"`,
  starts: (quest, step) => `starts quest ${quest} (start_quest ${quest}) and says its first step: "${step}"`,
  sells: (goods) => `sells ${goods}: name them and say what each does`,
  foe: (line) => `is against the player: threaten or taunt in the first person, never give directions, e.g. "${line}"`,
  idle: (line) => `says what they saw or know about the story in their own voice, or gives one useful fact: "${line}"`,
  ahead: (enemy, kind, place) => `, or warn about ${enemy} (${kind}) in ${place} and how to beat it`,
  end: ". On a repeat visit, restate the current step.",
};

const SCREEN_HAS_IT: Phrases = {
  offers: (title, step) => `offers the mission "${title}" (accepted at their map marker); the screen shows its first step, "${step}"`,
  met: (quest, stage, step) => `is met when quest ${quest} reaches "${stage}"; the screen then shows the next step, "${step}"`,
  starts: (quest, step) => `starts quest ${quest} (start_quest ${quest}); the screen then shows its first step, "${step}"`,
  sells: (goods) => `sells ${goods}; the shop screen lists it all`,
  foe: () => "is against the player and never gives directions; says in the first person what they have against them",
  idle: (line) => `has no job for the player; knows something about the story or the place ("${line}" is what the screen shows)`,
  ahead: (enemy, kind, place) => `, and may have met ${enemy} (${kind}) in ${place}`,
  end: ".",
};

export function characterBriefing(spec: Spec): string {
  const phrase = wholeSentences(spec.meta.text) ? SCREEN_HAS_IT : SPELL_IT_OUT;
  const lines: string[] = [];
  const say = new Map<string, string[]>();
  const push = (npc: string, s: string) => say.set(npc, [...(say.get(npc) ?? []), s]);
  for (const q of spec.quests) {
    const giver = missionGiver(spec, q);
    const ask = giver ? q.stages.find((s) => !(s.objective.type === "talk" && s.objective.ref === giver.id)) : undefined;
    if (giver && ask) push(giver.id, phrase.offers(q.title, stepPhrase(spec, ask.objective)));
    q.stages.forEach((s, k) => {
      const next = q.stages[k + 1];
      if (s.objective.type === "talk" && next) push(s.objective.ref, phrase.met(q.id, s.text, stepPhrase(spec, next.objective)));
    });
    if (needsGiver(spec, q)) {
      const firstTalk = q.stages.find((s) => s.objective.type === "talk")?.objective.ref;
      const giver = firstTalk && spec.npcs.some((n) => n.id === firstTalk) ? firstTalk : spec.npcs.find((n) => n.region === spec.start)?.id ?? spec.npcs[0]?.id;
      const first = q.stages.find((s) => !(s.objective.type === "talk" && s.objective.ref === giver)) ?? q.stages[0];
      if (giver && first) push(giver, phrase.starts(q.id, stepPhrase(spec, first.objective)));
    }
  }
  for (const n of spec.npcs) {
    if (n.shop.length) {
      const goods = n.shop.map((s) => spec.items.find((i) => i.id === s.item)).filter((x): x is Spec["items"][number] => !!x);
      push(n.id, phrase.sells(goods.map((i) => `${i.name} (${itemEffect(spec, i.id)})`).join(", ")));
    }
    if (!say.has(n.id) && isFoe(spec, n.id)) push(n.id, phrase.foe(foeLine(spec, n.id)));
    else if (!say.has(n.id)) {
      const here = spec.regions.find((r) => r.id === n.region);
      const i = spec.regions.findIndex((r) => r.id === n.region);
      const ahead = spec.regions[i + 1] ?? here;
      const enemy = spec.enemies.find((e) => ahead?.enemies.some((m) => m.enemy === e.id));
      const tip = enemy ? phrase.ahead(enemy.name, enemy.archetype.replace(/_/g, " "), ahead!.name) : "";
      push(n.id, `${phrase.idle(directionLine(spec, n.id))}${tip}`);
    }
  }
  for (const n of spec.npcs) lines.push(`- ${n.name} (${n.id}): ${(say.get(n.id) ?? []).join("; ")}${phrase.end}`);
  return lines.join("\n");
}

export function openingFacts(spec: Spec): string {
  const t = truthOf(spec);
  return [
    `Winning requires: ${goalTemplate(spec, LONG_FORM)} (the goal must name ${winNames(spec).map((n) => `"${n}"`).join(" or ") || "the final objective"}).`,
    t.firstStep ? `The first step: ${t.firstStep}.${t.startRegion ? ` The player starts in ${t.startRegion}.` : ""}` : "",
    ...spec.quests.filter((q) => q.main).map((q) => `Main quest steps: ${q.stages.map((s, i) => `${i + 1}. ${stepPhrase(spec, s.objective)}`).join("; ")}.`),
    `Places in order: ${spec.regions.map((r) => r.name).join(", ")}.`,
    spec.bosses.length ? `Bosses: ${spec.bosses.map((b) => `${b.name} in ${spec.regions.find((r) => r.boss === b.id)?.name ?? "its arena"}`).join("; ")}.` : "",
    `Items: ${spec.items.map((i) => `${i.id} = ${i.name} (${i.kind}${i.ref ? ` ${i.ref}` : ""})`).join("; ")}.`,
  ].filter(Boolean).join("\n");
}
