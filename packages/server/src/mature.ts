import { MATURE_THEMES, type MatureInfo, type MatureTheme } from "@gen/spec";

export function matureFromIntake(themes: readonly unknown[] | undefined): { mature?: MatureInfo } {
  const known = new Set(themes ?? []);
  const list = MATURE_THEMES.filter((t) => known.has(t));
  return list.length ? { mature: { themes: list, confirmed: false } } : {};
}

export function confirmMature(info: MatureInfo, wants: boolean, now: number): MatureInfo {
  if (!wants || !info.themes.length) return { themes: info.themes, confirmed: false };
  return { themes: info.themes, confirmed: true, confirmedAt: now };
}

export function isConfirmedMature(info: MatureInfo | undefined): info is MatureInfo & { confirmed: true } {
  return !!info?.confirmed && info.themes.length > 0;
}

export type { MatureTheme };
