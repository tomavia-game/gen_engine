import { presetOf } from "../providers/subq";

export function elementsOn(env: Record<string, string | undefined> | undefined): boolean {
  if (!env) return false;
  const v = env.PIPELINE_ELEMENTS?.trim();
  if (v === "0") return false;
  if (v === "1") return true;
  return presetOf(env) === "savant";
}
