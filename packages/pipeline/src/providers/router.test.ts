import { afterEach, describe, expect, it, vi } from "vitest";
import { S } from "../schema/builder";
import { VirtualClock } from "../testing/fake";
import { RefusalError, SchemaRejectedError } from "../util/retry";
import { CostMeter } from "./cost";
import { OpenAIProvider } from "./openai";
import { createModels, errorClass, errorReason, failureLine, timeProfile } from "./router";
import type { JsonRequest } from "./types";

const schema = S.obj({ title: S.str() }).json;
const SECRET_PROMPT = "a game about a secret lighthouse";
const req: JsonRequest = { role: "top", label: "brief", system: "sys", user: SECRET_PROMPT, schema, schemaName: "brief", timeoutMs: 60_000, noRetry: true };

afterEach(() => vi.restoreAllMocks());

describe("failed model calls", () => {
  it("names the class of a failure from the error alone", () => {
    expect(errorClass(Object.assign(new Error("Unauthorized"), { status: 401 }))).toBe("HTTP 401");
    expect(errorClass(Object.assign(new Error("Concurrent requests limit exceeded"), { status: 429 }))).toBe("HTTP 429");
    expect(errorClass(new Error("Request was aborted."))).toBe("timeout");
    expect(errorClass(Object.assign(new Error("x"), { name: "APIConnectionTimeoutError", message: "Request timed out." }))).toBe("timeout");
    expect(errorClass(new RefusalError("declined"))).toBe("refusal");
    expect(errorClass(Object.assign(new Error("brief: response incomplete (max_output_tokens)"), { stop: "incomplete:max_output_tokens" }))).toBe("unusable reply");
    expect(errorClass(new Error("brief: reply was not valid JSON"))).toBe("unusable reply");
    expect(errorClass(new SchemaRejectedError("compiled grammar is too large"))).toBe("schema rejected");
    expect(errorClass(new Error("fetch failed"))).toBe("connection");
    expect(errorClass(new Error("something else"))).toBe("error");
  });

  it("writes one line per failed call with who was asked and why, and nothing of the prompt, the reply or a key", async () => {
    vi.spyOn(OpenAIProvider.prototype, "json").mockImplementation(async () => {
      throw Object.assign(new Error(`Request was aborted. ${SECRET_PROMPT}`), { raw: "the reply so far" });
    });
    const lines: string[] = [];
    const clock = new VirtualClock();
    const models = createModels({ env: { MODEL_PRESET: "savant", SUBQ_API_KEY: "sk-very-secret" }, meter: new CostMeter(), clock, warn: (l) => lines.push(l) });
    await expect(models.json(req)).rejects.toThrow(/aborted/);
    expect(lines).toEqual(["[models] call failed: provider=subq model=subq-savant-1.4 role=top stage=brief ms=0 error=timeout"]);
    expect(lines.join("")).not.toMatch(/secret|reply so far/);
  });

  it("stays silent for a call that succeeds, and defaults to console.warn", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const json = vi.spyOn(OpenAIProvider.prototype, "json").mockResolvedValue({ value: { title: "x" }, usage: { tokensIn: 1, tokensOut: 1, cachedIn: 0, cacheWrite: 0, images: 0 }, stop: "completed" });
    const models = createModels({ env: { MODEL_PRESET: "savant" }, meter: new CostMeter(), clock: new VirtualClock() });
    await models.json(req);
    expect(warn).not.toHaveBeenCalled();
    json.mockRejectedValue(Object.assign(new Error("Unauthorized"), { status: 401 }));
    await expect(models.json(req)).rejects.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("error=HTTP 401"));
  });

  it("formats the line", () => {
    expect(failureLine({ provider: "openai", model: "gpt-image-2.6-sunburst", stage: "title_card", ms: 1234.6, err: new Error("x") })).toBe(
      "[models] call failed: provider=openai model=gpt-image-2.6-sunburst role=- stage=title_card ms=1235 error=error",
    );
  });

  it("carries the provider's status, error type and a scrubbed first line, never a key or quoted input (#242)", () => {
    const rate = Object.assign(new Error("Rate limit reached for requests"), { status: 429, error: { type: "rate_limit_error", code: "rate_limit_exceeded", message: "Rate limit reached for requests\nsecond line" } });
    expect(failureLine({ provider: "anthropic", model: "small", role: "small", stage: "judge:enemy:ink_blot", ms: 812, err: rate })).toBe(
      "[models] call failed: provider=anthropic model=small role=small stage=judge:enemy:ink_blot ms=812 error=HTTP 429 status=429 type=rate_limit_exceeded reason=\"Rate limit reached for requests\"",
    );
    const leaky = Object.assign(new Error('Invalid value: "a paper fox with a red scarf, holding sk-abc123def456ghi789" for prompt; auth Bearer abcdefghijklmnop.qrstuv token QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo='), { status: 400, code: "invalid_request_error" });
    const line = failureLine({ provider: "openai", model: "m", stage: "judge:x", ms: 1, err: leaky });
    expect(line).toContain("status=400 type=invalid_request_error");
    for (const secret of ["paper fox", "sk-abc123", "abcdefghijklmnop", "QUJDREVG"]) expect(line, secret).not.toContain(secret);
    expect(errorReason(leaky).reason!.length).toBeLessThanOrEqual(120);
    expect(errorReason(Object.assign(new Error("boom"), { response: { status: 503 } })).status).toBe(503);
    expect(errorReason(undefined)).toEqual({});
    expect(failureLine({ provider: "p", model: "m", stage: "s", ms: 0, err: {} })).toBe("[models] call failed: provider=p model=m role=- stage=s ms=0 error=error");
  });
});

