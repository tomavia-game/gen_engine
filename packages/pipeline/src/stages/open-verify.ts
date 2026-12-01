/**
 * Full verification of open worlds while their playtest bots are being built
 * (docs/OPENWORLD.md, "Playtest bots (V2)").
 *
 * The regional bot cannot play an open world: it finds no main quest stage
 * (missions are offered by givers) and reports a softlock. Until the open-world
 * bots land in @gen/verify, an open world's playtest, injection and balance
 * findings are reported as "not yet proven by playtest" in the job notes rather
 * than failing the job; the world stage (the generated world built and checked
 * per seed) and every static check still decide.
 *
 * SWITCH: OPEN_WORLD_PLAYTESTS_GATE. The bots engineer sets it to true (or
 * deletes this module's use in repair.ts) once the open-world playtests decide.
 */
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";

/** When false, open worlds ship on static checks and the world check, noted as not yet proven by playtest. */
export const OPEN_WORLD_PLAYTESTS_GATE = false;

/** The note an unproven open world carries in the job notes. */
export const UNPROVEN_NOTE = "open world: not yet proven by playtest (open-world bots pending); static checks and the world check passed";

/** Dynamic stages whose findings wait for the open-world bots. */
const PLAY_CODES = /^(playtest|inject|balance)\./;

/** Options for a full run: balance targets regions and bosses, so open worlds skip it (docs/OPENWORLD.md). */
export function fullVerifyOptions(spec: GameSpec): VerifyOptions {
  return spec.open ? { noBalance: true } : {};
}

/**
 * For an open world with the gate off: drop the regional bot's playtest rows
 * and turn its findings into warnings, in place. Returns true when it did.
 */
export function holdOpenWorldPlaytests(spec: GameSpec, report: VerifyReport): boolean {
  if (!spec.open || OPEN_WORLD_PLAYTESTS_GATE) return false;
  for (const i of report.issues) {
    if (i.severity !== "error" || !PLAY_CODES.test(i.code)) continue;
    i.severity = "warn";
    i.message = `Not yet proven by playtest: ${i.message}`;
  }
  report.playtests = [];
  report.balance = {};
  return true;
}
