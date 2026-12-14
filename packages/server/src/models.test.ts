/**
 * The model choice (CreateJobRequest.model, ApiHealth.models, Job.model): offered only with
 * a SubQ credential, validated on create, stored on the job only when it really applies, and
 * handed to every phase (intake, note and change checks, plan, build) as
 * PipelineHost.env.MODEL_PRESET. A spy around the fixture pipeline records what each phase saw.
 */
import { describe, expect, it } from "vitest";
import type { ApiHealth, Job, PipelineHost } from "@gen/spec";
import { makeTestServer, pollJob, req } from "./testing";
import type { ApiHandler } from "./handler";
import { fakePipeline, type PipelineImpl } from "./pipeline";
import { loadConfig } from "./config";
import { effectiveModel, jobEnv } from "./models";
import { parseModel } from "./validate";

/** Placeholder: in the build workspace the proxy injects the real key. */
const KEY = { SUBQ_API_KEY: "proxy-injected" };

type Phase = "intake" | "notes" | "plan" | "build";
interface Seen {
  phase: Phase;
  preset: string | undefined;
  env: PipelineHost["env"];
}

function spyPipeline(): { pipeline: PipelineImpl; seen: Seen[] } {
  const seen: Seen[] = [];
  const log = (phase: Phase, host: PipelineHost) => seen.push({ phase, preset: host.env.MODEL_PRESET, env: host.env });
  const pipeline: PipelineImpl = {
    name: "fake",
    runIntake: (prompt, host) => (log("intake", host), fakePipeline.runIntake(prompt, host)),
    checkNotes: (text, host) => (log("notes", host), fakePipeline.checkNotes(text, host)),
    runPlan: (input, host) => (log("plan", host), fakePipeline.runPlan(input, host)),
    runPipeline: (input, host) => (log("build", host), fakePipeline.runPipeline(input, host)),
  };
  return { pipeline, seen };
}

async function body<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

const inReview = (j: Job) => j.status === "review" || j.status === "failed";
const finished = (j: Job) => j.status === "done" || j.status === "failed";

const approve = (handler: ApiHandler, id: string, token: string, extra: Record<string, unknown> = {}) =>
  handler(req("POST", `/api/jobs/${id}/approve`, extra, { "x-edit-token": token }));

/** Create (with `model`), start with a note and review, ask for one change, approve, build. */
async function walk(handler: ApiHandler, model: unknown) {
  const created = await handler(req("POST", "/api/jobs", { prompt: "a city where you drive stolen cars", model }));
  expect(created.status).toBe(201);
  const j0 = (await body<{ job: Job }>(created)).job;
  const started = await handler(req("POST", `/api/jobs/${j0.id}/start`, { answers: { view: "open" }, notes: "A rival called the Magpie.", review: true }));
  expect(started.status).toBe(200);
  const token = (await body<{ job: Job }>(started)).job.editToken!;
  await pollJob(handler, j0.id, inReview);
  expect((await approve(handler, j0.id, token, { changes: "Make it rain." })).status).toBe(200);
  const revised = await pollJob(handler, j0.id, (j) => inReview(j) && (j.planRound ?? 0) >= 1);
  expect((await approve(handler, j0.id, token)).status).toBe(200);
  const done = await pollJob(handler, j0.id, finished);
  expect(done.status).toBe("done");
  return { created: j0, revised, done };
}

