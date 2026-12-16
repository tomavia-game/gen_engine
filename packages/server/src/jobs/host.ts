import type { GameBundle, JobCost, PipelineHost, ProgressUpdate, ReferenceCard, Shot, StageId } from "@gen/spec";
import type { ServerDeps } from "../deps";
import { recordSpend } from "../guards";
import { jobEnv } from "../models";
import { assetKey, draftKeys } from "../keys";
import { IMMUTABLE, type StoredJob } from "../storage/types";
import { sleep } from "../util";
import { loadReferenceCards, type LibraryLoad } from "../references";
import { readPlayData } from "../playData";

export const ZERO_COST: JobCost = { usd: 0, tokensIn: 0, tokensOut: 0, images: 0 };

export function addCost(a: JobCost | undefined, b: JobCost | undefined): JobCost {
  const x = a ?? ZERO_COST;
  const y = b ?? ZERO_COST;
  return { usd: x.usd + y.usd, tokensIn: x.tokensIn + y.tokensIn, tokensOut: x.tokensOut + y.tokensOut, images: x.images + y.images };
}

/** Writes the draft bundle and its resolved assets; returns their keys. */
export async function writeDraft(deps: ServerDeps, gameId: string, bundle: GameBundle) {
  const bytes = new TextEncoder().encode(JSON.stringify(bundle));
  const keys = draftKeys(gameId, bytes);
  const json = { contentType: "application/json", cacheControl: IMMUTABLE };
  await deps.storage.putFile(keys.bundle, bytes, json);
  await deps.storage.putFile(keys.assets, new TextEncoder().encode(JSON.stringify(bundle.assets)), json);
  return keys;
}

/**
 * How much longer requestShots waits, given how long ago it asked: shotsWaitMs for any sign of the
 * client, and once the client has said it started rendering, up to shotsSlowWaitMs (never less than
 * the short wait). Zero or less ends the wait. Pure, so the rule is tested without a clock.
 */
export function shotsWaitLeft(config: { shotsWaitMs: number; shotsSlowWaitMs: number }, started: boolean, elapsedMs: number): number {
  return (started ? Math.max(config.shotsWaitMs, config.shotsSlowWaitMs) : config.shotsWaitMs) - elapsedMs;
}

/**
 * PipelineHost for one job. Holds the job in memory and is its only writer
 * while the pipeline runs, so writes are plain puts serialised through a queue.
 *
 * Cost contract assumed here: ProgressUpdate.cost and PipelineOutput.cost are
 * the pipeline's cumulative cost so far (intake excluded). The job's cost is
 * intake cost plus that; the daily spend counter receives the deltas.
 */
export class JobHost implements PipelineHost {
  readonly env: Record<string, string | undefined>;
  readonly cdnBase: string;
  private queue: Promise<unknown> = Promise.resolve();
  private stageStart = new Map<StageId, number>();
  /** What a stage had already taken, in earlier invocations of the same job, when this one first ran it. */
  private readonly stageEarlier = new Map<string, number>();
  private pipelineCost: JobCost = ZERO_COST;
  private intakeCost: JobCost;

  constructor(
    private deps: ServerDeps,
    public job: StoredJob,
    private gameId: string,
  ) {
    // From the stored job, so the worker Lambda runs the plan and build on the job's own choice.
    this.env = jobEnv(deps.config, job.model);
    this.cdnBase = deps.storage.libraryBase();
    this.intakeCost = job.cost ?? ZERO_COST;
  }

  /**
   * Revision jobs set this: progress is written only while the stored job is still running,
   * so a job declared dead (revise/end.ts) is never turned back to running by a slow worker.
   */
  onlyWhileRunning = false;

