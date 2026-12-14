/**
 * The writing stages with and without a reference pack. Without one (null or absent) every
 * request is byte for byte what it was before references existed (identity.test.ts holds the
 * whole run to recorded hashes); with one, the skeleton, encounters and open-world parts carry
 * the "Proven in similar games" block in their context, after what was there, and the brief
 * keeps the creator's choices with their usual wording and no block.
 */
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, ReferencePack } from "@gen/spec";
import { prepareRun } from "../run";
import { intake } from "../stages/intake";
import { idPlan, stageBrief, stageSkeleton } from "../stages/design";
import { startEarlyFill } from "../stages/fill";
import { stageBriefOpen, stageOpenParts } from "../stages/open";
import { stageStory } from "../stages/story";
import { NAMES_HEADER, takenNamesBlock } from "./names";
import { decompile } from "../compile/decompile";
import { CostMeter } from "../providers/cost";
import type { JsonRequest } from "../providers/types";
import { FakeModels, VirtualClock, fakeHost, fakeStory } from "../testing/fake";
import { REFERENCE_HEADER, referenceBlock } from "./block";
import { samplePack } from "./fixture";

async function stageRequests(spec: GameSpec, references: ReferencePack | null | "absent", opts: { story?: boolean; notes?: string; taken?: string[] } = {}): Promise<JsonRequest[]> {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const h = fakeHost();
  const i = await intake("a test game", h.host, { models, meter, clock });
  const { run } = await prepareRun({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7, ...(opts.notes ? { notes: opts.notes } : {}) }, h.host, { models, meter, clock });
  if (references !== "absent") run.references = references;
  if (opts.taken) run.takenNames = opts.taken;
  const brief = decompile(spec).brief;
  await stageBrief(run);
  if (run.open) await stageStory(run, brief);
  await stageSkeleton(run, brief);
  await startEarlyFill(run, brief, idPlan(brief)).encounters;
  if (run.open) {
    const bo = await stageBriefOpen(run, brief);
    await stageOpenParts(run, brief, bo, opts.story ? fakeStory(spec) : null);
  }
  return models.requests.filter((q) => q.label !== "intake");
}

const sha = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const bytes = (qs: JsonRequest[]) => qs.map((q) => sha({ label: q.label, role: q.role, system: q.system, context: q.context, user: q.user, schema: q.schema, schemaName: q.schemaName, effort: q.effort, maxTokens: q.maxTokens })).sort();

const CASES = [
  { name: "side_emberwake", story: false },
  { name: "top_lanternfox", story: false },
  { name: "open_saltmarrow", story: false },
  { name: "open_saltmarrow", story: true },
] as const;

describe("writing stages and the reference pack", () => {
  vi.setConfig({ testTimeout: 120_000 });

  for (const c of CASES) {
    const label = `${c.name}${c.story ? " (missions by act)" : ""}`;

    it(`${label}: null and absent references send the same bytes`, async () => {
      const spec = FIXTURES[c.name]!;
      const absent = await stageRequests(spec, "absent", { story: c.story });
      const none = await stageRequests(spec, null, { story: c.story });
      expect(bytes(none)).toEqual(bytes(absent));
      for (const q of absent) expect(q.context ?? "", q.label).not.toContain(REFERENCE_HEADER);
    });

    it(`${label}: a pack adds its block to the skeleton, encounters and open parts only`, async () => {
      const spec = FIXTURES[c.name]!;
      const pack = samplePack();
      const absent = await stageRequests(spec, "absent", { story: c.story });
      const withPack = await stageRequests(spec, pack, { story: c.story });
      expect(withPack.map((q) => q.label)).toEqual(absent.map((q) => q.label));
      const open = !!spec.open;
      const stageOf = (label: string) =>
        label.startsWith("skeleton_") ? "skeleton" : label === "encounters" ? "encounters" : open && ["sandbox", "crafting", "missions"].includes(label) || /^missions_act\d$/.test(label) ? "open" : undefined;
      let touched = 0;
      withPack.forEach((q, i) => {
        const before = absent[i]!;
        const stage = stageOf(q.label);
        // System prompt, user message and schema never change: the block lives in the context part.
        expect({ system: q.system, user: q.user, schema: q.schema }, q.label).toEqual({ system: before.system, user: before.user, schema: before.schema });
        if (!stage) {
          expect(q.context, q.label).toEqual(before.context);
          return;
        }
        const block = referenceBlock(pack, stage);
        expect(block.length, q.label).toBeGreaterThan(0);
        expect(q.context, q.label).toBe(before.context ? `${before.context}\n\n${block}` : block);
        touched++;
      });
      expect(touched).toBeGreaterThanOrEqual(open ? 6 : 5);
    });
  }

  for (const c of CASES) {
    const label = `${c.name}${c.story ? " (missions by act)" : ""}`;
    it(`${label}: taken names reach the brief and the story bible only; an empty list sends the same bytes`, async () => {
      const spec = FIXTURES[c.name]!;
      const taken = ["Nib", "Weight Shaft"];
      const absent = await stageRequests(spec, "absent", { story: c.story });
      const empty = await stageRequests(spec, "absent", { story: c.story, taken: [] });
      expect(bytes(empty)).toEqual(bytes(absent));
      for (const q of absent) expect(q.context ?? "", q.label).not.toContain(NAMES_HEADER);
      const named = await stageRequests(spec, "absent", { story: c.story, taken });
      expect(named.map((q) => q.label)).toEqual(absent.map((q) => q.label));
      let touched = 0;
      named.forEach((q, i) => {
        const before = absent[i]!;
        expect({ system: q.system, user: q.user, schema: q.schema }, q.label).toEqual({ system: before.system, user: before.user, schema: before.schema });
        if (q.label !== "brief" && q.label !== "story") return void expect(q.context, q.label).toEqual(before.context);
        const block = takenNamesBlock(taken);
        expect(q.context, q.label).toBe(before.context ? `${before.context}\n\n${block}` : block);
        touched++;
      });
      expect(touched).toBe(spec.open ? 2 : 1);
    });
  }

  it("the brief keeps the creator's choices with their binding wording, and gets no block", async () => {
    const spec = FIXTURES.side_emberwake!;
    const note = "Make the boss a giant clockwork owl.";
    const withPack = await stageRequests(spec, samplePack(), { notes: note });
    const absent = await stageRequests(spec, "absent", { notes: note });
    const brief = withPack.find((q) => q.label === "brief")!;
    expect(brief.user).toContain("The creator's own note, in their words");
    expect(brief.user).toContain(note);
    expect(brief.context ?? "").not.toContain(REFERENCE_HEADER);
    expect(brief).toEqual(absent.find((q) => q.label === "brief"));
  });
});
