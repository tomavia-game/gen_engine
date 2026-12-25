import { parseGameSummary, parseGameTraces, type BriefIndex, type GameBrief } from "@gen/spec";
import type { ExportFs } from "../aggregate/export";
import { stableJson } from "../aggregate/util";
import { buildBriefIndex } from "./across";
import { buildBrief } from "./brief";
import type { BriefCatalog } from "./catalog";
import { briefIndexMarkdown, briefMarkdown } from "./markdown";

export interface WrittenBrief {
  brief: GameBrief;
  markdown: string;
}

export interface WriteBriefsOptions {
  fs: ExportFs;
  dir: string;
  site?: string;
  catalog: (game: string, version: number) => Promise<BriefCatalog | null>;
}

export interface WrittenBriefs {
  wrote: string[];
  briefs: Map<string, WrittenBrief>;
  index: BriefIndex;
}

const GAME_FILE = /^([A-Za-z0-9_-]{1,48})\.json$/;

async function readJson(fs: ExportFs, path: string): Promise<unknown> {
  const text = await fs.read(path);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function readBriefs(opts: WriteBriefsOptions): Promise<Map<string, WrittenBrief>> {
  const { fs, dir } = opts;
  const out = new Map<string, WrittenBrief>();
  const games = (await fs.list(`${dir}/traces`)).flatMap((f) => GAME_FILE.exec(f)?.[1] ?? []).sort();
  for (const game of games) {
    const traces = parseGameTraces(await readJson(fs, `${dir}/traces/${game}.json`));
    if (!traces || traces.game !== game) continue;
    const summary = parseGameSummary(await readJson(fs, `${dir}/games/${game}.json`));
    const brief = buildBrief({ traces, summary, catalog: await opts.catalog(game, traces.version) });
    out.set(game, { brief, markdown: briefMarkdown(brief, opts.site ? { site: opts.site } : {}) });
  }
  return out;
}

export async function writeBriefs(opts: WriteBriefsOptions): Promise<WrittenBriefs> {
  const { fs, dir } = opts;
  const all = await readBriefs(opts);
  const briefs = new Map([...all].filter(([, b]) => b.brief.findings.length > 0));
  const index = buildBriefIndex([...all.values()].map((b) => b.brief));
  const files = new Map<string, string>();
  for (const [game, b] of briefs) {
    files.set(`${dir}/briefs/${game}.json`, stableJson(b.brief));
    files.set(`${dir}/briefs/${game}.md`, b.markdown);
  }
  files.set(`${dir}/briefs/index.json`, stableJson(index));
  files.set(`${dir}/BRIEFS.md`, briefIndexMarkdown(index));
  for (const f of await fs.list(`${dir}/briefs`)) {
    const path = `${dir}/briefs/${f}`;
    if (/\.(json|md)$/.test(f) && !files.has(path)) await fs.remove(path);
  }
  for (const [path, text] of files) if ((await fs.read(path)) !== text) await fs.write(path, text);
  return { wrote: [...files.keys()], briefs, index };
}