describe("model choice", () => {
  it("health offers savant only when the server holds a SubQ key", async () => {
    const health = async (env: Record<string, string>) => body<ApiHealth>(await makeTestServer(env).handler(req("GET", "/api/health")));
    expect(await health({})).toEqual({ ok: true, storage: "local", pipeline: "fake", telemetry: true });
    expect(await health({ SUBQ_API_KEY: "   " })).toEqual({ ok: true, storage: "local", pipeline: "fake", telemetry: true });
    const withKey = await health(KEY);
    expect(withKey).toEqual({ ok: true, storage: "local", pipeline: "fake", models: ["savant"], telemetry: true });
    expect(JSON.stringify(withKey)).not.toContain("proxy-injected");
  });

  it("a savant job stores its choice and every phase runs with MODEL_PRESET=savant", async () => {
    const { pipeline, seen } = spyPipeline();
    const { handler } = makeTestServer({ ...KEY, SHOTS_WAIT_MS: "0" }, { pipeline });
    const { created, revised, done } = await walk(handler, "savant");
    expect(created.model).toBe("savant");
    expect(done.model).toBe("savant");
    // Intake, the note check, the plan, the change check, the revised plan, the build.
    expect(seen.map((s) => s.phase)).toEqual(["intake", "notes", "plan", "notes", "plan", "build"]);
    expect(seen.every((s) => s.preset === "savant")).toBe(true);
    // The rest of the server's environment still reaches the pipeline.
    expect(seen.every((s) => s.env.SUBQ_API_KEY === "proxy-injected" && s.env.FAKE_PIPELINE_STEP_MS === "2")).toBe(true);
    // The fixture pipeline shows what it saw, so the web flow can be checked without model calls.
    expect(created.summary).toContain("(preset savant)");
    expect(revised.stages.find((s) => s.id === "brief")?.note).toBe("Plan ready (preset savant)");
    expect(done.reveal.notes).toEqual(["Fake pipeline: fixture game (preset savant)."]);
  });

  it("a default job sees exactly the server's environment, with or without a key", async () => {
    for (const [env, model] of [[KEY, undefined], [KEY, "default"], [{}, undefined]] as const) {
      const { pipeline, seen } = spyPipeline();
      const { handler, deps } = makeTestServer({ ...env, SHOTS_WAIT_MS: "0" }, { pipeline });
      const { created, done } = await walk(handler, model);
      expect(created.model).toBeUndefined();
      expect(done.model).toBeUndefined();
      expect(seen).toHaveLength(6);
      expect(seen.every((s) => s.env === deps.config.env && s.preset === undefined)).toBe(true);
      expect(done.reveal.notes).toEqual(["Fake pipeline: fixture game."]);
    }
  });

  it("savant without a key runs on the default and stores nothing", async () => {
    const { pipeline, seen } = spyPipeline();
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" }, { pipeline });
    const { created, done } = await walk(handler, "savant");
    expect(created.model).toBeUndefined();
    expect(done.model).toBeUndefined();
    expect(JSON.stringify(await deps.storage.getJob(done.id))).not.toContain("savant");
    expect(seen.every((s) => s.preset === undefined)).toBe(true);
  });

  it("an unknown model is refused before anything runs", async () => {
    const { pipeline, seen } = spyPipeline();
    const { handler } = makeTestServer(KEY, { pipeline });
    for (const model of ["gpt", "Savant", 5, true, ["savant"], {}]) {
      const res = await handler(req("POST", "/api/jobs", { prompt: "a fox who delivers letters", model }));
      expect(res.status).toBe(400);
      expect(await body(res)).toEqual({ error: "model must be one of: default, savant.", code: "bad_request" });
    }
    expect(seen).toEqual([]);
    // null is the same as absent.
    expect((await handler(req("POST", "/api/jobs", { prompt: "a fox who delivers letters", model: null }))).status).toBe(201);
  });

  it("the helpers: parseModel, effectiveModel and jobEnv", () => {
    expect(parseModel(undefined)).toBeUndefined();
    expect(parseModel("default")).toBe("default");
    expect(parseModel("savant")).toBe("savant");
    expect(() => parseModel("other")).toThrow(/model must be one of/);
    const on = loadConfig({ STORAGE: "local", PIPELINE: "fake", ...KEY });
    const off = loadConfig({ STORAGE: "local", PIPELINE: "fake" });
    expect(on.models).toEqual(["savant"]);
    expect(off.models).toEqual([]);
    expect(effectiveModel(on, "savant")).toBe("savant");
    expect(effectiveModel(on, "default")).toBeUndefined();
    expect(effectiveModel(off, "savant")).toBeUndefined();
    expect(jobEnv(on, undefined)).toBe(on.env);
    expect(jobEnv(on, "savant")).toEqual({ ...on.env, MODEL_PRESET: "savant" });
    expect(on.env.MODEL_PRESET).toBeUndefined();
  });
});
