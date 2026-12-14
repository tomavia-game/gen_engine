import { describe, expect, it, vi } from "vitest";
import type { TelemetryBatch } from "@gen/spec";
import { createTransport, MAX_FAILURES } from "./transport";

const batch: TelemetryBatch = {
  v: 1, s: "AAAAAAAAAAAAAAAAAAAAAA", g: "abcd1234", gv: 1, seq: 0, dev: "desktop", inp: "keyboard",
  kind: "side", diff: "standard", r: "2d", played: 1, wall: 1, ev: [{ e: "begin", t: 0 }],
};

/** Resolves pending promise callbacks. */
const settle = () => new Promise((r) => setTimeout(r, 0));

function fetchAnswering(...statuses: (number | "error")[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  let i = 0;
  const fn = vi.fn((url: string, init: RequestInit) => {
    calls.push({ url, init });
    const s = statuses[Math.min(i++, statuses.length - 1)]!;
    return s === "error" ? Promise.reject(new Error("offline")) : Promise.resolve({ status: s, ok: s >= 200 && s < 300 });
  });
  return { fn, calls };
}

describe("telemetry transport", () => {
  it("uses fetch with keepalive, no credentials, while the page is visible", async () => {
    const f = fetchAnswering(204);
    const beacon = vi.fn(() => true);
    const t = createTransport({ fetch: f.fn, navigator: { sendBeacon: beacon } });
    t.send("/api/telemetry", batch, false);
    await settle();
    expect(beacon).not.toHaveBeenCalled();
    expect(f.calls).toHaveLength(1);
    const { url, init } = f.calls[0]!;
    expect(url).toBe("/api/telemetry");
    expect(init).toMatchObject({ method: "POST", keepalive: true, credentials: "omit" });
    expect(JSON.parse(init.body as string)).toEqual(batch);
  });

  it("uses the beacon when the page is hiding, and fetch when the beacon refuses", async () => {
    const f = fetchAnswering(204);
    const beacon = vi.fn((_u: string, _d?: BodyInit | null) => true);
    const t = createTransport({ fetch: f.fn, navigator: { sendBeacon: beacon } });
    t.send("/api/telemetry", batch, true);
    expect(beacon).toHaveBeenCalledTimes(1);
    const blob = beacon.mock.calls[0]![1] as Blob;
    expect(blob.type).toBe("application/json");
    expect(JSON.parse(await blob.text())).toEqual(batch);
    expect(f.calls).toHaveLength(0);
    beacon.mockReturnValueOnce(false);
    t.send("/api/telemetry", batch, true);
    expect(f.calls).toHaveLength(1);
  });

  it(`stops after ${MAX_FAILURES} failures in a row; a success resets the count`, async () => {
    const f = fetchAnswering(500, "error", 200, 500, 503, "error", 200);
    const t = createTransport({ fetch: f.fn, navigator: null });
    for (let i = 0; i < 8; i++) {
      t.send("/x", batch, false);
      await settle();
    }
    // 500, error, 200 (reset), 500, 503, error: stopped after the sixth.
    expect(f.calls).toHaveLength(6);
    expect(t.stopped).toBe(true);
  });

  for (const status of [404, 410, 429]) {
    it(`stops at once on ${status}`, async () => {
      const f = fetchAnswering(status, 200);
      const t = createTransport({ fetch: f.fn, navigator: null });
      t.send("/x", batch, false);
      await settle();
      t.send("/x", batch, false);
      t.send("/x", batch, true);
      await settle();
      expect(f.calls).toHaveLength(1);
      expect(t.stopped).toBe(true);
    });
  }

  it("never throws, even when fetch throws synchronously or is missing", async () => {
    const t = createTransport({ fetch: () => { throw new Error("boom"); }, navigator: { sendBeacon: () => { throw new Error("boom"); } } });
    expect(() => t.send("/x", batch, true)).not.toThrow();
    expect(() => t.send("/x", batch, false)).not.toThrow();
    const none = createTransport({ fetch: null, navigator: null });
    expect(() => none.send("/x", batch, false)).not.toThrow();
  });

  it("drops a batch over the size limit instead of sending it", async () => {
    const f = fetchAnswering(204);
    const t = createTransport({ fetch: f.fn, navigator: null });
    const big = { ...batch, ev: Array.from({ length: 2000 }, (_, i) => ({ e: "begin" as const, t: i })) };
    t.send("/x", big, false);
    await settle();
    expect(f.calls).toHaveLength(0);
    expect(t.stopped).toBe(false);
  });
});
