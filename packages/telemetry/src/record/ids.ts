/**
 * Everything that goes into a batch is an id, an enum or a number. These helpers keep
 * it so: a string that is not an id becomes "unknown", numbers are clamped to the ranges
 * the wire schema accepts.
 */
import { TELEMETRY_LIMITS } from "@gen/spec";

const ID = /^[A-Za-z0-9_.:#-]+$/;

/** The id itself when it is one the schema accepts, else "unknown". Titles, names and prose never pass. */
export function safeId(s: unknown): string {
  if (typeof s !== "string" || s.length === 0 || s.length > TELEMETRY_LIMITS.idChars) return "unknown";
  return ID.test(s) ? s : "unknown";
}

export const clampInt = (n: number, lo: number, hi: number): number => {
  if (!Number.isFinite(n)) return lo;
  const r = Math.floor(n);
  return r < lo ? lo : r > hi ? hi : r;
};

/** A whole tile coordinate (TelemetryEvent tiles: -8..4096). */
export const tile = (n: number): number => clampInt(n, -8, 4096);

/** Simulated seconds from ticks, one decimal, within the schema's range. */
export const secs = (ticks: number): number => {
  const s = Math.round(ticks / 6) / 10;
  return s < 0 ? 0 : s > 86_400 ? 86_400 : s;
};

/** A stage index (0..63). */
export const stageIx = (n: number): number => clampInt(n, 0, 63);

export const count = (n: number): number => clampInt(n, 0, 1_000_000);
