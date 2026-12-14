/**
 * Facts computed in code from the canonical skeleton, handed to the writing
 * stages so their text can be specific: what each character must tell the
 * player, what the first step is and what winning requires. Models are good
 * at voice and bad at remembering where the Brass Key is; code knows.
 */
import type { GameSpec } from "@gen/spec";
import { isFoe, winNames } from "@gen/verify";
import { truthOf } from "./comprehension";
import { directionLine, foeLine, goalTemplate, itemEffect, stepPhrase } from "./templates";
import { missionGiver } from "./open";

type Spec = GameSpec;

/** Quests nothing starts on its own: they need a character to start them with start_quest. */
function needsGiver(spec: Spec, q: Spec["quests"][number]): boolean {
  if (q.auto || q.mission) return false;
  if (spec.quests.some((x) => x.next === q.id)) return false;
  const acts = [...spec.rules.flatMap((r) => r.do), ...spec.quests.flatMap((x) => [...x.rewards, ...x.stages.flatMap((s) => s.then)])];
  return !acts.some((a) => a.do === "start_quest" && a.ref === q.id);
}

/** Per character: the instruction their conversation must carry. */
export function characterBriefing(spec: Spec): string {
  const lines: string[] = [];
  const say = new Map<string, string[]>();
  const push = (npc: string, s: string) => say.set(npc, [...(say.get(npc) ?? []), s]);
  for (const q of spec.quests) {
    // Open worlds: a mission's giver offers it on the map; their first line says the job, the place and the reward.
    const giver = missionGiver(spec, q);
    // A first stage that is talking to the giver is done by accepting: the line says the step after it (#70: "Talk to Brakka... That is me").
    const ask = giver ? q.stages.find((s) => !(s.objective.type === "talk" && s.objective.ref === giver.id)) : undefined;
    if (giver && ask) push(giver.id, `offers the mission "${q.title}" (accepted at their map marker): say its first step "${stepPhrase(spec, ask.objective)}" and what the player gets`);
    // A talk stage completes when the player talks to that person; they then give the next step.
    q.stages.forEach((s, k) => {
      const next = q.stages[k + 1];
      if (s.objective.type === "talk" && next) push(s.objective.ref, `when quest ${q.id} reaches "${s.text}", say the next step: "${stepPhrase(spec, next.objective)}"`);
    });
    if (needsGiver(spec, q)) {
      const firstTalk = q.stages.find((s) => s.objective.type === "talk")?.objective.ref;
      const giver = firstTalk && spec.npcs.some((n) => n.id === firstTalk) ? firstTalk : spec.npcs.find((n) => n.region === spec.start)?.id ?? spec.npcs[0]?.id;
      const first = q.stages.find((s) => !(s.objective.type === "talk" && s.objective.ref === giver)) ?? q.stages[0];
      if (giver && first) push(giver, `starts quest ${q.id} (start_quest ${q.id}) and says its first step: "${stepPhrase(spec, first.objective)}"`);
    }
  }
  for (const n of spec.npcs) {
    if (n.shop.length) {
      const goods = n.shop.map((s) => spec.items.find((i) => i.id === s.item)).filter((x): x is Spec["items"][number] => !!x);
      push(n.id, `sells ${goods.map((i) => `${i.name} (${itemEffect(spec, i.id)})`).join(", ")}: name them and say what each does`);
    }
    // A foe (a boss in person, the rival, a hostile or law faction member) threatens; directions come from friends (#70).
    if (!say.has(n.id) && isFoe(spec, n.id)) push(n.id, `is against the player: threaten or taunt in the first person, never give directions, e.g. "${foeLine(spec, n.id)}"`);
    else if (!say.has(n.id)) {
      const here = spec.regions.find((r) => r.id === n.region);
      const i = spec.regions.findIndex((r) => r.id === n.region);
      const ahead = spec.regions[i + 1] ?? here;
      const enemy = spec.enemies.find((e) => ahead?.enemies.some((m) => m.enemy === e.id));
      const tip = enemy ? `, or warn about ${enemy.name} (${enemy.archetype.replace(/_/g, " ")}) in ${ahead!.name} and how to beat it` : "";
      push(n.id, `says what they saw or know about the story in their own voice, or gives one useful fact: "${directionLine(spec, n.id)}"${tip}`);
    }
  }
  for (const n of spec.npcs) lines.push(`- ${n.name} (${n.id}): ${(say.get(n.id) ?? []).join("; ")}. On a repeat visit, restate the current step.`);
  return lines.join("\n");
}

/** What the goal and intro must say. */
export function openingFacts(spec: Spec): string {
  const t = truthOf(spec);
  return [
    `Winning requires: ${goalTemplate(spec)} (the goal must name ${winNames(spec).map((n) => `"${n}"`).join(" or ") || "the final objective"}).`,
    t.firstStep ? `The first step: ${t.firstStep}.${t.startRegion ? ` The player starts in ${t.startRegion}.` : ""}` : "",
    ...spec.quests.filter((q) => q.main).map((q) => `Main quest steps: ${q.stages.map((s, i) => `${i + 1}. ${stepPhrase(spec, s.objective)}`).join("; ")}.`),
    `Places in order: ${spec.regions.map((r) => r.name).join(", ")}.`,
    spec.bosses.length ? `Bosses: ${spec.bosses.map((b) => `${b.name} in ${spec.regions.find((r) => r.boss === b.id)?.name ?? "its arena"}`).join("; ")}.` : "",
    `Items: ${spec.items.map((i) => `${i.id} = ${i.name} (${i.kind}${i.ref ? ` ${i.ref}` : ""})`).join("; ")}.`,
  ].filter(Boolean).join("\n");
}
