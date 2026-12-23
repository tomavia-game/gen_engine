import type { AssetManifest, GameBundle, GameSpec, ResolvedAssets } from "@gen/spec";
import { referencedAssets, resolveAssetsOffline } from "../assets/offline";
import { applyToSpec } from "../assets/resolve";
import { resolveStateSlots } from "../assets/states";
import { reverify, reverifyStatic, type ReverifyResult } from "../rebalance";
import { assetsHash, assetsPath, builtPath, reportPath, setDir, SetError, variantGameId, variantInput, type BuildReport, type BuildRow, type BuiltVariant, type ReadRepo, type VariantSet } from "./set";

export interface BuildDeps {
  read: ReadRepo;
  write(path: string, text: string): void;
  remove(path: string): void;
  list(dir: string): string[];
  manifest: AssetManifest;
  env: Record<string, string | undefined>;
  verify?: (bundle: GameBundle, env: Record<string, string | undefined>) => Promise<ReverifyResult>;
  log?(line: string): void;
}

export interface BuildOptions {
  only?: string[];
  check?: boolean;
  unjudged?: boolean;
}

export const UNJUDGED = "human.unproven";

const unjudged = (res: ReverifyResult): boolean => !!res.ok && res.bundle?.human?.verdict === "unproven";

export function withArt(spec: GameSpec, manifest: AssetManifest): { spec: GameSpec; assets: ResolvedAssets } {
  const offline = resolveAssetsOffline(spec, manifest, "");
  resolveStateSlots(spec, manifest, offline.slots);
  const assets: ResolvedAssets = { base: "", slots: offline.slots, assets: referencedAssets(manifest, offline.slots) };
  return { spec: applyToSpec(spec, assets), assets };
}

