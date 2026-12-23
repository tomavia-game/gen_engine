import { describe, expect, it } from "vitest";
import { fixture } from "../testkit";
import { verify } from "../pipeline";

describe("a side-view hero who starts with no special move (#291)", () => {
  it("is played and won by the test player, not crashed on", async () => {
    const spec = fixture("side_emberwake");
    spec.player.abilities = [];
    const { report } = await verify(spec);
    const codes = report.issues.map((i) => i.code);
    expect(report.playtests.map((p) => p.error)).toEqual(report.playtests.map(() => undefined));
    expect(codes).not.toContain("playtest.bot_error");
    expect(codes).not.toContain("verify.stage_failed");
    expect(report.playtests[0]?.outcome).toBe("won");
    expect(report.ok).toBe(true);
  }, 240_000);
});
