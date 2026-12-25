import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { flatFeelView, type GameSpec } from "@gen/spec";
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
  const { feel, ...rest } = r.output.bundle.spec;
  const { hud, ...meta } = rest.meta;
  return { requests: sha(requests), spec: sha({ ...rest, meta }), hud, feel, encounters: models.requests.find((q) => q.label === "encounters") };
}

const BEFORE: Record<string, { requests: string; spec: string }> = {
  side_emberwake: { requests: "383f70f76419a4fe", spec: "f442335726c1e657" },
  top_lanternfox: { requests: "7f6b0e1201f47a80", spec: "0744424486429464" },
};

describe("elements switched off leave the pipeline unchanged", () => {
  vi.setConfig({ testTimeout: 240_000 });
  for (const name of ["side_emberwake", "top_lanternfox"] as const) {
    it(`${name}: same prompts, schemas and spec with elements off, and for the preset that never invents a concept`, async () => {
      const plain = await fingerprint(FIXTURES[name]!, { PIPELINE_CONCEPT: "0" });
      expect({ requests: plain.requests, spec: plain.spec }).toEqual(BEFORE[name]);
      expect(Object.keys(plain.hud ?? {})).toEqual(["kit"]);
      expect(flatFeelView(plain.feel?.model ?? "")).toBe(FIXTURES[name]!.meta.view);
      const unfelt = await fingerprint(FIXTURES[name]!, { PIPELINE_CONCEPT: "0", PIPELINE_FEEL: "0" });
      expect({ requests: unfelt.requests, spec: unfelt.spec, feel: unfelt.feel }).toEqual({ ...BEFORE[name], feel: undefined });
      const off = await fingerprint(FIXTURES[name]!, { MODEL_PRESET: "savant", PIPELINE_ELEMENTS: "0" });
      expect({ requests: off.requests, spec: off.spec }).toEqual(BEFORE[name]);
      expect(off.encounters?.context).toBeUndefined();
    });
  }
});
