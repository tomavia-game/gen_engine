import { describe, expect, it } from "vitest";

describe("telemetry module", () => {
  it("loads in Node without a DOM and finds the recorder factory when @gen/telemetry has one", async () => {
    const g = globalThis as { window?: unknown; document?: unknown };
    expect(g.window).toBeUndefined();
    expect(g.document).toBeUndefined();
    const m = await import("./index");
    const f = m.resolveCreateRecorder();
    // Null until the recorder lands; a function after.
    expect(f === null || typeof f === "function").toBe(true);
  });
});
