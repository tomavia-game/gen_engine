/**
 * Story doors (#66). A door that a rule, a quest stage or a conversation `open`s is a door the
 * story opens; with no gate it is the player's to open by hand from the first minute
 * (`OBJECT_IMPLS.door` in packages/sim/src/objects). Compile gives such a door a flag gate set by
 * the same actions (packages/pipeline/src/compile/storydoors.ts); a stored spec that still has one
 * gets a warning.
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";

export interface StoryDoor {
  door: string;
  /** Path of the action list holding the `open`, e.g. rules[2].do. */
  list: string;
  index: number;
}

type Action = GameSpec["rules"][number]["do"][number];

/** `open` actions on gateless doors, with the action list that holds each (first one per door). */
export function storyDoors(spec: GameSpec): StoryDoor[] {
  const doors = new Set(spec.objects.filter((o) => o.type === "door" && !o.gate).map((o) => o.id));
  const out: StoryDoor[] = [];
  const seen = new Set<string>();
  const scan = (list: Action[] | undefined, path: string) =>
    (list ?? []).forEach((a, index) => {
      if (a.do !== "open" || !doors.has(a.ref) || seen.has(a.ref)) return;
      seen.add(a.ref);
      out.push({ door: a.ref, list: path, index });
    });
  spec.rules.forEach((r, i) => scan(r.do, `rules[${i}].do`));
  spec.quests.forEach((q, qi) => {
    (q.stages ?? []).forEach((st, si) => scan(st.then, `quests[${qi}].stages[${si}].then`));
    scan(q.rewards, `quests[${qi}].rewards`);
  });
  spec.dialogues.forEach((d, di) =>
    (d.nodes ?? []).forEach((n, ni) => {
      scan(n.do, `dialogues[${di}].nodes[${ni}].do`);
      (n.choices ?? []).forEach((c, ci) => scan(c.do, `dialogues[${di}].nodes[${ni}].choices[${ci}].do`));
    }),
  );
  return out;
}

export function checkStoryDoors(ctx: Ctx): void {
  if (ctx.spec.open) return;
  for (const d of storyDoors(ctx.spec)) {
    ctx.add("object.story_door_ungated", `${d.list}[${d.index}]`,
      `door ${d.door} is opened by the story here but has no gate, so the player can open it by hand before that.`,
      "Give the door a flag gate that the same actions set.");
  }
}