describe("an operator's restatement of a profiled provider's pace", () => {
  it("applies to Savant runs only and ignores values outside 1 to 8", () => {
    const over = { SUBQ_CALL_SCALE: "4", SUBQ_DEADLINE_SCALE: "3.5" };
    expect(timeProfile({ MODEL_PRESET: "savant", ...over })).toEqual({ callScale: 4, deadlineScale: 3.5 });
    expect(timeProfile({ ...over })).toEqual({ callScale: 1, deadlineScale: 1 });
    expect(timeProfile({ ANTHROPIC_API_KEY: "k", ...over })).toEqual({ callScale: 1, deadlineScale: 1 });
    expect(timeProfile({ MODEL_PRESET: "savant", SUBQ_CALL_SCALE: "40", SUBQ_DEADLINE_SCALE: "x" })).toEqual({ callScale: 2, deadlineScale: 1.8 });
  });
});

describe("a request with an alternate model", () => {
  const usage = { tokensIn: 1, tokensOut: 1, cachedIn: 0, cacheWrite: 0, images: 0 };
  const asked = (first: unknown, env: Record<string, string> = { OPENAI_API_KEY: "k" }) => {
    const models: string[] = [];
    vi.spyOn(OpenAIProvider.prototype, "json").mockImplementation(async function (model: string) {
      models.push(model);
      if (models.length === 1 && first) throw first;
      return { value: { title: "x" }, usage, stop: "completed" } as never;
    });
    const meter = new CostMeter();
    const router = createModels({ env: { ...env, MODEL_TOP: "openai:first" }, meter, clock: new VirtualClock(), warn: () => {} });
    return { models, meter, ask: () => router.json({ ...req, alternate: "openai:second" }) };
  };

  it("asks the other model once after a failure, and says so", async () => {
    const r = asked(new Error("reply was not valid JSON"));
    await expect(r.ask()).resolves.toEqual({ title: "x" });
    expect(r.models).toEqual(["first", "second"]);
    expect(r.meter.notes.join(" ")).toContain("openai:second was asked instead");
  });

  it("asks nobody else when the first one answers", async () => {
    const r = asked(null);
    await r.ask();
    expect(r.models).toEqual(["first"]);
  });

  it("never takes a refusal to another model", async () => {
    const r = asked(new RefusalError("declined"));
    await expect(r.ask()).rejects.toBeInstanceOf(RefusalError);
    expect(r.models).toEqual(["first"]);
  });
});
