/**
 * Doors the story opens get a gate (#66). A door object that a rule, a quest stage or a
 * conversation `open`s and that has no gate opens by hand from the first minute (hotel-heron's
 * "each caught lie unlocks a new room"). It gets a flag gate on a flag of its own, set by the
 * same action list right next to the `open`, so only that story beat opens it; the progression
 * solver models both (`open` and `set_flag`). Regional games only.
 */
import type { GameSpec } from "@gen/spec";
import { storyDoors } from "@gen/verify/storydoors";

/** How the creator's line about this repair opens (stages/repair.ts finds it by these words, like compile/deciding.ts). */
export const STORY_DOOR_LINE = "A door the story opens now stays shut until then";

export function gateStoryDoors(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  // Last first, so inserting the set_flag does not shift a later index in the same list.
  for (const d of storyDoors(spec).reverse()) {
    const list = listAt(spec, d.list);
    const door = spec.objects.find((o) => o.id === d.door);
    if (!list || !door) continue;
    const flag = `${d.door}_opened`;
    list.splice(d.index, 0, { do: "set_flag", ref: flag, n: 0, at: "", text: "" } as (typeof list)[number]);
    door.gate = { kind: "flag", ref: flag, n: 1 } as NonNullable<typeof door.gate>;
    fix(`${STORY_DOOR_LINE}: ${door.name || d.door}.`);
    fix(`door ${d.door}: opened by the story (${d.list}) but had no gate; gated on flag ${flag}, set by the same actions`);
  }
}

type Action = GameSpec["rules"][number]["do"][number];

function listAt(spec: GameSpec, path: string): Action[] | undefined {
  let m: RegExpExecArray | null;
  if ((m = /^rules\[(\d+)\]\.do$/.exec(path))) return spec.rules[Number(m[1])]?.do;
  if ((m = /^quests\[(\d+)\]\.stages\[(\d+)\]\.then$/.exec(path))) return spec.quests[Number(m[1])]?.stages[Number(m[2])]?.then;
  if ((m = /^quests\[(\d+)\]\.rewards$/.exec(path))) return spec.quests[Number(m[1])]?.rewards;
  if ((m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.do$/.exec(path))) return spec.dialogues[Number(m[1])]?.nodes[Number(m[2])]?.do;
  if ((m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.choices\[(\d+)\]\.do$/.exec(path))) return spec.dialogues[Number(m[1])]?.nodes[Number(m[2])]?.choices[Number(m[3])]?.do;
  return undefined;
}
