/**
 * Companions and crews against the story (issue #80, Fog and Rye: Tommy Shea, Krall's prisoner
 * until act 3, and Sal Moreno, first met in act 2, both joined after the first story mission;
 * the Moreno Crew's members were Krall gunmen and bruisers).
 *
 * - A companion joins no earlier than the first story mission that meets them: one they give,
 *   or whose stages talk to or escort them. Their `after` moves to that mission when it comes
 *   later in the story chain.
 * - An enemy kind belongs to one faction: a member another faction also lists stays with the
 *   hostile one (a gang, the law) and leaves the friendlier one (a crew).
 */
import type { GameSpec, Quest } from "@gen/spec";

type Fix = (m: string) => void;
const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";

/** Missions done before `id` is offered (what it requires, transitively), with itself. */
function upTo(byId: Map<string, Quest>, id: string): Set<string> {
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

/** Whether a story mission meets this person: they give it, or a stage talks to or escorts them. */
const meets = (q: Quest, npc: string) => q.mission?.giver === npc || q.stages.some((st) => (st.objective.type === "talk" || st.objective.type === "escort") && st.objective.ref === npc);

export function settleCompanionTiming(spec: GameSpec, fix: Fix): void {
  const companions = spec.open?.life?.companions ?? [];
  if (!companions.length) return;
  const byId = new Map(spec.quests.map((q) => [q.id, q]));
  const chain = spec.quests.filter(story);
  for (const c of companions) {
    // The first story mission meeting them: one no other meeting mission comes before.
    const meeting = chain.filter((q) => meets(q, c.npc));
    const first = meeting.find((q) => !meeting.some((o) => o !== q && upTo(byId, q.id).has(o.id)));
    if (!first) continue;
    // Joining after `after`: fine when `first` is done by then.
    if (c.after && upTo(byId, c.after).has(first.id)) continue;
    fix(`companion ${c.npc}: joined after ${c.after || "the start"}, before the story meets them in ${first.id}; they join after ${first.id}`);
    c.after = first.id;
  }
}

const HOSTILE_FIRST: Record<string, number> = { gang: 0, law: 1 };

export function settleFactionMembers(spec: GameSpec, fix: Fix): void {
  const factions = spec.factions ?? [];
  const rank = (k: string) => HOSTILE_FIRST[k] ?? 2;
  // A kind only one group lists stays there. A kind several groups list goes to the most hostile kind of group
  // among them (a gang before the law before a crew: issue #80), and among groups of that same kind to the one with
  // the fewest members so far (ties: the first listed), so two gangs that wrote the same two kinds get one each and
  // neither is left holding turf with nobody (the round B courier city's Tide Crew).
  const lists = (m: string) => factions.filter((f) => f.members.includes(m));
  const count = new Map(factions.map((f) => [f.id, f.members.filter((m) => lists(m).length === 1).length]));
  const owner = new Map<string, string>();
  const shared = [...new Set(factions.flatMap((f) => f.members))].filter((m) => lists(m).length > 1);
  for (const m of shared) {
    const best = Math.min(...lists(m).map((f) => rank(f.kind)));
    const pick = lists(m).filter((f) => rank(f.kind) === best).map((f, i) => ({ f, i })).sort((a, b) => count.get(a.f.id)! - count.get(b.f.id)! || a.i - b.i)[0]!.f;
    owner.set(m, pick.id);
    count.set(pick.id, count.get(pick.id)! + 1);
  }
  for (const f of factions) {
    const gone = f.members.filter((m) => owner.has(m) && owner.get(m) !== f.id);
    if (!gone.length) continue;
    f.members = f.members.filter((m) => !gone.includes(m));
    fix(`faction ${f.id}: ${gone.join(", ")} belong to ${[...new Set(gone.map((m) => owner.get(m)))].join(", ")}; removed from its members`);
  }
}
