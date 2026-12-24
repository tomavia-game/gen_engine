import { describe, expect, it } from "vitest";
import { isRetryable } from "../util/retry";
import { AnthropicProvider } from "./anthropic";
import { errorClass } from "./router";
import type { JsonRequest } from "./types";

const req: JsonRequest = { role: "top", label: "brief", system: "s", user: "u", schema: { type: "object" } as never, schemaName: "brief", timeoutMs: 5000 };

function stubbed(reply: Record<string, unknown>) {
  const provider = new AnthropicProvider("test-key");
  const sent: Record<string, unknown>[] = [];
  const message = { model: "served", stop_reason: "end_turn", content: [{ type: "text", text: "{\"a\":1}" }], usage: { input_tokens: 10, output_tokens: 5 }, ...reply };
  (provider.client.beta.messages as unknown as { stream: (p: Record<string, unknown>) => unknown }).stream = (p) => {
    sent.push(p);
    return { abort() {}, finalMessage: async () => message };
  };
  return { provider, sent };
}

describe("Claude provider", () => {
  it("asks for the server-side refusal fallback on every model that has one", async () => {
    for (const model of ["claude-opus-5-5", "claude-sonnet-5-5", "claude-opus-5-6", "claude-sonnet-5-6", "claude-fable-5-2"]) {
      const { provider, sent } = stubbed({});
      await provider.json(model, req);
      expect(sent[0], model).toMatchObject({ model, fallbacks: "default", betas: ["server-side-fallback-2026-07-01"] });
    }
    const { provider, sent } = stubbed({});
    expect((await provider.json("claude-haiku-5-5", req)).value).toEqual({ a: 1 });
    expect(sent[0]).not.toHaveProperty("fallbacks");
  });

  it("treats a reply that never matched the schema as unusable and worth one more try", async () => {
    const { provider } = stubbed({ stop_reason: "schema_enforcement_failed", content: [{ type: "text", text: "{\"a\":" }] });
    const err = await provider.json("claude-opus-5-6", req).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).toMatchObject({ stop: "schema_enforcement_failed", usage: { tokensIn: 10, tokensOut: 5 } });
    expect(isRetryable(err)).toBe(true);
    expect(errorClass(err)).toBe("unusable reply");
  });
});
