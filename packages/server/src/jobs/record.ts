import { referenceCheckNote, type BuildRecord, type EngineCrash, type JobCost, type JobFailure } from "@gen/spec";
import type { LibraryLoad } from "../references";
import type { Storage } from "../storage/types";

// A table item holds at most 400 KB.
export const RECORD_MAX_BYTES = 350_000;
const CRASHES_MAX = 8;

export interface StoredBuildRecord {
  v: 1;
  jobId: string;
  gameId?: string;
  outcome: "done" | "failed";
  at: string;
  seconds: number;
  cost?: JobCost;
  failure?: JobFailure;
  changes?: string[];
  pipeline?: BuildRecord;
  revision?: { n: number; outcome: string; counted?: boolean; superseded?: boolean };
  library?: LibraryLoad | { unread: string };
  dropped?: string[];
}

const strings = (x: unknown): string[] | undefined => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : undefined);

export function failureDetail(err: unknown): BuildRecord | undefined {
  const d = (err as { detail?: unknown } | null)?.detail;
  if (!d || typeof d !== "object") return undefined;
  const x = d as Record<string, unknown>;
  const rec: BuildRecord = {
    ...(strings(x.notes) ? { notes: strings(x.notes) } : {}),
    ...(strings(x.issues) ? { issues: strings(x.issues) } : {}),
    ...(x.ladder !== undefined ? { repair: { ladder: x.ladder } } : {}),
    ...(x.text !== undefined ? { text: x.text } : {}),
    ...(x.sections !== undefined ? { sections: x.sections } : {}),
    ...(x.spec !== undefined ? { spec: x.spec } : {}),
    ...(x.references && typeof x.references === "object" ? { references: x.references as BuildRecord["references"] } : {}),
    ...(crashes(x.crashes).length ? { crashes: crashes(x.crashes) } : {}),
  };
  return Object.keys(rec).length ? rec : undefined;
}

function crashes(x: unknown): EngineCrash[] {
  if (!Array.isArray(x)) return [];
  return x.filter((c): c is EngineCrash => !!c && typeof c.stage === "string" && typeof c.message === "string" && Array.isArray(c.frames)).slice(0, CRASHES_MAX);
}

export function crashLogLine(rec: Pick<StoredBuildRecord, "jobId" | "outcome" | "pipeline">): string | undefined {
  const all = crashes(rec.pipeline?.crashes);
  const c = all[0];
  if (!c) return undefined;
  const line = `[gen/server] job ${rec.jobId} engine fault (${rec.outcome}), ${all.length} ${all.length === 1 ? "crash" : "crashes"}; first in ${c.stage}${c.seed !== undefined ? ` (seed ${c.seed})` : ""}: ${c.message} ${c.frames.join(" < ")}`;
  return line.replace(/\s+/g, " ").trim().slice(0, 1500);
}

const size = (x: unknown) => Buffer.byteLength(JSON.stringify(x) ?? "", "utf8");

export function capRecord(rec: StoredBuildRecord, max = RECORD_MAX_BYTES): string {
  const r: StoredBuildRecord = { ...rec, ...(rec.pipeline ? { pipeline: { ...rec.pipeline } } : {}) };
  const keep = new Set(["v", "jobId", "gameId", "outcome", "at", "seconds", "dropped", "library"]);
  for (let json = JSON.stringify(r); Buffer.byteLength(json, "utf8") > max; json = JSON.stringify(r)) {
    const parts: { owner: Record<string, unknown>; key: string; name: string; bytes: number }[] = [];
    const p = r.pipeline as Record<string, unknown> | undefined;
    if (p) for (const [k, v] of Object.entries(p)) if (typeof v !== "string") parts.push({ owner: p, key: k, name: `pipeline.${k}`, bytes: size(v) });
    for (const [k, v] of Object.entries(r)) if (!keep.has(k) && k !== "pipeline" && typeof v !== "string") parts.push({ owner: r as unknown as Record<string, unknown>, key: k, name: k, bytes: size(v) });
    const big = parts.sort((a, b) => b.bytes - a.bytes)[0];
    if (!big) {
      if (!r.pipeline) break;
      r.dropped = [...(r.dropped ?? []), `pipeline (${size(r.pipeline)} bytes)`];
      delete r.pipeline;
      continue;
    }
    big.owner[big.key] = `dropped: ${big.bytes} bytes`;
    r.dropped = [...(r.dropped ?? []), `${big.name} (${big.bytes} bytes)`];
  }
  return JSON.stringify(r);
}

export function referenceLogLine(rec: Pick<StoredBuildRecord, "jobId" | "outcome" | "library" | "pipeline">): string {
  const lib = rec.library;
  const library = !lib ? "not asked for" : "unread" in lib ? `unread (${lib.unread})` : `published ${lib.published}, stored ${lib.stored}, handed over ${lib.cards}, written ${lib.written}, missing ${lib.missing}${lib.upgraded ? `, brought up to date ${lib.upgraded}` : ""}`;
  const check = rec.pipeline?.references ? referenceCheckNote(rec.pipeline.references).replace(/^references: /, "") : "no summary";
  return `[gen/server] job ${rec.jobId} references (${rec.outcome}): library ${library}; check: ${check}`;
}

export async function saveBuildRecord(storage: Storage, rec: StoredBuildRecord): Promise<void> {
  console.log(referenceLogLine(rec));
  const crash = crashLogLine(rec);
  if (crash) console.error(crash);
  try {
    const json = capRecord(rec);
    await storage.putBuildRecord(rec.jobId, json);
    console.log(`[gen/server] job ${rec.jobId}: build record kept (${Buffer.byteLength(json, "utf8")} bytes)`);
  } catch (err) {
    console.error(`[gen/server] job ${rec.jobId}: build record not kept`, err);
  }
}
