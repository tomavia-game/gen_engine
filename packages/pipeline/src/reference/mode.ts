/**
 * The switch for the reference library during generation (design review 1, ruling 20).
 *
 * `PIPELINE_REFERENCES`:
 * - "0" or "off": no reference check at all (no card is loaded, no embedding call is made).
 *   The game's own card is still built and returned, so the library keeps growing.
 * - "art": art reuse only. Asset resolution uses the pack (proven library art, world slots,
 *   reused sprites); no writing stage is shown proven set-ups.
 * - "all": art and the "Proven in similar games" block for the writing stages.
 *
 * Unset (or any other value) is "art": the one measurement so far with real models was mixed,
 * so set-ups stay off until a measurement over the evals suite shows they do not make games worse.
 *
 * In every mode, "off" included, the game's own card is still built and, for a host that keeps a
 * library, embedded with one small call (embed.ts): that is how the library grows. The call runs
 * after the creator has been told the game is ready, is bounded at four seconds, and a failure
 * leaves a card that is compared by axes and keywords.
 */
import type { ReferencePack } from "@gen/spec";

export type ReferenceMode = "off" | "art" | "all";

export function referenceMode(env: Record<string, string | undefined>): ReferenceMode {
  const v = (env.PIPELINE_REFERENCES ?? "").trim().toLowerCase();
  if (v === "0" || v === "off") return "off";
  if (v === "all") return "all";
  return "art";
}

/**
 * The pack the stages see in a mode: in "art" the combinations (enemies, bosses, regions, the
 * open-world set-up) are removed, so the prompt block has nothing to show and offers no
 * combination, while art, world slots, sprites and sources stay for asset resolution.
 */
export function packForMode(pack: ReferencePack | null, mode: ReferenceMode): ReferencePack | null {
  if (!pack || mode === "off") return null;
  if (mode === "all") return pack;
  const { open: _open, ...rest } = pack;
  return { ...rest, enemies: [], bosses: [], regions: [] };
}
