import { ACTIONS, CONDITIONS, TRIGGERS, caseClueFlag, caseOf, clockLostFlag, clockOf, heistKnowFlag, heistOf, heistWayFlag, holdOf, SHAPE_FLAG, type GameSpec, type VocabEntry } from "@gen/spec";

const SCARS = ["scar", "scarred"];
const PEOPLE = ["regard", "regard_reached"];
const COUNTS = ["tally"];
const TABLES: readonly [string, Record<string, VocabEntry>][] = [["trigger", TRIGGERS], ["condition", CONDITIONS], ["action", ACTIONS]];

type Living = Pick<GameSpec, "scars" | "npcs" | "shape" | "endings" | "open">;

const isCounted = (spec: Living): boolean => (spec.endings?.length ?? 0) > 1 || (!!spec.shape && spec.shape.kind !== "journey");

export const livingIds = (spec: Living): string[] => [
  ...(spec.scars?.length ? SCARS : []),
  ...(spec.npcs.some((n) => n.memory) ? PEOPLE : []),
  ...(isCounted(spec) ? COUNTS : []),
];

export function livingVocab(ids: readonly string[]): string {
  const rows = TABLES.flatMap(([kind, table]) => ids.filter((id) => Object.hasOwn(table, id) && table[id]!.enabled !== false).map((id) => `- ${kind} ${id}: ${table[id]!.desc}`));
  return rows.length
    ? `This game can also use these, because its people remember, its places change for good or its endings count how it was played (ids under lastingChanges, remember and endings in the plan). Use them where the player's own act is the reason, and let somebody or something in the game react to them:\n${rows.join("\n")}`
    : "";
}

export function shapeWork(spec: Living): string {
  const lines = [...shapeLines(spec)];
  if (isCounted(spec)) lines.push(`The engine counts the flags helped_<npc id>, harmed_<npc id>, saved_<npc or place id> and lost_<npc or place id>, and the ending names who and what they were. Set one where the player does right or wrong by somebody: a choice, a favour done, a thing taken or broken. Nothing else has to read it.`);
  const awaited = [...new Set((spec.endings ?? []).flatMap((e) => e.if).filter((c) => c.test === "flag" && /^chose_/.test(c.ref)).map((c) => c.ref))];
  if (awaited.length) lines.push(`An ending waits for ${awaited.join(", ")}: a choice in a conversation the player cannot miss sets each of them, and its other answers do not.`);
  return lines.length ? `What this game's shape needs from you:\n${lines.map((l) => `- ${l}`).join("\n")}` : "";
}

function shapeLines(spec: Living): string[] {
  const heist = heistOf(spec), clock = clockOf(spec), mystery = caseOf(spec), hold = holdOf(spec);
  const engine = spec.open
    ? "The engine writes the steps of the finale mission: no rule or conversation starts, advances or ends it."
    : "The engine writes the main quest and its steps: no rule or conversation starts, advances or ends it.";
  if (heist) return [
    engine,
    `The engine sets ${heist.intel.map((i) => heistKnowFlag(i.id)).join(", ") || "a flag for each thing learned"} when the player learns it, ${heist.approaches.map((a) => heistWayFlag(a.id)).join(", ")} for the way they took and ${SHAPE_FLAG.heistTrouble} when it goes wrong. Never set these. Let what people say and what happens in ${heist.place} depend on them.`,
  ];
  if (clock && spec.open) return [
    ...clock.moments.filter((m) => m.saved).map((m) => `"${m.name}" is prevented by finishing a mission in time: its reward sets ${m.saved}. Whoever gives that mission says what is at stake, once.`),
    `The engine runs the clock over the whole story and sets ${clock.moments.map((m) => clockLostFlag(m.id)).join(", ")} when it was too late. People talk differently after each.`,
  ];
  if (clock) return [
    engine,
    ...clock.moments.filter((m) => m.saved).map((m) => `"${m.name}" is prevented only by set_flag ${m.saved}. Something the player does sets it: an answer that warns or persuades somebody who is there, or a switch, in one place near where it happens, with nothing to fetch first or one thing that is close.`),
    `The engine sets ${clock.moments.map((m) => clockLostFlag(m.id)).join(", ")} when it was too late. People talk differently after each.`,
    ...(clock.mode === "loop" ? [`The day starts again and everybody forgets. What people tell the player sets a flag and is kept: ${clock.keep.join(", ") || "one flag for each thing learned"}. An answer that needs it has that flag as its condition.`] : []),
  ];
  if (mystery) return [
    engine,
    `The engine hands over each clue, sets ${mystery.clues.map((c) => caseClueFlag(c.id)).join(", ")}, asks for the name and judges it. Never set these, and never let a rule or an answer say who did it. People say what fits the clue they hold, and somebody lies.`,
  ];
  if (hold) return [engine, `The engine runs the attacks and the building. Conversations are about what stands, what broke and who is still here. ${SHAPE_FLAG.holdLost} is set when ${hold.heart} falls.`];
  return [];
}
