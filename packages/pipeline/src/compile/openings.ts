import type { Dialogue, DialogueNode, Quest } from "@gen/spec";

type Opening = Dialogue["starts"][number];

export const OPENINGS_LINE = "Some lines were left out";

export const openingsLine = (name: string, lost: number): string =>
  `${OPENINGS_LINE}: ${name} had more to say than one conversation can hold, so ${lost} ${lost === 1 ? "line is" : "lines are"} not in the game.`;

const isStory = (q: Quest) => (q.mission ? q.mission.kind === "story" || q.mission.kind === "finale" : q.main);

function acts(from: string, nodes: DialogueNode[]): boolean {
  const seen = new Set<string>();
  const todo = [from];
  while (todo.length) {
    const id = todo.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const n = nodes.find((x) => x.id === id);
    if (!n) continue;
    if (n.do.length || n.choices.some((c) => c.do.length)) return true;
    todo.push(n.next, ...n.choices.map((c) => c.next));
  }
  return false;
}

export function fittingOpenings(starts: Opening[], nodes: DialogueNode[], quests: Quest[], cap: number): Opening[] {
  if (starts.length <= cap) return starts;
  const ranked = starts.map((s, i) => {
    const tested = s.if.filter((c) => c.test === "quest").map((c) => ({ c, at: quests.findIndex((q) => q.id === c.ref) })).filter((x) => x.at >= 0);
    const story = tested.filter((x) => isStory(quests[x.at]!));
    const rank = acts(s.node, nodes) ? 0 : story.some((x) => x.c.op !== "active") ? 1 : story.length ? 2 : tested.length ? 4 : 3;
    return { s, i, rank, at: Math.min(quests.length, ...(story.length ? story : tested).map((x) => x.at)) };
  });
  const keep = new Set([...ranked].sort((a, b) => a.rank - b.rank || a.at - b.at || a.i - b.i).slice(0, cap).map((x) => x.s));
  return starts.filter((s) => keep.has(s));
}
