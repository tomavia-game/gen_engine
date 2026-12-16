/**
 * With gameplay elements switched off, the pipeline must be byte-identical to
 * what it was before elements existed: every prompt, schema and the compiled
 * spec. The hashes below were recorded on the commit before elements were
 * added to the pipeline (fake models, fixed seed, virtual clock).
 *
 * The run stops after the static stage on purpose. The playtests and the balance
 * pass that follow keep to wall-clock budgets (packages/verify/src/dynamic), so
 * the spec they leave differs between a fast machine and a loaded one, and a
 * hash of it failed in CI while passing locally. Everything elements could touch
 * (the requests, compile) has happened by the static stage.
 */
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { runPipelineDetailed } from "../run";
import { intake } from "../stages/intake";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";

async function fingerprint(spec: GameSpec, env: Record<string, string>) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const h = fakeHost({ env });
  const i = await intake("a test game", h.host, { models, meter, clock });
  const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock, stopAfter: "static" });
  const sha = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
  const requests = models.requests
    .map((q) => sha({ label: q.label, role: q.role, system: q.system, context: q.context, user: q.user, schema: q.schema, schemaName: q.schemaName, effort: q.effort, maxTokens: q.maxTokens }))
    .sort();
  return { requests: sha(requests), spec: sha(r.output.bundle.spec), encounters: models.requests.find((q) => q.label === "encounters") };
}

/**
 * Recorded before elements reached the pipeline. The spec hashes were recorded again when compile began to write the
 * simulation version into every new game (meta.sim = SIM_VERSION, compile/sim.ts): with meta.sim removed the compiled
 * specs still give the earlier values (cf662c1613f3c8ed, f3a4d1a7557667b7), and the requests did not move.
 * The request hashes were recorded again for one sentence of the design sheet (round C #221, the lead's ruling):
 * the roguelite genre answer "pick a power-up after each" became "pick a power-up when you level up", which is
 * what the engine makes (before: 38ddf26241e049ba, 78f5ff9868137411). The compiled specs did not move.
 * The spec hashes were recorded once more when SIM_VERSION became 3 (wave 4; before: d26d296363c96cbc,
 * 42ea924f41f76578): with meta.sim removed both still give the first values, and the requests did not move.
 */
const BEFORE: Record<string, { requests: string; spec: string }> = {
  side_emberwake: { requests: "d4161a760f9d5727", spec: "5ad8ace1a7c09a7e" },
  top_lanternfox: { requests: "c6a17ad3f8538687", spec: "af14131a275923e8" },
};

describe("elements switched off leave the pipeline unchanged", () => {
  vi.setConfig({ testTimeout: 240_000 });
  for (const name of ["side_emberwake", "top_lanternfox"] as const) {
    it(`${name}: same prompts, schemas and spec as before elements`, async () => {
      const plain = await fingerprint(FIXTURES[name]!, {});
      expect({ requests: plain.requests, spec: plain.spec }).toEqual(BEFORE[name]);
      // Off by flag even under the Savant preset.
      const off = await fingerprint(FIXTURES[name]!, { MODEL_PRESET: "savant", PIPELINE_ELEMENTS: "0" });
      expect({ requests: off.requests, spec: off.spec }).toEqual(BEFORE[name]);
      expect(off.encounters?.context).toBeUndefined();
    });
  }
});
