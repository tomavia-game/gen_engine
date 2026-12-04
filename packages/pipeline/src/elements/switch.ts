/**
 * The gameplay-elements switch (docs/ELEMENTS.md). Elements are offered to the
 * encounters stage and compiled from the library when PIPELINE_ELEMENTS=1, or
 * by default under the Savant preset; PIPELINE_ELEMENTS=0 turns them off
 * everywhere. Off, every prompt, schema and compiled spec is exactly what it
 * was before elements existed (identity.test.ts).
 */
import { presetOf } from "../providers/subq";

export function elementsOn(env: Record<string, string | undefined> | undefined): boolean {
  // A host without an env (the replay and debug scripts build a bare one) has elements off.
  if (!env) return false;
  const v = env.PIPELINE_ELEMENTS?.trim();
  if (v === "0") return false;
  if (v === "1") return true;
  return presetOf(env) === "savant";
}
