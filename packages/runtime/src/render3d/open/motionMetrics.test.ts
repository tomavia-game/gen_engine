/** The numbers of scripts/motion-check.mjs on made-up frame records. */
import { describe, expect, it } from "vitest";
import { cameraFollow, headingJumps, inputDelay, jitter, judder, type MotionFrame } from "../../../scripts/motion-metrics.mjs";

const DEG = Math.PI / 180;
const frames = (n: number, fn: (i: number) => Partial<MotionFrame>): MotionFrame[] => Array.from({ length: n }, (_, i) => ({ f: i, ms: 1000 / 60, ...fn(i) }));

describe("motion metrics", () => {
  it("counts apparent heading steps over 10 degrees per second", () => {
    // A view change every 30 frames (45 degrees), smooth otherwise.
    const r = headingJumps(frames(121, (i) => ({ app: Math.floor(i / 30) * 45 * DEG })));
    expect(r.count).toBe(4);
    expect(r.perSec).toBeCloseTo(2, 6);
    expect(r.maxDeg).toBeCloseTo(45, 6);
    expect(headingJumps(frames(60, (i) => ({ app: i * DEG }))).count).toBe(0);
  });

  it("sees a repeated position as jitter and as a dup and a skip", () => {
    const smooth = frames(40, (i) => ({ dx: i * 0.2, dy: 0 }));
    expect(jitter(smooth, "dx", "dy").rel).toBeCloseTo(0, 9);
    expect(judder(smooth)).toMatchObject({ dup: 0, skip: 0 });
    // Every fifth frame shows the last position again, then catches up.
    const bad = frames(40, (i) => ({ dx: (i - (i % 5 === 4 ? 1 : 0)) * 0.2, dy: 0 }));
    const j = judder(bad);
    expect(j.dup).toBeGreaterThan(5);
    expect(j.skip).toBeGreaterThan(5);
    expect(jitter(bad, "dx", "dy").rel!).toBeGreaterThan(0.5);
  });

  it("measures the camera's lag in a turn and no overshoot when it settles on the heading", () => {
    const turn = frames(60, (i) => ({ sd: -i * DEG, cyaw: -i * DEG + 10 * DEG }));
    const settle = frames(30, () => ({ sd: -60 * DEG, cyaw: -60 * DEG }));
    const c = cameraFollow(turn, settle, [...turn, ...settle])!;
    expect(c.lagMeanDeg).toBeCloseTo(10, 6);
    expect(c.overshootDeg).toBe(0);
    const past = frames(30, () => ({ sd: -60 * DEG, cyaw: -65 * DEG }));
    expect(cameraFollow(turn, past, turn)!.overshootDeg).toBeCloseTo(5, 6);
  });

  it("counts frames from a keydown to the sim step that sees it and to the drawn response", () => {
    const fr = frames(10, (i) => ({ dx: i >= 6 ? (i - 5) * 0.1 : 0, dy: 0, cx: 0, cy: 0, dd: 0, cyaw: 0 }));
    const steps = fr.map((f) => ({ f: f.f, mx: f.f >= 5 ? 1 : 0, my: 0, b: 0 }));
    expect(inputDelay(fr, steps, 4, "move")).toEqual({ sim: 1, drawn: 2, camera: null });
  });
});
