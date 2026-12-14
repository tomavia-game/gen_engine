/**
 * References in the games suite (stream F, docs/REFERENCES.md): a run can be given a library of
 * reference cards and can keep the cards its own games leave, so reuse can be measured on and off.
 *
 *   EVALS_REFS=<dir>        the library the host's `loadReferences()` returns (one card per .json file,
 *                           read as `packages/pipeline/scripts/gen.ts --refs` reads it). Read only: a
 *                           measured run never writes there, so every arm and repetition sees the same library.
 *   EVALS_REFS_SAVE=<dir>   where each game's own card is also written (how a library pass builds a library).
 *   PIPELINE_REFERENCES     the pipeline's switch ("0"/"off", "art" by default, "all"), passed through as it is.
 *
 * Unset, the host has no reference methods at all and a run is exactly what it was before.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PipelineHost, ReferenceCard } from "@gen/spec";
import type { SuiteContext, SuiteItem } from "../../suite";

type Env = Record<string, string | undefined>;

export const refsDir = (env: Env): string | undefined => (env.EVALS_REFS?.trim() ? path.resolve(env.EVALS_REFS) : undefined);

/** The folder a run writes its cards to; refuses the library folder itself, which must not change during a measured run. */
export function refsSaveDir(env: Env): string | undefined {
  const save = env.EVALS_REFS_SAVE?.trim() ? path.resolve(env.EVALS_REFS_SAVE) : undefined;
  const lib = refsDir(env);
  if (save && lib && save === lib) throw new Error("EVALS_REFS_SAVE must not be the EVALS_REFS folder: the library has to stay the same for every arm and repetition");
  return save;
}

/** The switch as the run used it, for the `references` flag. */
export const referencesFlag = (env: Env): string => env.PIPELINE_REFERENCES?.trim() || "default";

/** The cards of a folder, as gen.ts --refs reads them: every .json file in name order, parsed; a missing folder is an empty library. */
export async function loadCards(dir: string): Promise<ReferenceCard[]> {
  if (!existsSync(dir)) return [];
  const cards: ReferenceCard[] = [];
  for (const f of (await readdir(dir)).sort()) if (f.endsWith(".json")) cards.push(JSON.parse(await readFile(path.join(dir, f), "utf8")) as ReferenceCard);
  return cards;
}

/** Card ids of the library folder (sync: the runner hashes inputs before any item runs). */
export function libraryIds(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => String((JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { gameId?: unknown }).gameId ?? f));
}

/**
 * The text an item's input hash is made from. Unchanged when neither PIPELINE_REFERENCES nor EVALS_REFS is set
 * (so earlier results keep their hash); otherwise the switch and a hash of the library's card ids are added.
 */
export function itemInput(item: SuiteItem, env: Env): string {
  const dir = refsDir(env);
  if (!env.PIPELINE_REFERENCES?.trim() && !dir) return item.input;
  const lib = dir ? createHash("sha256").update(libraryIds(dir).join("\n")).digest("hex").slice(0, 16) : "none";
  return `${item.input}\nreferences=${referencesFlag(env)}\nlibrary=${lib}`;
}

/**
 * The reference methods of a host (host.ts). `stats.offered` becomes the number of cards handed to the pipeline
 * (it stays 0 when the pipeline never asks: PIPELINE_REFERENCES=0).
 */
export function refsHost(env: Env, stats: { offered: number } = { offered: 0 }): Pick<PipelineHost, "loadReferences" | "saveReference"> {
  const dir = refsDir(env);
  const save = refsSaveDir(env);
  return {
      ...(dir ? { loadReferences: async (): Promise<ReferenceCard[]> => {
        const cards = await loadCards(dir);
        stats.offered = Math.max(stats.offered, cards.length);
        return cards;
      } } : {}),
      // Present only for a library pass: the pipeline then embeds the game's concept as a server with a library would.
      // The pipeline never calls it, and it writes nothing if it ever does: the suite saves the card itself after
      // the game (saveCard), with a unique id and version 1, so the library gets exactly one card per game.
      ...(save ? { saveReference: async (_card: ReferenceCard): Promise<void> => {} } : {}),
  };
}

async function writeCard(dir: string, card: ReferenceCard): Promise<string> {
  await mkdir(dir, { recursive: true });
  const f = path.join(dir, `${card.gameId}.json`);
  await writeFile(f, JSON.stringify(card, null, 1) + "\n");
  return f;
}

/**
 * What a publish does with a game's card, as gen.ts does it: a unique game id, version 1 and the time; then
 * kept beside the raw record and, for a library pass, in EVALS_REFS_SAVE.
 */
export async function saveCard(ctx: Pick<SuiteContext, "env" | "now" | "saveRaw" | "subject">, item: SuiteItem, rep: number, ref: ReferenceCard): Promise<ReferenceCard> {
  const at = ctx.now();
  const card: ReferenceCard = { ...ref, gameId: `evals-${ctx.subject.id}-${item.id}-rep${rep}-${at.toString(36)}`, version: 1, at };
  await ctx.saveRaw(`${item.id}--rep${rep}.reference.json`, JSON.stringify(card, null, 1) + "\n");
  const save = refsSaveDir(ctx.env);
  if (save) await writeCard(save, card);
  return card;
}
