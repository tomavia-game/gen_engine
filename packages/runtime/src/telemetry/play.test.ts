import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TICK_HZ, TelemetryBatch } from "@gen/spec";
import { createRecorder } from "@gen/telemetry/record/recorder";
import { makeSpec, makeState, makeWorld, quest } from "@gen/telemetry/record/testkit";
import { createCollector } from "./collector";
import { createTransport } from "./transport";

describe("a whole play, from the recorder to the server", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("a 12 second play whose first request fails still arrives whole and in order", async () => {
    const got: TelemetryBatch[] = [];
    let requests = 0;
    const fetch = (_url: string, init: RequestInit) => {
      if (++requests === 1) return Promise.reject(new Error("network blip"));
      got.push(TelemetryBatch.parse(JSON.parse(init.body as string)));
      return Promise.resolve({ status: 204, ok: true });
    };
    const spec = makeSpec([{ id: "q1", types: ["reach"] }]);
    Object.assign(spec, { meta: { view: "top", difficulty: "standard" } });
    const state = makeState({ quests: [quest({ id: "q1" })], mode: "title" });
    const onStatus = vi.fn();
    const c = createCollector({
      spec, world: makeWorld(), createRecorder, inp: "keyboard", r: "2d", width: 1000, loadSeconds: 1,
      props: { gameId: "abcd1234", version: "1", telemetry: { endpoint: "/api/telemetry", onStatus } },
      env: { consent: { navigator: {}, storage: () => null }, document: null, window: new EventTarget(), transport: (o) => createTransport(o, { fetch }) },
    })!;
    c.signal({ t: "rebound", actions: ["jump"] });
    await vi.advanceTimersByTimeAsync(3000);
    expect(requests).toBe(0);
    state.mode = "playing";
    for (let s = 0; s < 12; s++) {
      for (let i = 0; i < TICK_HZ; i++) {
        state.tick++;
        c.frame(state, [], 1000 / TICK_HZ);
      }
      await vi.advanceTimersByTimeAsync(1000);
    }
    c.destroy();
    await vi.advanceTimersByTimeAsync(0);
    expect(got.map((b) => b.seq)).toEqual(got.map((_, i) => i));
    expect(got[0]).toMatchObject({ seq: 0, scr: "m", load: "fast", rebound: ["jump"] });
    expect(got[0]!.ev[0]!.e).toBe("begin");
    expect(got.at(-1)!.ev.at(-1)).toMatchObject({ e: "quit", how: "closed", played: 12 });
    expect(onStatus.mock.calls.some(([s]) => s.state === "waiting")).toBe(true);
  });
});
