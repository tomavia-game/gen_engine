/**
 * A republish check verifies as a build does (code review 5, h11 and e13): the same play calibration from the host's
 * play data, the same PIPELINE_HUMAN switch, and a bounded clock for the human stage. Without the calibration, every
 * check would report new numbers once the calibration file has data, and applying them would remove it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMPTY_CALIBRATION, type Calibration, type GameBundle, type GameSpec } from "@gen/spec";
import { playCalibration } from "./calibration";
import { rebalanceBundle, reverify, reverifyClockMs, reverifyHuman, sameBalance, sameHuman } from "./rebalance";

const raw = JSON.parse(readFileSync(new URL("../../verify/src/dynamic/human/fixtures/bitbounce.v1.json", import.meta.url), "utf8")) as { spec: GameSpec; balance: Record<string, number> };
const ASSETS = { base: "https://cdn.example/lib", slots: { "player.idle": "x" }, assets: [] } as unknown as GameBundle["assets"];
const shipped = (): GameBundle => ({ spec: raw.spec, assets: ASSETS, balance: raw.balance });

/** Non-empty play data of H's shape (as calibration.test.ts): people slower than the profile, beating standard bosses late. */
const data = {
  ...EMPTY_CALIBRATION, generatedAt: "2026-12-14T00:00:00.000Z", sessions: 120, games: 4,
  pace: { go: { ratio: 1.2, n: 80 } },
  bossesByDifficulty: { standard: { wonByAttempt: [0.05, 0.1, 0.15, 0.2, 0.15, 0.1, 0.05, 0.05], quit: 0.15, n: 90 } },
  fallsByDifficulty: { standard: { per10min: 1.6, n: 120 } },
};
const play = { playData: async () => ({ calibration: data }) };

describe("the republish check's verification options", () => {
  it("carry the calibration a build reads from the same play data, and the human stage's clock", async () => {
    const h = await reverifyHuman(raw.spec, {}, play);
    const build = await playCalibration({ env: {}, playData: play.playData });
    expect(build).toBeDefined();
    expect(h.calibration).toEqual(build);
    expect(h.clockMs).toBe(reverifyClockMs(raw.spec));
    expect(h.off).toBeUndefined();
  });

  it("follow the host's switches: no play data, PIPELINE_TELEMETRY=0, PIPELINE_HUMAN=0", async () => {
    expect((await reverifyHuman(raw.spec, {})).calibration).toBeUndefined();
    expect((await reverifyHuman(raw.spec, { PIPELINE_TELEMETRY: "0" }, play)).calibration).toBeUndefined();
    expect(await reverifyHuman(raw.spec, { PIPELINE_HUMAN: "0" }, play)).toEqual({ off: true });
  });

  it("a check with play data verifies with it: the same numbers as a re-balance given that calibration, and it says so", async () => {
    const out = await reverify(shipped(), {}, play);
    expect(out.ok, out.notes.join(" | ")).toBe(true);
    expect(out.notes.some((n) => /adjusted to how people really play \(120 play sessions\)/.test(n))).toBe(true);
    const cal = (await playCalibration({ env: {}, playData: play.playData })) as Calibration;
    const direct = await rebalanceBundle(shipped(), { acceptSpecFixes: true, human: { calibration: cal, clockMs: reverifyClockMs(raw.spec) } });
    expect(sameBalance(out.bundle!.balance, direct.bundle.balance)).toBe(true);
    expect(sameHuman(out.bundle!.human, direct.bundle.human)).toBe(true);
  }, 300_000);
});
