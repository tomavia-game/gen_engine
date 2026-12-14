/** VerifyOptions.known: a condition the stored game already had is a warning, and nothing else is. */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec } from "@gen/spec";
import { verify } from "./pipeline";

describe("known conditions of a stored game", () => {
  it("an error with a known key is reported as a warning; the same error without it stays an error", async () => {
    const s = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    s.factions!.find((f) => f.id === "nightjar")!.members.push("gull_hook");
    const plain = await verify(s, { staticOnly: true });
    const hit = plain.report.issues.find((i) => i.code === "open.faction_shared_member")!;
    expect(hit.severity).toBe("error");
    expect(plain.report.ok).toBe(false);
    const known = await verify(s, { staticOnly: true, known: [`${hit.code}|${hit.path}`, "win.unreachable|win"] });
    const now = known.report.issues.find((i) => i.code === "open.faction_shared_member")!;
    expect(now.severity).toBe("warn");
    expect(now.hint).toMatch(/already had this/);
    expect(known.report.ok).toBe(true);
  });
});
