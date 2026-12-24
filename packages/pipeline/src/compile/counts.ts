import { plural, type GameSpec } from "@gen/spec";

export const COUNT_LINE = "You now need";

export function countLine(title: string, asked: number, now: number, item: string): string {
  return `${COUNT_LINE} ${now} ${plural(item)}, not ${asked}, in "${title}": the game as written holds too few.`;
}

export const countLineHolds = (line: string, spec: GameSpec): boolean => spec.quests.some((q) => line.includes(`, in "${q.title}":`));

export function retitled(line: string, before: GameSpec, after: GameSpec): string {
  for (const q of before.quests) {
    const now = after.quests.find((x) => x.id === q.id)?.title;
    if (now && now !== q.title) line = line.replace(`"${q.title}"`, `"${now}"`);
  }
  return line;
}