export async function buildSet(set: VariantSet, deps: BuildDeps, opts: BuildOptions = {}): Promise<BuildReport> {
  const say = deps.log ?? (() => undefined);
  const verify = deps.verify ?? ((bundle, env) => reverify(bundle, env));
  const want = opts.only?.length ? new Set(opts.only) : null;
  const unknown = [...(want ?? [])].filter((k) => !set.variants.some((v) => v.key === k));
  if (unknown.length) throw new SetError([`set ${set.id} has no variant ${unknown.join(", ")}`]);
  const rows: BuildRow[] = [];
  for (const v of set.variants) {
    if (want && !want.has(v.key)) continue;
    const row = { key: v.key, label: v.label, gameId: variantGameId(set.id, v.key) };
    const t0 = Date.now();
    const seconds = () => Math.round((Date.now() - t0) / 1000);
    const drop = () => void (opts.check || deps.remove(builtPath(set.id, v.key)));
    try {
      const input = variantInput(set, v.key, deps.read);
      const art = input.assets ? { spec: input.spec, assets: { ...input.assets, base: "" } } : withArt(input.spec, deps.manifest);
      if (opts.check) {
        const { errors, known, repaired } = await reverifyStatic(art.spec);
        const passed = [`static checks pass${repaired ? " after the code repairs a stored game gets" : ""}; the bots have not played it`, ...(known.length ? [`conditions of the stored game that stay as published: ${[...new Set(known.map((i) => i.code))].join(", ")}`] : [])];
        rows.push({ ...row, outcome: errors.length ? "not_proved" : "static_ok", seconds: seconds(), ...(errors.length ? { codes: [...new Set(errors.map((i) => i.code))].slice(0, 8) } : {}), notes: errors.length ? errors.slice(0, 6).map((i) => `${i.code} ${i.path}: ${i.message.slice(0, 160)}`) : passed });
        say(`${set.id} ${v.key}: ${errors.length ? "static checks fail" : "static checks pass"}`);
        continue;
      }
      const source: GameBundle = { spec: art.spec, assets: art.assets, balance: input.balance ?? {} };
      let res = await verify(source, deps.env);
      if (unjudged(res) && !opts.unjudged) {
        say(`${set.id} ${v.key}: the test player ran out of clock (${seconds()} s); playing it once more`);
        res = await verify(source, deps.env);
      }
      if (unjudged(res) && !opts.unjudged) {
        drop();
        rows.push({ ...row, outcome: "not_proved", seconds: seconds(), codes: [UNJUDGED], notes: ["The bots finished it, but the test player did not finish judging it, twice. Its clock is wall time and a busy machine cuts it: build this variant again when nothing else runs, or pass --unjudged to accept it as it is.", ...(res.bundle?.human?.line ? [res.bundle.human.line] : [])] });
        say(`${set.id} ${v.key}: NOT JUDGED by the test player (${seconds()} s)`);
        continue;
      }
      if (!res.ok || !res.bundle) {
        drop();
        rows.push({ ...row, outcome: "not_proved", seconds: seconds(), ...(res.codes?.length ? { codes: res.codes } : {}), notes: res.notes.slice(0, 8) });
        say(`${set.id} ${v.key}: NOT PROVED ${(res.codes ?? []).join(", ")} (${seconds()} s)`);
        continue;
      }
      const hash = assetsHash(res.bundle.assets);
      if (deps.read(assetsPath(set.id, hash)) === null) deps.write(assetsPath(set.id, hash), JSON.stringify(res.bundle.assets));
      const notes = [...(res.repaired ?? []).map((r) => `repair: ${r}`), ...res.notes].slice(0, 12);
      const built: BuiltVariant = {
        v: 1, set: set.id, key: v.key, gameId: row.gameId, input: input.hash,
        proved: { sim: res.bundle.spec.meta.sim ?? 1, gen: res.bundle.spec.meta.gen ?? 1, seconds: seconds(), notes },
        spec: res.bundle.spec, balance: res.bundle.balance, ...(res.bundle.human ? { human: res.bundle.human } : {}), assets: hash,
      };
      deps.write(builtPath(set.id, v.key), JSON.stringify(built));
      rows.push({ ...row, outcome: "proved", seconds: seconds(), notes });
      say(`${set.id} ${v.key}: proved (${seconds()} s) ${row.gameId}${res.bundle.human ? `, test player: ${res.bundle.human.verdict}` : ""}`);
    } catch (err) {
      if (!(err instanceof SetError)) throw err;
      drop();
      rows.push({ ...row, outcome: "invalid", seconds: seconds(), notes: err.issues });
      say(`${set.id} ${v.key}: INVALID ${err.message.slice(0, 300)}`);
    }
  }
  if (opts.check) return { v: 1, set: set.id, rows };
  const report = mergeReport(set, deps.read(reportPath(set.id)), rows);
  deps.write(reportPath(set.id), `${JSON.stringify(report, null, 2)}\n`);
  sweep(set, deps);
  return report;
}

function mergeReport(set: VariantSet, previous: string | null, rows: BuildRow[]): BuildReport {
  let old: BuildRow[] = [];
  try {
    const parsed = previous ? (JSON.parse(previous) as BuildReport) : null;
    if (parsed?.v === 1 && Array.isArray(parsed.rows)) old = parsed.rows;
  } catch {
    old = [];
  }
  const fresh = new Map(rows.map((r) => [r.key, r]));
  const out = set.variants.map((v) => fresh.get(v.key) ?? old.find((r) => r.key === v.key)).filter((r): r is BuildRow => !!r);
  return { v: 1, set: set.id, rows: out };
}

function sweep(set: VariantSet, deps: BuildDeps): void {
  const dir = `${setDir(set.id)}/built`;
  const files = deps.list(dir);
  const keys = new Set(set.variants.map((v) => v.key));
  const used = new Set<string>();
  for (const f of files) {
    const m = /^([A-Z][0-9]?)\.json$/.exec(f);
    if (!m) continue;
    if (!keys.has(m[1]!)) {
      deps.remove(`${dir}/${f}`);
      continue;
    }
    try {
      used.add((JSON.parse(deps.read(`${dir}/${f}`) ?? "{}") as { assets?: string }).assets ?? "");
    } catch {
      continue;
    }
  }
  for (const f of files) {
    const m = /^assets\.([a-f0-9]{12})\.json$/.exec(f);
    if (m && !used.has(m[1]!)) deps.remove(`${dir}/${f}`);
  }
}
