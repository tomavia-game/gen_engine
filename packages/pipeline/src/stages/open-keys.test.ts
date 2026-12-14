/**
 * #67 through a seam the round's base already had (`openFix` in fixes.ts and @gen/verify's static
 * checks): after the step that opens locked ways, no key is left that nothing asks for. On the
 * study round's base (f6758bc6) the step opened every lock and left the keys in their chests, which
 * verify reports as `item.key_unused`; this file imports only modules present there, so it fails by
 * assertion on the base and passes once the keys go with their locks.
 */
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
