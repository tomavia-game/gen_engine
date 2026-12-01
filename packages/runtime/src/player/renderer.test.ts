import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { SLOW_FRAMES, SlowFrameWatch, initialRenderer } from "./deps";

const city = OPEN_FIXTURES.open_saltmarrow!;
const classic = FIXTURES.top_lanternfox!;
const good = { webgl2: true, memoryGB: 8 };

describe("the open world's first renderer", () => {
  it("is 3D on a capable device, watched for slow frames", () => {
    expect(initialRenderer(city, undefined, null, good)).toEqual({ kind: "3d", watch: true });
    expect(initialRenderer(city, "auto", null, good)).toEqual({ kind: "3d", watch: true });
  });

  it("is 2D without WebGL2 or with little memory, and then nothing is watched", () => {
    expect(initialRenderer(city, undefined, null, { webgl2: false })).toEqual({ kind: "2d", watch: false });
    expect(initialRenderer(city, undefined, null, { webgl2: true, memoryGB: 1 })).toEqual({ kind: "2d", watch: false });
  });

  it("follows the player's remembered choice, unwatched", () => {
    expect(initialRenderer(city, undefined, "2d", good)).toEqual({ kind: "2d", watch: false });
    expect(initialRenderer(city, undefined, "3d", { webgl2: true, memoryGB: 1 })).toEqual({ kind: "3d", watch: false });
    // A remembered 3D cannot bring back a missing WebGL2.
    expect(initialRenderer(city, undefined, "3d", { webgl2: false }).kind).toBe("2d");
  });

  it("obeys a host that forces one", () => {
    expect(initialRenderer(city, "2d", "3d", good)).toEqual({ kind: "2d", watch: false });
    expect(initialRenderer(city, "3d", "2d", good)).toEqual({ kind: "3d", watch: false });
  });

  it("leaves games without spec.open exactly as before", () => {
    expect(initialRenderer(classic, "3d", "3d", good)).toEqual({ kind: classic.meta.render === "3d" ? "3d" : "2d", watch: false });
  });
});

describe("slow frame watch", () => {
  it("falls back once after the counted frames average over the limit, ignoring the first ten", () => {
    const w = new SlowFrameWatch();
    for (let i = 0; i < 10; i++) expect(w.add(500)).toBe(false);
    let fired = 0;
    for (let i = 0; i < SLOW_FRAMES.frames + 20; i++) if (w.add(SLOW_FRAMES.ms + 5)) fired++;
    expect(fired).toBe(1);
  });

  it("keeps 3D on a device that keeps up", () => {
    const w = new SlowFrameWatch();
    let fired = false;
    for (let i = 0; i < 200; i++) fired ||= w.add(i < 10 ? 400 : 17);
    expect(fired).toBe(false);
  });
});
