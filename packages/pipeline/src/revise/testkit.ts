/**
 * Test doubles for revisions: a model layer whose revision calls answer from the current
 * entries each call was given (unchanged by default; tests patch them per label), and
 * everything else from the fixture (testing/fake.ts).
 */
import type { GameSpec, RevisionInput } from "@gen/spec";
import { CostMeter } from "../providers/cost";
import type { JsonRequest } from "../providers/types";
import type { Run } from "../stages/context";
import { Deadline } from "../util/clock";
import { decompile } from "../compile/decompile";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import type { TriageOut } from "./triage";
import { sectionsOf } from "./run";
import { carryOver, pinText } from "./pin";
import { build } from "../stages/repair";

/** The current entries a revision call was given (prompts/revise.ts reviseUser). */
export function currentOf(req: JsonRequest): Record<string, unknown> {
  const m = /Current entries of the part you edit \([^)]*\):\n([\s\S]*?)\n\nReturn only/.exec(req.user);
  return m ? (JSON.parse(m[1]!) as Record<string, unknown>) : {};
}

/** The reply that changes nothing: single values as they are, lists empty. */
export function noChange(req: JsonRequest): Record<string, unknown> {
  const cur = currentOf(req);
  const out: Record<string, unknown> = {};
  for (const [k, s] of Object.entries(req.schema.properties ?? {})) out[k] = s.type === "array" ? [] : cur[k];
  return out;
}

export type EditAnswer = (cur: Record<string, unknown>, req: JsonRequest) => Record<string, unknown>;

type BalanceOut = TriageOut["balance"][number];
/** A triage answer; a balance entry without `aspect` is the ordinary kind ("strength"). */
export function triageOut(o: Partial<Omit<TriageOut, "balance">> & { balance?: (Omit<BalanceOut, "aspect"> & { aspect?: BalanceOut["aspect"] })[] }): TriageOut {
  const { balance, ...rest } = o;
  return { areas: [], supported: true, reason: "", suggestions: [], rename: false, renames: [], renameOnly: false, concerns: [], adds: false, dials: [], missing: [], parts: [], ...rest, balance: (balance ?? []).map((b) => ({ aspect: "strength", ...b })) };
}

export class ReviseModels extends FakeModels {
  constructor(spec: GameSpec, private vclock: VirtualClock, private vmeter: CostMeter, private triage: TriageOut | null, private edits: Record<string, EditAnswer> = {}, private fails: string[] = []) {
    super(spec, vclock, vmeter, {});
  }
  /** Record the call as FakeModels does (label, request, a second of latency, cost). */
  private async record(req: JsonRequest): Promise<void> {
    this.calls.push(req.label);
    this.requests.push(req);
    await this.vclock.sleep(1000);
    this.vmeter.record({ label: req.label, model: "openai:gpt-6-luna", kind: "text", usage: { tokensIn: 1000, tokensOut: 500, cachedIn: 0, cacheWrite: 0, images: 0 }, ms: 1000, ok: true }, req.role);
  }
  override async json<T>(req: JsonRequest): Promise<T> {
    if (!req.label.startsWith("revise_")) return super.json<T>(req);
    await this.record(req);
    if (this.fails.includes(req.label)) throw new Error(`fake failure: ${req.label}`);
    if (req.label === "revise_triage") {
      if (!this.triage) throw new Error("fake: triage timed out");
      return structuredClone(this.triage) as T;
    }
    const edit = this.edits[req.label];
    return structuredClone({ ...noChange(req), remove: [], ...(edit ? edit(currentOf(req), req) : {}) }) as T;
  }
}

/** A revision input for a fixture game, and a fake host and models. */
export function reviseSetup(spec: GameSpec, prompt: string, triage: TriageOut | null, edits: Record<string, EditAnswer> = {}, o: { fail?: string[]; earlier?: string[]; balance?: Record<string, number> } = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new ReviseModels(spec, clock, meter, triage, edits, o.fail ?? []);
  const h = fakeHost();
  const input: RevisionInput = {
    jobId: "j", gameId: "g", prompt, n: 1,
    bundle: { spec: structuredClone(spec), assets: { version: 1, slots: {} } as unknown as RevisionInput["bundle"]["assets"], balance: o.balance ?? {} },
    ...(o.earlier ? { earlier: o.earlier } : {}),
  };
  return { clock, meter, models, h, input };
}

/** A minimal Run for helpers that need one (art resolution in tests). */
export function runFor(s: ReturnType<typeof reviseSetup>): Run {
  const spec = s.input.bundle.spec;
  return {
    host: s.h.host, models: s.models, meter: s.meter, clock: s.clock, deadline: new Deadline(s.clock, 600_000), prompt: "", gameId: "g", seed: spec.meta.seed,
    axes: decompile(spec).axes, preferences: [], log: () => {}, timings: {}, notes: [], ...(spec.open ? { open: spec.open.family } : {}), progress: async () => {},
  };
}

/** The lines a direct text call offered (prompts/revise.ts reviseTextUser): key, limit and text. */
export function offeredLines(req: JsonRequest): { key: string; max: number; text: string }[] {
  const m = /Lines you may rewrite \(key \| longest length \| current text\):\n([\s\S]*?)\n\nReturn only/.exec(req.user);
  if (!m) return [];
  return m[1]!.split("\n").map((l) => {
    const [key, max, ...rest] = l.split(" | ");
    return { key: key!, max: Number(max), text: rest.join(" | ") };
  });
}

/** Every leaf path where two JSON values differ. */
export function diffPaths(a: unknown, b: unknown, p = ""): string[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) {
    const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
    return [...keys].flatMap((k) => diffPaths((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], Array.isArray(a) ? `${p}[${k}]` : p ? `${p}.${k}` : k));
  }
  return [p];
}

/** Paths the art stage writes (asset ids, recolours, the title card): never the creator's change. */
export const ART_PATH = /\.look\.(asset|hue|tint|scale)$|^look\.titleCard$/;

/**
 * A fixture after one build, as a published game is (decompile, build with its text pinned, carry
 * over): the hand-written fixtures settle what compile owns in their first build, and only a game
 * that rebuilds to itself takes the section path (run.ts rebuildsToItself).
 */
export function settle(fixture: GameSpec): GameSpec {
  const sec = sectionsOf(fixture);
  const d = decompile(fixture);
  const run = { seed: fixture.meta.seed, axes: d.axes };
  return carryOver(fixture, build(run, pinText(fixture, sec, build(run, sec).spec)).spec);
}
