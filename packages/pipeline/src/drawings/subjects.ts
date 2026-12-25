import type { GameSpec } from "@gen/spec";
import { slot } from "@gen/spec";

export interface Subject {
  ref: string;
  what: string;
}

export const DRAWINGS_MAX = 16;
const CAST = { bosses: 3, enemies: 6, npcs: 5, items: 4 } as const;

const line = (...xs: (string | undefined)[]) => xs.map((x) => (x ?? "").trim()).filter(Boolean).join(". ");

export function drawingSubjects(spec: GameSpec, most = DRAWINGS_MAX): Subject[] {
  const cap = (n: number) => (most === Infinity ? Infinity : n);
  const main = spec.quests.find((q) => q.main);
  const named = new Set([...(main?.stages ?? []).flatMap((s) => [s.objective.ref, s.objective.to]), ...shapeRefs(spec), ...spec.npcs.filter((n) => n.memory).map((n) => n.id)]);
  const first = <T extends { id: string }>(xs: readonly T[]) => [...xs].sort((a, b) => Number(named.has(b.id)) - Number(named.has(a.id)));
  const doubles = twiceSeen(spec);
  const hands = spec.weapons.find((w) => w.id === spec.player.primary);
  return [
    { ref: slot.player(), what: line(`The hero, ${spec.player.name}`, spec.player.look.tags, hands && hands.kind !== "none" ? `Empty hands: ${hands.name} is drawn by the engine` : "") },
    ...spec.bosses.slice(0, cap(CAST.bosses)).map((b) => ({ ref: slot.boss(b.id), what: line(`The opponent, ${b.name}${b.title ? `, ${b.title}` : ""}`, b.look.tags, `It ${b.flying ? "flies" : `moves by ${b.movement}`}`, "Much bigger than a person") })),
    ...spec.enemies.slice(0, cap(CAST.enemies)).map((e) => ({ ref: slot.enemy(e.id), what: line(`An enemy, ${e.name}`, e.look.tags, `It ${e.flying ? "flies" : "is on the ground"} and behaves like a ${e.archetype.replace(/_/g, " ")}`) })),
    ...first(spec.npcs.filter((n) => !doubles.has(slot.npc(n.id)))).slice(0, cap(CAST.npcs)).map((n) => ({ ref: slot.npc(n.id), what: line(`${n.name}, ${n.role}`, n.look.tags, n.bible.personality) })),
    ...first(spec.items).filter((i) => most === Infinity || named.has(i.id) || i.kind === "key").slice(0, cap(CAST.items)).map((i) => ({ ref: slot.item(i.id), what: line(`A thing the story is about, ${i.name}`, i.look.tags, "Small enough to carry") })),
  ].slice(0, most);
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function twiceSeen(spec: GameSpec): Map<string, string> {
  return new Map(spec.npcs.flatMap((n) => {
    const boss = spec.bosses.find((b) => b.id === n.id || same(b.name, n.name));
    return boss ? [[slot.npc(n.id), slot.boss(boss.id)] as const] : [];
  }));
}

function shapeRefs(spec: GameSpec): string[] {
  const s = spec.shape;
  if (s?.kind === "heist") return [s.target];
  if (s?.kind === "case") return [...s.suspects, s.hearer, ...s.clues.map((c) => c.ref)];
  if (s?.kind === "hold") return [s.material];
  return [];
}

export const drawingRefs = (spec: GameSpec): Set<string> => new Set(drawingSubjects(spec, Infinity).map((s) => s.ref));
