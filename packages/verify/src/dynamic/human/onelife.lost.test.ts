/**
 * One life (#222): a run that does not finish even with the place eased is not shipped as proven. The game is the
 * stored paper-fox; the replay of the test player's run after the easing is made to lose (a stand-in for a place no
 * single easing can mend), so the path is checked without depending on how hard a level can be built.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { parseSpec } from "@gen/spec";

const replay = vi.hoisted(() => ({ humanRuns: 0 }));
vi.mock("../playtest", async (orig) => {
  const real = await orig<typeof import("../playtest")>();
  return {
    ...real,
    playthrough: (...args: Parameters<typeof real.playthrough>) => {
      const out = real.playthrough(...args);
      // The test player's second whole run (the replay after easing) ends lost, as the first did.
      if (args[2].human && ++replay.humanRuns === 2) out.run.result = { ...out.run.result, outcome: "lost" };
      return out;
    },
  };
});
const { verify } = await import("../../pipeline");

describe("one life: a run still lost after easing (#222)", () => {
  it("is an error, the verdict is hard, and the boss is not blamed", async () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-16/data/paper-fox/bundle.json", import.meta.url), "utf8")) as { spec: unknown };
    const { report } = await verify(parseSpec(raw.spec));
    expect(replay.humanRuns).toBe(2);
    const lost = report.issues.find((i) => i.code === "human.run_lost")!;
    expect(lost.severity).toBe("error");
    expect(lost.path).toBe("regions[1]");
    expect(lost.message).toContain("One life: the average profile lost the whole run in Ink Study, and again with its enemies' damage at");
    expect(report.human!.verdict).toBe("hard");
    expect(report.issues.some((i) => i.code === "human.stuck" || i.code === "human.run_eased")).toBe(false);
    expect(Object.keys(report.balance).filter((k) => k.startsWith("the_shredder."))).toEqual([]);
  }, 600_000);
});
