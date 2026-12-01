/**
 * Mature content on jobs (docs/OPENWORLD.md, "Mature content", steps 2, 3 and 6).
 *
 * Intake reports the MATURE_THEMES it found; the job stores them unconfirmed. When the
 * creator starts the job with `mature: true` and themes were found, the job records
 * the confirmation and its time; nothing else about the creator is collected. A
 * `mature: true` on a job without themes is ignored (StartJobRequest), so a client
 * cannot mark an ordinary game mature. Players of a shared game never confirm.
 */
import { MATURE_THEMES, type MatureInfo, type MatureTheme } from "@gen/spec";

/** The job's `mature` field from intake's themes: unconfirmed, or nothing when there are none. */
export function matureFromIntake(themes: readonly unknown[] | undefined): { mature?: MatureInfo } {
  const known = new Set(themes ?? []);
  const list = MATURE_THEMES.filter((t) => known.has(t));
  return list.length ? { mature: { themes: list, confirmed: false } } : {};
}

/** The job's `mature` after start: confirmed with its time only when asked for and themes exist. */
export function confirmMature(info: MatureInfo, wants: boolean, now: number): MatureInfo {
  if (!wants || !info.themes.length) return { themes: info.themes, confirmed: false };
  return { themes: info.themes, confirmed: true, confirmedAt: now };
}

export function isConfirmedMature(info: MatureInfo | undefined): info is MatureInfo & { confirmed: true } {
  return !!info?.confirmed && info.themes.length > 0;
}

export type { MatureTheme };
