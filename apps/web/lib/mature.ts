import { MATURE_THEMES, type GameRecord, type Job, type MatureTheme } from "@gen/spec";

export const THEME_LABELS: Record<MatureTheme, string> = {
  violence: "violence",
  guns: "guns",
  crime: "crime",
  police: "police",
  drugs: "drugs",
  gore: "gore",
  language: "strong language",
};

export const CONFIRM_LABEL = "I am 18 or older and want these themes written plainly";

export function knownThemes(themes: readonly string[] | undefined): MatureTheme[] {
  const set = new Set(themes ?? []);
  return MATURE_THEMES.filter((t) => set.has(t));
}

export function themeList(themes: readonly string[] | undefined): string {
  const words = knownThemes(themes).map((t) => THEME_LABELS[t]);
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

export function asksForAge(job: Pick<Job, "mature">): boolean {
  return knownThemes(job.mature?.themes).length > 0;
}

export function creatorNotice(job: Pick<Job, "mature">): string {
  return `Your idea involves ${themeList(job.mature?.themes)}. If you are 18 or older you can have these written plainly. Otherwise we will still make your game, with them toned down.`;
}

export function startBody(job: Pick<Job, "mature">, answers: Record<string, string>, confirmed: boolean): { answers: Record<string, string>; mature?: true } {
  return confirmed && asksForAge(job) ? { answers, mature: true } : { answers };
}

export function needsContentNotice(game: Pick<GameRecord, "mature" | "themes">): boolean {
  return game.mature === true;
}

export function contentNotice(game: Pick<GameRecord, "themes">): string {
  const words = knownThemes(game.themes).map((t) => THEME_LABELS[t]);
  return words.length ? `Contains: ${words.join(", ")}` : "Contains mature themes";
}
