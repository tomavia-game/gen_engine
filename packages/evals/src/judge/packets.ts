import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { EvalRun, Judged, SuiteId } from "../record";
import { judged } from "../summary";
import { summariseSuite } from "../catalogue";
import { RUBRIC, rubricText } from "./rubric";

export interface PacketKey {
  suite: SuiteId;
  folders: Record<string, Record<string, { run: string; item: string; rep: number }>>;
}

export interface JudgeAnswer {
  scores: Record<string, Record<string, Record<string, number>>>;
  notes?: Record<string, string>;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashString = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

export interface PackOptions {
  suite: SuiteId;
  runs: EvalRun[];
  briefs: Record<string, string>;
  sampleFile: (sitePath: string) => string;
  references?: (item: string) => string[];
  outDir: string;
  seed?: number;
}

export async function pack(o: PackOptions): Promise<PacketKey> {
  const key: PacketKey = { suite: o.suite, folders: {} };
  const root = path.join(o.outDir, o.suite);
  await mkdir(root, { recursive: true });
  await writeFile(path.join(root, "rubric.md"), rubricText(o.suite));
  const byFolder = new Map<string, { run: string; item: string; rep: number; sample: string }[]>();
  for (const run of [...o.runs].sort((a, b) => a.id.localeCompare(b.id))) {
    for (const it of run.items) {
      const sample = it.samples?.[0];
      if (!sample) continue;
      const folder = `${it.item}-r${it.rep}`;
      (byFolder.get(folder) ?? byFolder.set(folder, []).get(folder)!).push({ run: run.id, item: it.item, rep: it.rep, sample });
    }
  }
  for (const [folder, entries] of [...byFolder].sort((a, b) => a[0].localeCompare(b[0]))) {
    const dir = path.join(root, folder);
    await mkdir(dir, { recursive: true });
    const rand = rng((o.seed ?? 1) ^ hashString(folder));
    const shuffled = [...entries];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    key.folders[folder] = {};
    for (const [i, e] of shuffled.entries()) {
      const letter = LETTERS[i]!;
      const src = o.sampleFile(e.sample);
      if (!existsSync(src)) continue;
      await copyFile(src, path.join(dir, `${letter}${path.extname(src)}`));
      key.folders[folder]![letter] = { run: e.run, item: e.item, rep: e.rep };
    }
    const refs = o.references?.(entries[0]!.item) ?? [];
    if (refs.length) await writeFile(path.join(dir, "refs.md"), `# Style references\n\nPictures of the same kind from the game's art library. Open them from the repository:\n\n${refs.map((r) => `- \`${r}\``).join("\n")}\n`);
    await writeFile(path.join(dir, "brief.md"), `# Brief\n\n${o.briefs[entries[0]!.item] ?? entries[0]!.item}\n`);
  }
  return key;
}

export function merge(runs: EvalRun[], key: PacketKey, answers: JudgeAnswer[]): { runs: EvalRun[]; ignored: string[] } {
  const criteria = new Set((RUBRIC[key.suite] ?? []).map((c) => c.id));
  const ignored: string[] = [];
  const scores = new Map<string, Map<string, number[]>>();
  for (const [j, a] of answers.entries()) {
    for (const [folder, byLetter] of Object.entries(a.scores ?? {})) {
      for (const [letter, byCriterion] of Object.entries(byLetter ?? {})) {
        const target = key.folders[folder]?.[letter];
        if (!target) {
          ignored.push(`judge ${j + 1}: ${folder}/${letter} is not in the packet`);
          continue;
        }
        const id = `${target.run}|${target.item}|${target.rep}`;
        for (const [c, v] of Object.entries(byCriterion ?? {})) {
          if (!criteria.has(c) || !Number.isInteger(v) || v < 1 || v > 5) {
            ignored.push(`judge ${j + 1}: ${folder}/${letter} ${c}=${String(v)} is not a score of the rubric`);
            continue;
          }
          const m = scores.get(id) ?? scores.set(id, new Map()).get(id)!;
          (m.get(c) ?? m.set(c, []).get(c)!).push(v);
        }
      }
    }
  }
  const out = runs.map((run) => {
    let touched = false;
    const items = run.items.map((it) => {
      const m = scores.get(`${run.id}|${it.item}|${it.rep}`);
      if (!m) return it;
      touched = true;
      const j: Record<string, Judged> = {};
      for (const c of [...m.keys()].sort()) j[c] = judged(m.get(c)!);
      return { ...it, judged: j };
    });
    if (!touched) return run;
    const judges = Math.max(...items.flatMap((i) => Object.values(i.judged ?? {}).map((x) => x.n)), 0);
    const note = `Judged columns: ${judges} blind judges per item at most, scores 1 to 5 on a written rubric; see each item for every score.`;
    return { ...run, items, summary: summariseSuite(run.suite, items), notes: [...run.notes.filter((n) => !n.startsWith("Judged columns:")), note] };
  });
  return { runs: out, ignored };
}

export async function readAnswers(files: string[]): Promise<JudgeAnswer[]> {
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(f, "utf8")) as JudgeAnswer));
}
