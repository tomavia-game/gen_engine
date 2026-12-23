import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { staticCheck } from "@gen/verify";
import { openFix } from "./fixes";

describe("#67: no key to nothing after the open step", () => {
  it("Lanternfox: every key gate opens, and no item.key_unused is left", () => {
    const authored = JSON.parse(JSON.stringify(FIXTURES.top_lanternfox)) as GameSpec;
    expect(staticCheck(authored).issues.filter((i) => i.code === "item.key_unused")).toEqual([]);
    const out = openFix.apply(authored).spec;
    expect(out.regions.flatMap((r) => r.connections).some((c) => c.gate?.kind === "key")).toBe(false);
    expect(staticCheck(out).issues.filter((i) => i.code === "item.key_unused" && !i.fixed).map((i) => i.message)).toEqual([]);
  });
});
