/**
 * The build record of a job (issue #47): how the game was made, or how far the build got before it
 * failed, so an operator can tell a ladder verdict from a crash or a timeout and see why places were
 * cut. One JSON document per job, finished or failed.
 *
 * Operator-only data: it holds the game as written (the authored sections) and the verify report.
 * It is stored with the job records (Storage.putBuildRecord: local `db/builds/<jobId>.json`, a
 * DynamoDB item `build#<jobId>` on AWS), never in the bucket or under /api/files, which serve every
 * key they hold. It never holds a key: nothing from the environment is copied into it.
 *
 * Saving it never fails a job: every error is logged and swallowed.
 */
import { referenceCheckNote, type BuildRecord, type EngineCrash, type JobCost, type JobFailure } from "@gen/spec";
import type { LibraryLoad } from "../references";
import type { Storage } from "../storage/types";

/** Under DynamoDB's 400 KB item limit, with room for the key and the other attributes. */
export const RECORD_MAX_BYTES = 350_000;
const CRASHES_MAX = 8;

export interface StoredBuildRecord {
  v: 1;
  jobId: string;
  gameId?: string;
  outcome: "done" | "failed";
  /** ISO time the record was written. */
  at: string;
  seconds: number;
  cost?: JobCost;
  failure?: JobFailure;
  /** What the creator was told the build changed (Job.changes). */
  changes?: string[];
  /** The pipeline's record: from PipelineOutput.record, or from a failed run's error detail. */
  pipeline?: BuildRecord;
  /** A revision job: which edit of the game it was and how it ended (the detail is in pipeline.revision). */
  revision?: { n: number; outcome: string; counted?: boolean; superseded?: boolean };
  /**
   * The reference library as this job's host saw it (references.ts LibraryLoad: cards stored, handed
   * over, written by this job, published games still without one), or `unread` with an error's class
   * name. Absent when the pipeline never asked. What the check then did with the cards is
   * `pipeline.references`.
   */
  library?: LibraryLoad | { unread: string };
  /** The parts left out to keep the record under RECORD_MAX_BYTES, largest first, with their size. */
  dropped?: string[];
}

const strings = (x: unknown): string[] | undefined => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : undefined);

/**
 * What a failed run's error carries (PipelineError.detail, set by pipeline run.ts and stages/repair.ts:
 * notes, text, sections, spec, ladder, issues), read without trusting its shape. Undefined when it carries nothing.
 */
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

/**
 * The record as JSON of at most `max` bytes: while it is too large, the largest part of the pipeline's
 * record (else of the record) is replaced by a note of its size. The game as written goes first in a
 * huge record, the notes and the ladder stay, and the identity fields are never dropped.
 */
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
      // Nothing left to drop but the pipeline itself.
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

/**
 * One line per job for the worker's log, so a log request can count on the live stack what the
 * reference library did: what the host's load found and what the check made of it. Ids, counts and
 * class names only.
 */
export function referenceLogLine(rec: Pick<StoredBuildRecord, "jobId" | "outcome" | "library" | "pipeline">): string {
  const lib = rec.library;
  const library = !lib ? "not asked for" : "unread" in lib ? `unread (${lib.unread})` : `published ${lib.published}, stored ${lib.stored}, handed over ${lib.cards}, written ${lib.written}, missing ${lib.missing}${lib.upgraded ? `, brought up to date ${lib.upgraded}` : ""}`;
  const check = rec.pipeline?.references ? referenceCheckNote(rec.pipeline.references).replace(/^references: /, "") : "no summary";
  return `[gen/server] job ${rec.jobId} references (${rec.outcome}): library ${library}; check: ${check}`;
}

/** Stores the record; logs and carries on when it cannot. */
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
