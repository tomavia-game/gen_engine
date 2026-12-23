import type { GameBundle, ReferenceCard } from "@gen/spec";
import type { ServerDeps } from "./deps";
import { updateGame } from "./games";
import { versionKeys } from "./keys";
import { readPlayData } from "./playData";
import { PublishError, publishVersion } from "./publish";

export interface RepublishOutcome {
  id: string;
  title: string;
  outcome: "would_republish" | "would_repair" | "republished" | "unchanged" | "not_proved" | "skipped";
  simChanged?: string[];
  repairs?: string[];
  conditions?: string[];
  version?: number;
  note: string;
  notes: string[];
  codes?: string[];
  seconds?: number;
}

function comparable(bundle: GameBundle): string {
  const human = bundle.human ? { ...(bundle.human as unknown as Record<string, unknown>) } : undefined;
  if (human) delete human.ms;
  return JSON.stringify({ ...bundle, ...(human ? { human } : {}) });
}

async function rebuiltCard(deps: Pick<ServerDeps, "storage" | "pipeline">, id: string, bundle: GameBundle, env: Record<string, string | undefined>): Promise<{ reference?: ReferenceCard }> {
  try {
    if (!deps.pipeline.buildReference) return {};
    const stored = await deps.storage.getReference(id);
    return { reference: await deps.pipeline.buildReference(bundle, env, stored ?? undefined) };
  } catch (err) {
    console.error(`[gen/server] game ${id}: could not rebuild its reference card`, err);
    return {};
  }
}

export const CONDITION_NOTE = /^Known conditions of this game\b|^The code repairs of the newer checks were not kept\b/;

export const REPAIRS_NOT_KEPT = "the code repairs of the newer checks were not kept (the playtest failed with them)";

export const REPUBLISH_ALL_LIMIT = 200;

export async function republishGames(deps: Pick<ServerDeps, "storage" | "pipeline">, ids: string[] | "all", opts: { apply: boolean; env?: Record<string, string | undefined>; mark?: boolean; sim?: "current"; leftOut?: (variants: number) => void }): Promise<RepublishOutcome[]> {
  const { storage, pipeline } = deps;
  if (opts.sim && ids === "all") throw new Error('sim "current" goes with named games, never with "all"');
  if (ids === "all") {
    const listed = await storage.listPublishedGames(REPUBLISH_ALL_LIMIT);
    const own = listed.filter((g) => !g.variant);
    if (own.length < listed.length) opts.leftOut?.(listed.length - own.length);
    ids = own.map((g) => g.id);
  }
  const out: RepublishOutcome[] = [];
  for (const id of ids) {
    const row: { id: string; title: string; notes: string[]; version?: number } = { id, title: "", notes: [] };
    try {
      const game = await storage.getGame(id);
      if (!game) {
        out.push({ ...row, outcome: "skipped", note: "no such game" });
        continue;
      }
      row.title = game.title;
      row.version = game.version;
      if (!pipeline.reverify) {
        out.push({ ...row, outcome: "skipped", note: "this pipeline cannot re-verify a stored game" });
        continue;
      }
      const bytes = (game.published && game.version > 0 ? await storage.getFile(versionKeys(id, game.version).bundle) : null) ?? (await storage.getFile(game.draftKey));
      if (!bytes) {
        out.push({ ...row, outcome: "skipped", note: "its bundle is missing" });
        continue;
      }
      const before = new TextDecoder().decode(bytes);
      const t0 = Date.now();
      const res = await pipeline.reverify(JSON.parse(before) as GameBundle, opts.env ?? {}, { playData: () => readPlayData(storage) }, opts.sim ? { sim: opts.sim } : undefined);
      const r = res as { conditions?: unknown; repairsNotKept?: unknown };
      const structured = Array.isArray(r.conditions) || typeof r.repairsNotKept === "boolean";
      const codesGiven = Array.isArray(r.conditions) ? r.conditions.filter((c): c is string => typeof c === "string" && !!c.trim()).map((c) => c.trim().slice(0, 80)) : [];
      const sentences = res.notes.filter((n) => CONDITION_NOTE.test(n));
      const conditional = structured
        ? [...(codesGiven.length ? [`known conditions: ${codesGiven.join(", ")}`] : []), ...(r.repairsNotKept === true ? [REPAIRS_NOT_KEPT] : [])]
        : sentences.map((n) => n.replace(/\s+/g, " ").trim().slice(0, 300));
      row.notes = [...sentences, ...res.notes.filter((n) => !CONDITION_NOTE.test(n))].slice(0, Math.max(12, sentences.length));
      if (res.ok && conditional.length) (row as { conditions?: string[] }).conditions = conditional;
      const codes = Array.isArray(res.codes) ? res.codes.filter((c): c is string => typeof c === "string" && /^[a-z][a-z0-9_.]{0,60}$/.test(c)).slice(0, 8) : [];
      if (!res.ok && codes.length) (row as { codes?: string[] }).codes = codes;
      (row as { seconds?: number }).seconds = Math.round((Date.now() - t0) / 1000);
      if (!res.ok || !res.bundle) {
        out.push({ ...row, outcome: "not_proved", note: "verification did not prove the game on this build; nothing was changed" });
        continue;
      }
      const simChanged = Array.isArray(res.simChanged) ? res.simChanged.filter((l): l is string => typeof l === "string" && !!l.trim()).map((l) => l.trim().slice(0, 200)).slice(0, 4) : [];
      if (simChanged.length) (row as { simChanged?: string[] }).simChanged = simChanged;
      const repairs = Array.isArray(res.repaired) ? res.repaired.filter((r): r is string => typeof r === "string").map((r) => r.replace(/\s+/g, " ").trim().slice(0, 200)).filter(Boolean).slice(0, 12) : [];
      if (repairs.length) (row as { repairs?: string[] }).repairs = repairs;
      if (comparable(res.bundle) === comparable(JSON.parse(before) as GameBundle)) {
        out.push({ ...row, outcome: "unchanged", note: "the game is already what this build would publish" });
        continue;
      }
      if (!opts.apply) {
        out.push({ ...row, outcome: repairs.length ? "would_repair" : "would_republish", note: repairs.length ? "passes after a code repair of the stored game; nothing was published" : "dry run" });
        continue;
      }
      const pub = await publishVersion(deps, { gameId: id, bundle: res.bundle, reason: "rebalanced", expectedVersion: game.version, ...(await rebuiltCard(deps, id, res.bundle, opts.env ?? {})) });
      out.push({ ...row, outcome: "republished", note: `${pub.draft ? "its private draft was replaced (the game is not published)" : `version ${pub.version}`}${repairs.length ? ", after a code repair" : ""}` });
    } catch (err) {
      const stale = err instanceof PublishError && err.code === "stale";
      out.push({ ...row, outcome: "skipped", note: stale ? "the game changed while it was being verified; run the request again" : String((err as Error).message).slice(0, 160) });
    }
  }
  if (opts.mark && !opts.apply) {
    const VERDICT = { unchanged: "passes", would_republish: "new_numbers", would_repair: "repair", not_proved: "fails" } as const;
    for (const row of out) {
      const verdict = VERDICT[row.outcome as keyof typeof VERDICT];
      if (!verdict) continue;
      try {
        const checked = row.version;
        await updateGame(deps, row.id, (g) => (g.version !== checked ? null : { ...g, check: { version: g.version, at: Date.now(), verdict, ...(verdict === "fails" && row.codes?.length ? { codes: row.codes } : {}) } }));
      } catch (err) {
        console.error(`[gen/server] game ${row.id}: could not record its check`, err);
      }
    }
  }
  return out;
}
