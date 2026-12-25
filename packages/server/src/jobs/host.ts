import type { GameBundle, JobCost, PipelineHost, ProgressUpdate, ReferenceCard, Shot, StageId } from "@gen/spec";
import type { ServerDeps } from "../deps";
import { recordSpend } from "../guards";
import { jobEnv } from "../models";
import { assetKey, draftKeys } from "../keys";
import { IMMUTABLE, type StoredJob } from "../storage/types";
import { sleep } from "../util";
import { loadReferenceCards, type LibraryLoad } from "../references";
import { readPlayData } from "../playData";
import { readRecentGames } from "../recentGames";

export const ZERO_COST: JobCost = { usd: 0, tokensIn: 0, tokensOut: 0, images: 0 };

export function addCost(a: JobCost | undefined, b: JobCost | undefined): JobCost {
  const x = a ?? ZERO_COST;
  const y = b ?? ZERO_COST;
  return { usd: x.usd + y.usd, tokensIn: x.tokensIn + y.tokensIn, tokensOut: x.tokensOut + y.tokensOut, images: x.images + y.images };
}

export async function writeDraft(deps: ServerDeps, gameId: string, bundle: GameBundle) {
  const bytes = new TextEncoder().encode(JSON.stringify(bundle));
  const keys = draftKeys(gameId, bytes);
  const json = { contentType: "application/json", cacheControl: IMMUTABLE };
  await deps.storage.putFile(keys.bundle, bytes, json);
  await deps.storage.putFile(keys.assets, new TextEncoder().encode(JSON.stringify(bundle.assets)), json);
  return keys;
}

export function shotsWaitLeft(config: { shotsWaitMs: number; shotsSlowWaitMs: number }, started: boolean, elapsedMs: number): number {
  return (started ? Math.max(config.shotsWaitMs, config.shotsSlowWaitMs) : config.shotsWaitMs) - elapsedMs;
}

export class JobHost implements PipelineHost {
  readonly env: Record<string, string | undefined>;
  readonly cdnBase: string;
  private queue: Promise<unknown> = Promise.resolve();
  private stageStart = new Map<StageId, number>();
  private readonly stageEarlier = new Map<string, number>();
  private pipelineCost: JobCost = ZERO_COST;
  private intakeCost: JobCost;

  constructor(
    private deps: ServerDeps,
    public job: StoredJob,
    private gameId: string,
  ) {
    this.env = jobEnv(deps.config, job.model);
    this.cdnBase = deps.storage.libraryBase();
    this.intakeCost = job.cost ?? ZERO_COST;
  }

  onlyWhileRunning = false;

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

  library?: LibraryLoad | { unread: string };
  libraryUpkeep?: Promise<void>;

  private logUpkeep(): void {
    const n = this.library && !("unread" in this.library) ? (this.library.upgraded ?? 0) : 0;
    console.log(`[gen/server] job ${this.job.id} references upkeep: ${n} older ${n === 1 ? "card" : "cards"} brought up to date`);
  }

  async upkeepDone(ms = 20_000): Promise<void> {
    if (!this.references) return;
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
      throw err;
    }));
  }

  recentGames() {
    return readRecentGames(this.deps.storage, this.deps.pipeline.fingerprint);
  }

  playData() {
    return readPlayData(this.deps.storage);
  }

  async putAsset(gameId: string, name: string, bytes: Uint8Array, contentType: string): Promise<string> {
    const key = assetKey(gameId, name, bytes, contentType);
    await this.deps.storage.putFile(key, bytes, { contentType, cacheControl: IMMUTABLE });
    return this.deps.storage.publicUrl(key);
  }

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
    const asked = Date.now();
    let started = false;
    for (;;) {
      shots = await storage.getShots(this.job.id);
      if (shots) break;
      started ||= await storage.getShotsStarted(this.job.id);
      const left = shotsWaitLeft(config, started, Date.now() - asked);
      if (left <= 0) break;
      await sleep(Math.min(config.shotsPollMs, left));
    }
    await this.update((job) => {
      if (job.status === "needs_shots") job.status = "running";
      delete job.draftBundleUrl;
    });
    await storage.deleteShots(this.job.id);
    return shots && shots.length > 0 ? shots : null;
  }

  flush(): Promise<unknown> {
    return this.queue;
  }
}
