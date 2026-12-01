/**
 * Mature content in the web app (docs/OPENWORLD.md, "Mature content").
 *
 * Creators whose idea has mature themes see a notice and an unticked 18+ checkbox on
 * the questions step; ticking it sends `mature: true` with the start request. Leaving
 * it unticked still makes the game, toned down. Players of a mature game see a content
 * notice with a Play button before the game's title screen; they never confirm an age.
 * The gallery tags mature games. No birth date or other detail is asked for or stored.
 */
import { MATURE_THEMES, type GameRecord, type Job, type MatureTheme } from "@gen/spec";

/** Plain words for each theme, as shown to people. */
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

/** Known themes in a stable order. */
export function knownThemes(themes: readonly string[] | undefined): MatureTheme[] {
  const set = new Set(themes ?? []);
  return MATURE_THEMES.filter((t) => set.has(t));
}

/** "violence, guns and crime". */
export function themeList(themes: readonly string[] | undefined): string {
  const words = knownThemes(themes).map((t) => THEME_LABELS[t]);
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** The questions step shows the 18+ checkbox only when intake found mature themes. */
export function asksForAge(job: Pick<Job, "mature">): boolean {
  return knownThemes(job.mature?.themes).length > 0;
}

/** The notice above the checkbox, in plain words. */
export function creatorNotice(job: Pick<Job, "mature">): string {
  return `Your idea involves ${themeList(job.mature?.themes)}. If you are 18 or older you can have these written plainly. Otherwise we will still make your game, with them toned down.`;
}

/** Body of POST /api/jobs/:id/start: `mature` only when ticked on a job that asked. */
export function startBody(job: Pick<Job, "mature">, answers: Record<string, string>, confirmed: boolean): { answers: Record<string, string>; mature?: true } {
  return confirmed && asksForAge(job) ? { answers, mature: true } : { answers };
}

/** Players see this before the title screen of a mature game. */
export function needsContentNotice(game: Pick<GameRecord, "mature" | "themes">): boolean {
  return game.mature === true;
}

/** "Contains: violence, guns, crime". */
export function contentNotice(game: Pick<GameRecord, "themes">): string {
  const words = knownThemes(game.themes).map((t) => THEME_LABELS[t]);
  return words.length ? `Contains: ${words.join(", ")}` : "Contains mature themes";
}
