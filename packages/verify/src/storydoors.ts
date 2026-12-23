import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";

export interface StoryDoor {
  door: string;
  list: string;
  index: number;
}

type Action = GameSpec["rules"][number]["do"][number];

export function storyDoors(spec: GameSpec): StoryDoor[] {
  const doors = new Set(spec.objects.filter((o) => o.type === "door" && !o.gate).map((o) => o.id));
  const found: (StoryDoor & { self: boolean })[] = [];
  const scan = (list: Action[] | undefined, path: string, self: (door: string) => boolean) =>
    (list ?? []).forEach((a, index) => {
      if (a.do !== "open" || !doors.has(a.ref)) return;
      found.push({ door: a.ref, list: path, index, self: self(a.ref) });
    });
  type Objective = GameSpec["quests"][number]["stages"][number]["objective"];
  const through = (o: Objective | undefined) => (door: string) => {
    if (!o) return false;
    if (o.type === "activate") return o.ref === door;
    const at = spec.objects.find((x) => x.id === door)?.at;
    return o.type === "reach" && !!at && o.ref === at;
  };
  const stageOf = (quest: string, n: number) => spec.quests.find((q) => q.id === quest)?.stages?.[n - 1]?.objective;
  const lastOf = (quest: string) => {
    const st = spec.quests.find((q) => q.id === quest)?.stages ?? [];
    return st[st.length - 1]?.objective;
  };
  spec.rules.forEach((r, i) => scan(r.do, `rules[${i}].do`, (door) =>
    (r.on === "interact" && r.ref === door) || (r.on === "quest_stage" && through(stageOf(r.ref, r.n))(door)) || (r.on === "quest_done" && through(lastOf(r.ref))(door))));
  spec.quests.forEach((q, qi) => {
    (q.stages ?? []).forEach((st, si) => scan(st.then, `quests[${qi}].stages[${si}].then`, through(st.objective)));
    scan(q.rewards, `quests[${qi}].rewards`, through(q.stages?.[q.stages.length - 1]?.objective));
  });
  spec.dialogues.forEach((d, di) =>
    (d.nodes ?? []).forEach((n, ni) => {
      scan(n.do, `dialogues[${di}].nodes[${ni}].do`, () => false);
      (n.choices ?? []).forEach((c, ci) => scan(c.do, `dialogues[${di}].nodes[${ni}].choices[${ci}].do`, () => false));
    }),
  );
  const selfOpened = new Set(found.filter((f) => f.self).map((f) => f.door));
  const out: StoryDoor[] = [];
  const seen = new Set<string>();
  for (const f of found) {
    if (selfOpened.has(f.door) || seen.has(f.door)) continue;
    seen.add(f.door);
    out.push({ door: f.door, list: f.list, index: f.index });
  }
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
