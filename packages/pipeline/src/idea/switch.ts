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

export const SHAPES_IN_OPEN_WORLDS: boolean = false;

const PLAIN: ReadyVocab = { powers: [], substances: [], shapes: ["journey"], endings: false, scars: false, memory: false };

export function readyVocab(env: Env, view: View, open: boolean): ReadyVocab {
  const vocab = env?.PIPELINE_CONCEPT?.trim() === "all" ? namedVocab(view) : builtVocab(view);
  if (!open) return vocab;
  return SHAPES_IN_OPEN_WORLDS ? { ...PLAIN, shapes: vocab.shapes, endings: vocab.endings } : PLAIN;
}
