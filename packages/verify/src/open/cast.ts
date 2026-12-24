/**
 * Companions and crews against the story (issue #80).
 *
 * - `open.companion_early`: a companion can join (after their `after` mission) before the first
 *   story mission that meets them (one they give, or that talks to or escorts them), so a
 *   prisoner freed in act 3 fights beside the player in act 1.
 * - `open.faction_shared_member`: two factions list the same enemy kind, so a crew is made of
 *   its rival gang's gunmen.
 */
import type { GameSpec, Quest } from "@gen/spec";
import type { Ctx } from "../context";

const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";
const meets = (q: Quest, npc: string) => q.mission?.giver === npc || q.stages.some((st) => (st.objective.type === "talk" || st.objective.type === "escort") && st.objective.ref === npc);

function upTo(spec: GameSpec, id: string): Set<string> {
  const byId = new Map(spec.quests.map((q) => [q.id, q]));
  const out = new Set<string>();
  const todo = [id];
  while (todo.length) {
    const x = todo.pop()!;
    if (out.has(x)) continue;
    out.add(x);
    for (const r of byId.get(x)?.mission?.requires ?? []) if (r.kind === "quest") todo.push(r.ref);
  }
  return out;
}

export interface StoryFoe {
  quest: string;
  stage: number;
  by: "defeat" | "clear";
  region: string;
}

export function storyFoes(spec: GameSpec): Map<string, StoryFoe[]> {
  const out = new Map<string, StoryFoe[]>();
  const add = (kind: string, use: StoryFoe) => {
    if (spec.enemies.some((e) => e.id === kind)) out.set(kind, [...(out.get(kind) ?? []), use]);
  };
  for (const q of spec.quests.filter(story)) q.stages.forEach((st, stage) => {
    const { type, ref } = st.objective;
    if (type === "defeat") add(ref, { quest: q.id, stage, by: "defeat", region: "" });
    if (type !== "clear") return;
    const mix = spec.regions.find((r) => r.id === ref)?.enemies.map((e) => e.enemy) ?? [];
    const sent = (st.begin ?? []).filter((a) => a.do === "spawn_enemy").map((a) => a.ref);
    for (const kind of new Set([...mix, ...sent])) add(kind, { quest: q.id, stage, by: "clear", region: ref });
  });
  return out;
}

export function checkCast(ctx: Ctx): void {
  const spec = ctx.spec;
  if (!spec.open) return;
  (spec.open.life?.companions ?? []).forEach((c, ci) => {
    const meeting = spec.quests.filter((q) => story(q) && meets(q, c.npc));
    if (!meeting.length || !c.after) return;
    const before = upTo(spec, c.after);
    if (meeting.some((q) => before.has(q.id))) return;
    const first = meeting.find((q) => !meeting.some((o) => o !== q && upTo(spec, q.id).has(o.id))) ?? meeting[0]!;
    ctx.add("open.companion_early", `open.life.companions[${ci}].after`,
      `Companion ${c.npc} can join after ${c.after}, before the story meets them in ${first.id}.`,
      `Set after to ${first.id} (or a later mission), so they join once the story has met or freed them.`);
  });
  const factions = spec.factions ?? [];
  factions.forEach((f, fi) => f.members.forEach((m, mi) => {
    const o = factions.find((g, gi) => gi < fi && g.members.includes(m));
    if (!o) return;
    ctx.add("open.faction_shared_member", `factions[${fi}].members[${mi}]`,
      `${m} is a member of both ${o.id} and ${f.id}; one kind of enemy belongs to one faction.`,
      `Give ${f.id} its own members, or remove ${m} from it.`);
  }));
  const asked = storyFoes(spec);
  for (const law of factions.filter((f) => f.kind === "law")) {
    const members = new Set([...law.members, ...law.ranks.map((r) => r.enemy), ...spec.enemies.filter((e) => e.faction === law.id).map((e) => e.id)]);
    for (const m of members) for (const use of asked.get(m) ?? []) {
      const qi = spec.quests.findIndex((q) => q.id === use.quest);
      ctx.add("open.law_foe", `quests[${qi}].stages[${use.stage}]`,
        `${use.quest} asks the player to beat ${m}, a member of the law (${law.id}): doing what the mission says is a crime and puts stars on the player.`,
        `Take ${m} out of ${law.id} and give the law's ranks another fighter.`);
    }
  }
}
