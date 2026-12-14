/**
 * The human stage with a calibration from real play: it says what moved (`human.calibrated`), and with
 * the empty file it does exactly what it does without one.
 */
import { describe, expect, it } from "vitest";
import { EMPTY_CALIBRATION, type Calibration } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../../pipeline";

// Stream H's simple blocks (cast: this branch's `Calibration` may not declare them yet).
const people = { ...EMPTY_CALIBRATION, generatedAt: "2026-12-14T00:00:00.000Z", sessions: 120, games: 4, pace: { go: { ratio: 1.2, n: 80 } } } as Calibration;

describe("human stage with a calibration", () => {
  it("reports which parameters moved; the empty file changes nothing", async () => {
    const spec = () => structuredClone(FIXTURES.top_lanternfox!);
    const plain = (await verify(spec())).report;
    const empty = (await verify(spec(), { human: { calibration: EMPTY_CALIBRATION } })).report;
    expect(empty.issues.some((i) => i.code === "human.calibrated")).toBe(false);
    expect({ ...empty.human, ms: 0 }).toEqual({ ...plain.human, ms: 0 });
    expect(empty.balance).toEqual(plain.balance);

    const cal = (await verify(spec(), { human: { calibration: people } })).report;
    const note = cal.issues.find((i) => i.code === "human.calibrated");
    expect(note?.severity).toBe("info");
    expect(note?.message).toMatch(/average profile .*120 play sessions.*detour x1\.2/);
    expect(cal.human).toBeDefined();
  }, 180_000);
});
