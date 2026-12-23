import { plural, type GameSpec } from "@gen/spec";

export const COUNT_LINE = "You now need";

export function countLine(title: string, asked: number, now: number, item: string): string {
  return `${COUNT_LINE} ${now} ${plural(item)}, not ${asked}, in "${title}": the game as written holds too few.`;
}

export const countLineHolds = (line: string, spec: GameSpec): boolean => spec.quests.some((q) => line.includes(`, in "${q.title}":`));