  /** Applies a change to the in-memory job and persists it, in order. */
  update(mutate: (job: StoredJob) => void): Promise<void> {
    const run = async () => {
      mutate(this.job);
      this.job.updatedAt = Date.now();
      await this.deps.storage.putJob(this.job, this.onlyWhileRunning ? { ifStatus: "running" } : undefined);
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  loadLibrary() {
    return this.deps.storage.loadLibrary();
  }

  private references?: Promise<ReferenceCard[]>;

  /**
   * The reference cards of published games, loaded once per job (the names list and the reference
   * check both ask); a storage failure is logged and thrown: the run goes on without references and says so (ReuseNote.library).
   */
  /**
   * What this job's load of the library found (references.ts LibraryLoad), or why it could not be
   * read (an error's class name, never its message). Unset while the pipeline has not asked.
   */
  library?: LibraryLoad | { unread: string };
  /**
   * The library's upkeep this job's load started (references.ts upgradeCards), going on beside the
   * run. Never rejects. The job waits for it, with a limit, before it writes its build record:
   * a worker may be frozen once its handler returns.
   */
  libraryUpkeep?: Promise<void>;

  /**
   * One line when the upkeep ends, with the job's id so one log request for the job finds it. A plan's
   * invocation reads the library and writes no build record: this line is the only trace of its upkeep.
   */
  private logUpkeep(): void {
    const n = this.library && !("unread" in this.library) ? (this.library.upgraded ?? 0) : 0;
    console.log(`[gen/server] job ${this.job.id} references upkeep: ${n} older ${n === 1 ? "card" : "cards"} brought up to date`);
  }

  /** Waits for the load and the upkeep, at most `ms` together; whatever is not done by then is tried again by a later job. */
  async upkeepDone(ms = 20_000): Promise<void> {
    if (!this.references) return;
    // The load itself first (it writes cards for games that have none, and only when it returns is the
    // upkeep known), then the upkeep it started: a build that fails within seconds must not end its
    // invocation under either. One limit for both.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));
    const work = this.references.then(() => this.libraryUpkeep, () => undefined);
    await Promise.race([work, limit]);
    if (timer) clearTimeout(timer);
  }

  loadReferences(): Promise<ReferenceCard[]> {
    return (this.references ??= loadReferenceCards(this.deps, this.env, { stats: (s) => (this.library = s), upkeep: (work) => (this.libraryUpkeep = work.then(() => this.logUpkeep())) }).catch((err) => {
      this.library = { unread: /^[A-Za-z][A-Za-z0-9]{0,59}$/.test(String((err as Error)?.name)) ? (err as Error).name : "error" };
      console.error(`[gen/server] job ${this.job.id}: reference cards failed to load`, err);
      // Thrown on, not turned into an empty list: the pipeline goes on without references either way,
      // but only a thrown error lets it write "the library could not be read" in the job's record.
      throw err;
    }));
  }

  /**
   * The live play data (playData.ts): the export's private copy, at most ten minutes stale;
   * null on any failure. Whether the pipeline uses it is its own switch (PIPELINE_TELEMETRY=0).
   */
  playData() {
    return readPlayData(this.deps.storage);
  }

  async putAsset(gameId: string, name: string, bytes: Uint8Array, contentType: string): Promise<string> {
    const key = assetKey(gameId, name, bytes, contentType);
    await this.deps.storage.putFile(key, bytes, { contentType, cacheControl: IMMUTABLE });
    return this.deps.storage.publicUrl(key);
  }

  /** Records cumulative pipeline cost, charging only the increase to today's spend. */
  async setPipelineCost(cost: JobCost): Promise<void> {
    const delta = cost.usd - this.pipelineCost.usd;
    this.pipelineCost = cost;
    if (delta > 0) await recordSpend(this.deps.storage, delta);
  }

  get totalCost(): JobCost {
    return addCost(this.intakeCost, this.pipelineCost);
  }

  async progress(u: ProgressUpdate): Promise<void> {
    if (u.cost) await this.setPipelineCost(u.cost);
    const now = Date.now();
    if (u.status === "running" && !this.stageStart.has(u.stage)) this.stageStart.set(u.stage, now);
    await this.update((job) => {
      const stage = job.stages.find((s) => s.id === u.stage);
      if (stage) {
        stage.status = u.status;
        if (u.note !== undefined) stage.note = u.note;
        const started = this.stageStart.get(u.stage);
        // A stage an earlier invocation already worked on (the plan was written before the review, then the build
        // passes through "brief" again in milliseconds) keeps that time: this invocation's share is added (#236).
        if (u.status === "running" && !this.stageEarlier.has(u.stage)) this.stageEarlier.set(u.stage, stage.ms ?? 0);
        if ((u.status === "done" || u.status === "failed") && started !== undefined) stage.ms = (this.stageEarlier.get(u.stage) ?? 0) + now - started;
      }
      job.pct = Math.max(job.pct, Math.min(100, Math.max(0, Math.round(u.pct))));
      if (u.reveal) job.reveal = { ...job.reveal, ...u.reveal };
      job.cost = this.totalCost;
    });
  }

  async requestShots(bundle: GameBundle): Promise<Shot[] | null> {
    const { storage, config } = this.deps;
    const keys = await writeDraft(this.deps, this.gameId, bundle);
    await storage.deleteShots(this.job.id);
    await this.update((job) => {
      job.status = "needs_shots";
      job.draftBundleUrl = storage.publicUrl(keys.bundle);
    });
    let shots: Shot[] | null = null;
    // shotsWaitMs for any sign of the client; once it has said it started rendering (the
    // started mark), up to shotsSlowWaitMs from now for its screenshots. Seen once, the mark
    // counts for the rest of the wait.
    const asked = Date.now();
    let started = false;
    for (;;) {
      shots = await storage.getShots(this.job.id);
      // Any answer ends the wait, including an empty list (the client could not render).
      if (shots) break;
      started ||= await storage.getShotsStarted(this.job.id);
      const left = shotsWaitLeft(config, started, Date.now() - asked);
      if (left <= 0) break;
      await sleep(Math.min(config.shotsPollMs, left));
    }
    await this.update((job) => {
      // Only from needs_shots: the pipeline may have stopped waiting and finished the job meanwhile.
      if (job.status === "needs_shots") job.status = "running";
      delete job.draftBundleUrl;
    });
    await storage.deleteShots(this.job.id);
    return shots && shots.length > 0 ? shots : null;
  }

  /** Waits for queued writes. */
  flush(): Promise<unknown> {
    return this.queue;
  }
}
