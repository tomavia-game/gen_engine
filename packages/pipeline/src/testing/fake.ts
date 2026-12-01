/**
 * Test doubles: a virtual clock, a fake model layer that answers each stage
 * with sections derived from a fixture after a configurable simulated
 * latency, and an in-memory host.
 */
import type { AssetManifest, GameSpec, PipelineHost, ProgressUpdate, Shot } from "@gen/spec";
import { decompile } from "../compile/decompile";
import { CostMeter } from "../providers/cost";
import type { ImageRequest, ImageResult, JsonRequest, Models, Moderation, VisionRequest } from "../providers/types";
import type { Clock } from "../util/clock";

/**
 * Discrete-event virtual time: sleepers wake in time order, and time jumps to
 * the next wake-up only once every concurrent task is waiting, so parallel
 * calls overlap in virtual time as they would in real time.
 */
export class VirtualClock implements Clock {
  t = 1_000_000;
  private pending: { at: number; resolve: () => void }[] = [];
  private scheduled = false;
  now() {
    return this.t;
  }
  sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.pending.push({ at: this.t + ms, resolve });
      this.schedule();
    });
  }
  private schedule() {
    if (this.scheduled) return;
    this.scheduled = true;
    setImmediate(() => {
      this.scheduled = false;
      if (!this.pending.length) return;
      const at = Math.min(...this.pending.map((p) => p.at));
      this.t = Math.max(this.t, at);
      const due = this.pending.filter((p) => p.at <= at);
      this.pending = this.pending.filter((p) => p.at > at);
      due.forEach((p) => p.resolve());
      if (this.pending.length) this.schedule();
    });
  }
}

export interface FakeOptions {
  /** Simulated seconds per call label (default 1 s). */
  latency?: Record<string, number>;
  /** Override what a label returns. */
  answers?: Record<string, (req: JsonRequest) => unknown>;
  /** Labels that throw. */
  fail?: string[];
}

export class FakeModels implements Models {
  readonly calls: string[] = [];
  readonly images: string[] = [];
  constructor(private spec: GameSpec, private clock: VirtualClock, private meter: CostMeter, private opts: FakeOptions = {}) {}

  private async delay(label: string) {
    const key = Object.keys(this.opts.latency ?? {}).find((k) => label === k || label.startsWith(`${k}:`) || label.startsWith(`${k}_`));
    await this.clock.sleep(1000 * (key ? this.opts.latency![key]! : 1));
  }

  async json<T>(req: JsonRequest): Promise<T> {
    this.calls.push(req.label);
    await this.delay(req.label);
    this.meter.record({ label: req.label, model: "openai:gpt-6-luna", kind: "text", usage: { tokensIn: 1000, tokensOut: 500, cachedIn: 0, cacheWrite: 0, images: 0 }, ms: 1000, ok: true }, req.role);
    if (this.opts.fail?.includes(req.label)) throw new Error(`fake failure: ${req.label}`);
    const custom = this.opts.answers?.[req.label];
    if (custom) return custom(req) as T;
    const d = decompile(this.spec);
    const byLabel: Record<string, unknown> = {
      intake: fakeIntake(this.spec.meta.view),
      brief: d.brief,
      brief_extras: { checklist: d.brief.checklist, designNotes: ["A note."], titleCard: "A scene." },
      skeleton_fighters: d.skeleton,
      skeleton_people: d.skeleton,
      skeleton_regions: d.skeleton,
      skeleton_logic: d.skeleton,
      rules: { rules: d.skeleton.rules },
      narrative: d.narrative,
      encounters: d.encounters,
      tables: d.tables,
      asset_match: { picks: [] },
      repair_narrative: { dialogues: d.narrative.dialogues },
      repair_skeleton: d.skeleton,
      repair_encounters: d.encounters,
      repair_tables: d.tables,
    };
    if (!(req.label in byLabel)) throw new Error(`fake: no answer for ${req.label}`);
    return JSON.parse(JSON.stringify(byLabel[req.label])) as T;
  }

  async vision<T>(req: VisionRequest): Promise<T> {
    this.calls.push(req.label);
    await this.delay(req.label);
    return (this.opts.answers?.[req.label]?.(req) ?? { playerReadable: true, uiLegible: true, cohesive: true, nothingMissing: true, notes: "", fixes: [] }) as T;
  }

  async moderate(_text: string): Promise<Moderation> {
    return { flagged: false, categories: [] };
  }

  async image(req: ImageRequest): Promise<ImageResult> {
    this.images.push(req.label);
    await this.delay(req.label);
    this.meter.record({ label: req.label, model: "gpt-image-2.6-sunburst", kind: "image", usage: { tokensIn: 100, tokensOut: 1450, imageTokensOut: 1450, cachedIn: 0, cacheWrite: 0, images: 1 }, ms: 1000, ok: true });
    // Minimal PNG header with a 512x512 IHDR, enough for size detection.
    const png = new Uint8Array(33);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 2, 0, 0, 0, 2, 0]);
    return { bytes: png, mime: `image/${req.format}` };
  }

  routing() {
    const m = { provider: "openai" as const, model: "fake" };
    return { small: m, mid: m, top: m, image: "fake", imageFast: "fake", notes: [] };
  }
}

export function fakeHost(opts: { env?: Record<string, string>; shots?: Shot[] | null; manifest?: AssetManifest } = {}) {
  const progress: ProgressUpdate[] = [];
  const stored: string[] = [];
  const host: PipelineHost = {
    env: { MAX_IMAGES_PER_GAME: "4", ...(opts.env ?? {}) },
    cdnBase: "https://cdn.example/library",
    loadLibrary: async () => opts.manifest ?? { version: 1, style: "", generatedAt: "", assets: [] },
    putAsset: async (gameId, name) => (stored.push(name), `https://cdn.example/games/${gameId}/${name}`),
    progress: async (u) => void progress.push(u),
    requestShots: async () => opts.shots ?? null,
  };
  return { host, progress, stored };
}

/** An intake answer in the current schema: view and genre known, the rest guessed. */
export function fakeIntake(view: "side" | "top", over: Record<string, unknown> = {}) {
  const genre = view === "side" ? "action_platformer" : "top_down_adventure";
  return {
    safety: "ok", refusal: "", summary: "A test game.", references: [], secondaryGenre: "none", toneWords: "hopeful", tags: ["boss"],
    known: { view, genre, combat: "", structure: "", progression: "", narrative: "", tone: "", length: "", difficulty: "" },
    guess: { view, genre, combat: "close", structure: "stages", progression: "abilities", narrative: "some", tone: "heroic", length: "standard", difficulty: "standard" },
    questions: [{ axis: "tone", text: "How should it feel?", options: [{ option: "heroic", label: "Bright", hint: "" }, { option: "spooky", label: "Spooky", hint: "" }] }],
    ...over,
  };
}
