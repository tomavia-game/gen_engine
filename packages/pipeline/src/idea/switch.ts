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

const SHAPES_PROVED_IN_OPEN_WORLDS: readonly string[] = ["journey", "hold"];

export function readyVocab(env: Env, view: View, open: boolean): ReadyVocab {
  const vocab = env?.PIPELINE_CONCEPT?.trim() === "all" ? namedVocab(view) : builtVocab(view);
  return open ? { ...vocab, shapes: vocab.shapes.filter((s) => SHAPES_PROVED_IN_OPEN_WORLDS.includes(s)), powers: [], substances: [] } : vocab;
}
