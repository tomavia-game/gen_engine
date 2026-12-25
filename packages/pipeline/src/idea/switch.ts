import { builtVocab, namedVocab, type ReadyVocab } from "@gen/verify";
import type { View } from "@gen/spec";
import { presetOf } from "../providers/subq";

type Env = Record<string, string | undefined> | undefined;

export function conceptOn(env: Env): boolean {
  const v = env?.PIPELINE_CONCEPT?.trim();
  if (v === "0") return false;
  if (v) return true;
  return presetOf(env ?? {}) !== "savant";
}

const PLAIN: ReadyVocab = { powers: [], substances: [], shapes: ["journey"], endings: false, scars: false, memory: false };

export function readyVocab(env: Env, view: View, open: boolean): ReadyVocab {
  if (open) return PLAIN;
  return env?.PIPELINE_CONCEPT?.trim() === "all" ? namedVocab(view) : builtVocab(view);
}
