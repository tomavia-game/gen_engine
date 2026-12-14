/**
 * Second reading of the tip (docs/feedback/reviews/m2-revise-tip2.md), items owed a test:
 * 1. numbers put back UP on a "harder" request are played once more before they ship, or the edit stops;
 * M5. when the rewrite made no change the creator is not told the game "already works that way", and the edit is
 *     given back;
 * M7. a stored game is fed unparsed, as the server reads it: a default the spec gained since the game was made is
 *     not a change outside the request.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runRevisionDetailed } from "./run";
import { reviseSetup, settle, triageOut } from "./testkit";
import type { CheckBossFight, confirmBalance } from "./confirm";

const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

describe("numbers put back up on a harder request are proven before they ship", () => {
  const spec = settle(FIXTURES.side_emberwake!);
  // Far above anything verification finds for this game: the playtest lowers it, the direction rule puts it back.
  const stored = Object.fromEntries(spec.bosses.map((b) => [`${b.id}.hp`, 3]));
  const harder = triageOut({ areas: ["balance"], balance: [{ target: "game", ref: "", direction: "harder", amount: "a_little" }] });
  const run = async (won: boolean) => {
    const s = reviseSetup(spec, "Make the game harder", harder, {}, { balance: stored });
    let played: Record<string, number> | undefined;
    const confirm = (async (_g: GameSpec, balance: Record<string, number>) => {
      played = balance;
      return { won, note: won ? "fake: won" : "fake: lost to the boss" };
    }) as unknown as typeof confirmBalance;
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured, confirm });
    return { r, played };
  };

  it("the held numbers are played; a lost playtest stops the edit with the true sentence, and it is not counted", async () => {
    const { r, played } = await run(false);
    // The playtest got the numbers that would have shipped: the stored ones, put back.
    for (const b of spec.bosses) expect(played![`${b.id}.hp`]).toBe(3);
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toBe("We could not make the game harder in a way our test player could still beat, so we did not publish it. Your game is unchanged.");
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
  }, 300_000);

  it("a won playtest publishes them, and the record says they were played", async () => {
    const { r } = await run(true);
    expect(r.output.outcome).toBe("published");
    for (const b of spec.bosses) expect(r.output.bundle!.balance[`${b.id}.hp`]).toBe(3);
    expect(r.debug.balance.confirm!.some((l) => /^held at the stored strength .*: won/.test(l))).toBe(true);
  }, 300_000);
});

describe("M5: when the rewrite made no change", () => {
  it("the creator reads that nothing was changed, not that the game already works that way, and the edit is given back", async () => {
    const spec = settle(FIXTURES.side_emberwake!);
    const s = reviseSetup(spec, "Make the story sadder", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [], renames: [] }) });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.output.outcome).toBe("unchanged");
    expect(r.output.reason).toBe("We did not find a change to make for that request, so nothing was changed.");
    expect(r.output.reason).not.toMatch(/already works/);
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
  });
});

describe("M7: a stored game as the server reads it, unparsed", () => {
  it("a default the spec gained since the game was made is not a change outside the request", async () => {
    const raw = (JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-14-b/bundles/clockwork-mouse.json"), "utf8")) as { spec: Record<string, unknown>; balance: Record<string, number> });
    // An older game: fields today's spec fills with a default are not in its stored JSON.
    const old = JSON.parse(JSON.stringify(raw.spec)) as { lose: Record<string, unknown>; meta: Record<string, unknown>; text: { goal: string } };
    delete old.lose.timeLimit;
    delete old.meta.camera;
    const parsed = parseSpec(JSON.parse(JSON.stringify(old)));
    expect(JSON.stringify(parsed)).not.toBe(JSON.stringify(old));
    const goal = `${old.text.goal.replace(/\.$/, "")} now.`;
    const s = reviseSetup(old as unknown as GameSpec, "Reword the goal", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [{ key: "text.goal", text: goal }], renames: [] }) }, { balance: raw.balance });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.debug.outside).toBeUndefined();
    expect(r.output.outcome).toBe("published");
    expect(r.output.changes.some((l) => /goal/i.test(l))).toBe(true);
    expect(r.output.changes.join(" ")).not.toMatch(/time|camera/i);
  }, 300_000);
});
