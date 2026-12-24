import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PipelineHost, ReferenceCard } from "@gen/spec";
import type { SuiteContext, SuiteItem } from "../../suite";

type Env = Record<string, string | undefined>;

export const refsDir = (env: Env): string | undefined => (env.EVALS_REFS?.trim() ? path.resolve(env.EVALS_REFS) : undefined);

export function refsSaveDir(env: Env): string | undefined {
  const save = env.EVALS_REFS_SAVE?.trim() ? path.resolve(env.EVALS_REFS_SAVE) : undefined;
  const lib = refsDir(env);
  if (save && lib && save === lib) throw new Error("EVALS_REFS_SAVE must not be the EVALS_REFS folder: the library has to stay the same for every arm and repetition");
  return save;
}

export const referencesFlag = (env: Env): string => env.PIPELINE_REFERENCES?.trim() || "default";

export async function loadCards(dir: string): Promise<ReferenceCard[]> {
  if (!existsSync(dir)) return [];
  const cards: ReferenceCard[] = [];
  for (const f of (await readdir(dir)).sort()) if (f.endsWith(".json")) cards.push(JSON.parse(await readFile(path.join(dir, f), "utf8")) as ReferenceCard);
  return cards;
}

export function libraryIds(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => String((JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { gameId?: unknown }).gameId ?? f));
}

export function itemInput(item: SuiteItem, env: Env): string {
  const dir = refsDir(env);
  if (!env.PIPELINE_REFERENCES?.trim() && !dir) return item.input;
  const lib = dir ? createHash("sha256").update(libraryIds(dir).join("\n")).digest("hex").slice(0, 16) : "none";
  return `${item.input}\nreferences=${referencesFlag(env)}\nlibrary=${lib}`;
}

export function refsHost(env: Env, stats: { offered: number } = { offered: 0 }): Pick<PipelineHost, "loadReferences" | "saveReference"> {
  const dir = refsDir(env);
  const save = refsSaveDir(env);
  return {
      ...(dir ? { loadReferences: async (): Promise<ReferenceCard[]> => {
        const cards = await loadCards(dir);
        stats.offered = Math.max(stats.offered, cards.length);
        return cards;
      } } : {}),
      ...(save ? { saveReference: async (_card: ReferenceCard): Promise<void> => {} } : {}),
  };
}

async function writeCard(dir: string, card: ReferenceCard): Promise<string> {
  await mkdir(dir, { recursive: true });
  const f = path.join(dir, `${card.gameId}.json`);
  await writeFile(f, JSON.stringify(card, null, 1) + "\n");
  return f;
}

export async function saveCard(ctx: Pick<SuiteContext, "env" | "now" | "saveRaw" | "subject">, item: SuiteItem, rep: number, ref: ReferenceCard): Promise<ReferenceCard> {
  const at = ctx.now();
  const card: ReferenceCard = { ...ref, gameId: `evals-${ctx.subject.id}-${item.id}-rep${rep}-${at.toString(36)}`, version: 1, at };
  await ctx.saveRaw(`${item.id}--rep${rep}.reference.json`, JSON.stringify(card, null, 1) + "\n");
  const save = refsSaveDir(ctx.env);
  if (save) await writeCard(save, card);
  return card;
}
