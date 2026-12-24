/** A giver's repeat line that follows the quest (#138), on the shipped Pearls in the Snow (Mrs. Hale). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { staticCheck } from "@gen/verify";
import { followingRepeats, REPEAT_CAP } from "./repeats";

const bundle = JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url)), "utf8"));
const heron = (): GameSpec => parseSpec(JSON.parse(JSON.stringify(bundle.spec ?? bundle)));
const errors = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code);

describe("a giver's repeat line follows the quest (#138)", () => {
  it("Mrs. Hale: after the glove is shown to Lady Vane she sends the player for the Fake Pearl, not the glove", () => {
    const s = heron();
    const before = errors(s);
    followingRepeats(s, () => {});
    const out = parseSpec(s);
    const d = out.dialogues.find((x) => x.id === "mrs_hale_talk")!;
    // The finished quest's own line still comes first.
    expect(d.starts[0]!.node).toBe("after");
    // Stage 3 ("Show the Torn Glove to Lady Vane") sets its flag, and that flag starts the step after it.
    const q = out.quests.find((x) => x.id === "find_the_pearls")!;
    expect(q.stages[2]!.then.some((a) => a.do === "set_flag" && a.ref === "find_the_pearls_s3_done")).toBe(true);
    const start = d.starts.find((st) => st.if.some((c) => c.ref === "find_the_pearls_s3_done"))!;
    expect(d.nodes.find((n) => n.id === start.node)!.text).toBe("Find the Fake Pearl in Lady Vane's room.");
    // Latest stage first, the old repeat after them.
    const order = d.starts.map((st) => st.if.find((c) => c.test === "flag")?.ref ?? st.node);
    expect(order.indexOf("find_the_pearls_s6_done")).toBeLessThan(order.indexOf("find_the_pearls_s3_done"));
    expect(order.indexOf("find_the_pearls_s3_done")).toBeLessThan(order.indexOf("met_hale"));
    expect(d.starts.filter((st) => st.if.some((c) => /_done$/.test(c.ref) && c.test === "flag")).length).toBeLessThanOrEqual(REPEAT_CAP);
    expect(errors(out).filter((c) => !before.includes(c))).toEqual([]);
  });

  it("a fixture's giver gets a closing line when the quest is done, and the game stays solvable", () => {
    const s = structuredClone(FIXTURES.top_lanternfox!);
    const before = errors(s);
    const log: string[] = [];
    followingRepeats(s, (m) => log.push(m));
    expect(log.length).toBeGreaterThan(0);
    expect(errors(parseSpec(s)).filter((c) => !before.includes(c))).toEqual([]);
  });

  it("compiling a game that already has them adds none twice", () => {
    const s = heron();
    followingRepeats(s, () => {});
    const once = structuredClone(s.dialogues);
    followingRepeats(s, () => {});
    expect(s.dialogues).toEqual(once);
  });
});
