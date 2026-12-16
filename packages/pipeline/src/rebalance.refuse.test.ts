/**
 * The refusals of rebalanceBundle, with verification replaced by crafted reports (the real
 * verify is exercised by rebalance.test.ts on the Bit Bounce bundle).
 */
import { describe, expect, it, vi } from "vitest";
import { parseSpec, type GameBundle, type GameSpec, type HumanReport, type VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";

const next: { report?: VerifyReport; spec?: (s: GameSpec) => GameSpec; options?: (o: { staticOnly?: boolean; known?: string[] }) => void; reportOf?: (s: GameSpec, o: { staticOnly?: boolean; known?: string[] }) => VerifyReport } = {};
vi.mock("./adapters/verify", () => ({
  runVerify: async (spec: GameSpec, options: { staticOnly?: boolean; known?: string[] } = {}) => {
    next.options?.(options);
    if (next.reportOf) {
      const r = next.reportOf(spec, options);
      // Known conditions are carried as warnings, as the real verify does.
      for (const i of r.issues) if (options.known?.includes(`${i.code}|${i.path}`)) i.severity = "warn";
      return { spec, report: r };
    }
    return { spec: next.spec ? next.spec(spec) : spec, report: next.report! };
  },
}));
const { rebalanceBundle, reverify, RebalanceError } = await import("./rebalance");

const spec = Object.values(FIXTURES).find((s) => !s.open)!;
const bundle: GameBundle = { spec, assets: { base: "", slots: {}, assets: [] } as unknown as GameBundle["assets"], balance: { "boss.hp": 2 } };
const human = (verdict: "ok" | "hard"): HumanReport => ({
  version: 1, difficulty: "standard", profile: "average", seeds: 3,
  bosses: [{ ref: "boss", tries: verdict === "ok" ? 2 : 7, wonShare: verdict === "ok" ? 1 : 0.3, firstTryShare: 0, seconds: 50, hpLostPct: 70, verdict }],
  regions: [], stages: {}, tightJumps: 0, minutes: 5, verdict, line: "x", ms: 10,
} as unknown as HumanReport);
const report = (over: Partial<VerifyReport> = {}): VerifyReport => ({
  ok: true, issues: [], playtests: [{ outcome: "won" } as unknown as VerifyReport["playtests"][number]], balance: {}, checklist: [], ms: 1, human: human("ok"), ...over,
});

async function codeOf(p: Promise<unknown>): Promise<string> {
  const e = await p.catch((err: unknown) => err);
  expect(e).toBeInstanceOf(RebalanceError);
  return (e as InstanceType<typeof RebalanceError>).code;
}

describe("rebalanceBundle refuses", () => {
  it("a game with a blocking error", async () => {
    next.spec = undefined;
    next.report = report({ issues: [{ code: "playtest.softlock", severity: "error", path: "", message: "stuck" }] });
    expect(await codeOf(rebalanceBundle(bundle))).toBe("unplayable");
  });

  it("a game the bot never won", async () => {
    next.report = report({ playtests: [{ outcome: "softlock" } as unknown as VerifyReport["playtests"][number]] });
    expect(await codeOf(rebalanceBundle(bundle))).toBe("unplayable");
  });

  it("a game nobody played", async () => {
    next.report = report({ playtests: [] });
    expect(await codeOf(rebalanceBundle(bundle))).toBe("not_played");
  });

  it("a boss the human profile still finds hard", async () => {
    next.report = report({ human: human("hard") });
    expect(await codeOf(rebalanceBundle(bundle))).toBe("boss_hard");
  });

  it("a spec verification changed, unless the caller accepts the fixed spec", async () => {
    next.report = report();
    next.spec = (s) => parseSpec({ ...s, meta: { ...s.meta, minutes: s.meta.minutes + 1 } });
    expect(await codeOf(rebalanceBundle(bundle))).toBe("spec_changed");
    const out = await rebalanceBundle(bundle, { acceptSpecFixes: true });
    expect(out.bundle.spec.meta.minutes).toBe(spec.meta.minutes + 1);
    expect(out.changed).toBe(true);
    // reverify runs on with the repaired spec and says what the repair was ("passes after a code repair").
    next.report = report({ issues: [{ code: "ramp.step", severity: "warn", path: "regions[1]", message: "The second region was far harder than the first; its difficulty was lowered.", fixed: true }] });
    const re = await reverify(bundle, {});
    expect(re.ok).toBe(true);
    expect(re.bundle!.spec.meta.minutes).toBe(spec.meta.minutes + 1);
    expect(re.repaired).toEqual(["The second region was far harder than the first; its difficulty was lowered."]);
    // Still not proven after the repair: a refusal with codes, as for any game.
    next.report = report({ playtests: [{ outcome: "softlock" } as unknown as VerifyReport["playtests"][number]] });
    expect((await reverify(bundle, {})).ok).toBe(false);
    // Nothing needed repairing: no `repaired`.
    next.spec = undefined;
    next.report = report();
    expect((await reverify(bundle, {})).repaired).toBeUndefined();
  });

  it("nothing when the balance and the record come out the same (apart from the time taken)", async () => {
    next.report = report({ balance: { "boss.hp": 2 } });
    const first = await rebalanceBundle(bundle);
    expect(first.changed).toBe(true); // the bundle had no human record
    next.report = report({ balance: { "boss.hp": 2 }, human: { ...human("ok"), ms: 999 } });
    const second = await rebalanceBundle(first.bundle);
    expect(second.changed).toBe(false);
    expect(second.bundle.spec).toBe(first.bundle.spec);
  });

  it("keeps the creator's bias keys it does not set", async () => {
    next.report = report({ balance: { "boss.hp": 1.5 } });
    const out = await rebalanceBundle({ ...bundle, balance: { "boss.hp": 2, "bias.boss.hp": 0.8, "bias.boss.damage": 1.2 } });
    expect(out.bundle.balance).toEqual({ "boss.hp": 1.5, "bias.boss.hp": 0.8, "bias.boss.damage": 1.2 });
    next.report = report({ balance: { "boss.hp": 1.5 }, human: { ...human("ok"), ms: 5 } });
    expect((await rebalanceBundle(out.bundle)).changed).toBe(false);
  });

  it("applies the creator's bias again to the fresh numbers and keeps every bias key (a republish never drops it)", async () => {
    const id = spec.bosses[0]!.id;
    // As stored: verify's x2 health with the creator's x0.8 already in it (1.6), and their x1.2 damage on x1.
    const stored = { [`${id}.hp`]: 1.6, [`${id}.damage`]: 1.2, [`bias.${id}.hp`]: 0.8, [`bias.${id}.damage`]: 1.2, "bias.gone_boss.hp": 0.64 };
    // Verify starts from no stored balance: its fresh numbers carry no bias.
    next.report = report({ balance: { [`${id}.hp`]: 1.5 } });
    const out = await rebalanceBundle({ ...bundle, balance: stored });
    expect(out.bundle.balance).toEqual({ [`${id}.hp`]: 1.2, [`${id}.damage`]: 1.2, [`bias.${id}.hp`]: 0.8, [`bias.${id}.damage`]: 1.2, "bias.gone_boss.hp": 0.64 });
    // Re-balanced again with the same fresh numbers: the bias is not applied twice, and nothing changed.
    next.report = report({ balance: { [`${id}.hp`]: 1.5 }, human: { ...human("ok"), ms: 7 } });
    const again = await rebalanceBundle(out.bundle);
    expect(again.bundle.balance).toEqual(out.bundle.balance);
    expect(again.changed).toBe(false);
  });

  describe("never ships a number harder than published (R1)", () => {
    const id = spec.bosses[0]!.id;
    it("keeps published numbers easier than a fresh search, and says so; nothing else changed means not changed", async () => {
      const stored = { [`${id}.hp`]: 0.8, [`${id}.damage`]: 0.18 };
      next.report = report({ balance: { [`${id}.hp`]: 1.2, [`${id}.damage`]: 0.4 }, human: { ...human("ok"), ms: 3 } });
      const out = await rebalanceBundle({ ...bundle, balance: stored, human: human("ok") });
      expect(out.bundle.balance).toEqual(stored);
      expect(out.kept).toEqual([`${id}.damage`, `${id}.hp`]);
      expect(out.changed).toBe(false);
      const r = await reverify({ ...bundle, balance: stored }, {});
      expect(r.ok).toBe(true);
      expect(r.notes).toContain(`${id}: kept as published: damage x0.18, hp x0.8 (the new measurement, at numbers at least as hard, is the record).`);
    });
    it("takes a fresh search that is easier", async () => {
      next.report = report({ balance: { [`${id}.hp`]: 0.6, "spark.damage": 0.5 } });
      const out = await rebalanceBundle({ ...bundle, balance: { [`${id}.hp`]: 1.4, [`${id}.damage`]: 1.3, "spark.damage": 0.7 } });
      expect(out.bundle.balance).toEqual({ [`${id}.hp`]: 0.6, "spark.damage": 0.5 });
      expect(out.kept).toEqual([]);
      expect(out.changed).toBe(true);
    });
    it("takes the easier of the two per number (mixed), with the creator's bias divided out and put back", async () => {
      next.report = report({ balance: { [`${id}.hp`]: 1.81, [`${id}.damage`]: 0.46 } });
      const plain = await rebalanceBundle({ ...bundle, balance: { [`${id}.hp`]: 1.5 } });
      expect(plain.bundle.balance).toEqual({ [`${id}.hp`]: 1.5, [`${id}.damage`]: 0.46 });
      expect(plain.kept).toEqual([`${id}.hp`]);
      // Published hp x1.2 is x1.5 with the creator's x0.8 in it: x1.5 is kept against x1.81, and the bias goes back on.
      const biased = await rebalanceBundle({ ...bundle, balance: { [`${id}.hp`]: 1.2, [`bias.${id}.hp`]: 0.8 } });
      expect(biased.bundle.balance).toEqual({ [`${id}.hp`]: 1.2, [`${id}.damage`]: 0.46, [`bias.${id}.hp`]: 0.8 });
    });
    it("takes the fresh, harder numbers when a harder difficulty was asked for", async () => {
      next.report = report({ balance: { [`${id}.hp`]: 1.2, [`${id}.damage`]: 0.4 } });
      const out = await rebalanceBundle({ ...bundle, spec: { ...spec, meta: { ...spec.meta, difficulty: "standard" } }, balance: { [`${id}.hp`]: 0.8, [`${id}.damage`]: 0.18 } }, { difficulty: "tough" });
      expect(out.bundle.balance).toEqual({ [`${id}.hp`]: 1.2, [`${id}.damage`]: 0.4 });
      expect(out.kept).toEqual([]);
      // An easier difficulty asked for still never ships harder numbers.
      const easier = await rebalanceBundle({ ...bundle, spec: { ...spec, meta: { ...spec.meta, difficulty: "standard" } }, balance: { [`${id}.hp`]: 0.8 } }, { difficulty: "relaxed" });
      expect(easier.bundle.balance[`${id}.hp`]).toBe(0.8);
    });
  });

  it("reverify answers ok:false with the reason instead of throwing", async () => {
    next.spec = undefined;
    next.report = report({ human: human("hard") });
    const hard = await reverify(bundle, {});
    expect(hard.ok).toBe(false);
    expect(hard.bundle).toBeUndefined();
    expect(hard.notes[0]).toMatch(/still finds boss too hard/);
    // Codes for the republish report: verification's own blocking codes, or the refusal's when it named none.
    expect(hard.codes!.length).toBeGreaterThan(0);
    expect(hard.codes!.every((c) => /^[a-z_]+\.[a-z_.]+$/.test(c))).toBe(true);
    next.report = report({ human: human("hard"), issues: [{ code: "human.boss_hard", severity: "error", path: "bosses[0]", message: "too hard" }] });
    expect((await reverify(bundle, {})).codes).toEqual(["human.boss_hard"]);
    next.report = report({ playtests: [{ outcome: "softlock" } as unknown as VerifyReport["playtests"][number]] });
    expect((await reverify(bundle, {})).ok).toBe(false);
  });
});

describe("reverify carries what a stored open world already had", () => {
  it("a condition of a newer check is passed to verification as known and named in the notes; other errors are not", async () => {
    const open = parseSpec(structuredClone(Object.values(FIXTURES).find((s) => s.open)!));
    const calls: { staticOnly?: boolean; known?: string[] }[] = [];
    next.options = (o) => calls.push(o);
    next.report = report({
      human: undefined,
      issues: [
        { code: "open.companion_early", severity: "error", path: "open.life.companions[1].after", message: "x" },
        { code: "win.unreachable", severity: "error", path: "win", message: "y" },
      ],
      playtests: [{ outcome: "won", questsDone: open.quests.map((q) => q.id), stagesDone: {} } as unknown as VerifyReport["playtests"][number]],
    });
    const re = await reverify({ ...bundle, spec: open, balance: {} }, {});
    next.options = undefined;
    expect(calls.find((c) => !c.staticOnly)?.known).toEqual(["open.companion_early|open.life.companions[1].after"]);
    // The mocked report keeps win.unreachable an error, so this game is still refused: only the listed codes are carried.
    expect(re.ok).toBe(false);
  });
});

describe("reverify repairs a stored open world before it verifies", () => {
  it("an open world whose win is not its finale is verified, and returned, with the finale as its win", async () => {
    const open = parseSpec(structuredClone(Object.values(FIXTURES).find((s) => s.open)!));
    const finale = open.quests.find((q) => q.mission?.kind === "finale")!;
    const other = open.quests.find((q) => q.id !== finale.id)!;
    const broken: GameSpec = { ...open, win: { ...open.win, kind: "quest", ref: other.id } };
    let seen: GameSpec | undefined;
    next.spec = (s) => ((seen = s), s);
    next.report = report({ human: undefined, playtests: [{ outcome: "won", questsDone: open.quests.map((q) => q.id), stagesDone: {} } as unknown as VerifyReport["playtests"][number]] });
    const re = await reverify({ ...bundle, spec: broken, balance: {} }, {});
    next.spec = undefined;
    // Verification got the repaired spec, not the stored one.
    expect(seen!.win.ref).toBe(finale.id);
    expect(re.ok).toBe(true);
    expect(re.bundle!.spec.win.ref).toBe(finale.id);
    expect(re.repaired?.length).toBeGreaterThan(0);
  });
});

describe("reverify brings a stored open world forward with the compile settles (STORED_FIXES)", () => {
  /** The city with an enemy kind two factions list (open.faction_shared_member), as a stored game may have it. */
  const shared = (): GameSpec => {
    const open = parseSpec(structuredClone(Object.values(FIXTURES).find((s) => s.open && (s.factions ?? []).length >= 2)!));
    const [a, b] = open.factions!;
    b!.members = [...b!.members, a!.members[0]!];
    return open;
  };
  const won = (s: GameSpec) => [{ outcome: "won", questsDone: s.quests.map((q) => q.id), stagesDone: {} } as unknown as VerifyReport["playtests"][number]];
  const both = (x: GameSpec, m: string) => x.factions!.filter((f) => f.members.includes(m)).length > 1;
  const sharedIssue = { code: "open.faction_shared_member", severity: "error" as const, path: "factions[1].members[0]", message: "x" };

  it("verifies the settled game and returns it when it passes", async () => {
    const s = shared();
    const member = s.factions![0]!.members[0]!;
    // The check reports the condition while the game still has it.
    const reportOf = (x: GameSpec) => report({ human: undefined, playtests: won(x), issues: both(x, member) ? [sharedIssue] : [] });
    const re = await reverifyWith(s, reportOf);
    expect(re.ok).toBe(true);
    expect(both(re.bundle!.spec, member)).toBe(false);
  });

  it("keeps the game as stored, with the condition listed, when the settled game fails its playtest", async () => {
    const s = shared();
    const member = s.factions![0]!.members[0]!;
    const reportOf = (x: GameSpec, o: { staticOnly?: boolean }) => {
      const has = both(x, member);
      // The settled game's playtest fails (as Fog and Rye's did: a settle moved who drives where).
      if (!has && !o.staticOnly) return report({ human: undefined, playtests: [{ outcome: "softlock" } as unknown as VerifyReport["playtests"][number]], issues: [{ code: "playtest.open_mission_stuck", severity: "error", path: "", message: "stuck" }] });
      return report({ human: undefined, playtests: won(x), issues: has ? [sharedIssue] : [] });
    };
    const re = await reverifyWith(s, reportOf);
    expect(re.ok).toBe(true);
    expect(both(re.bundle!.spec, member)).toBe(true);
    expect(re.notes.join(" ")).toMatch(/The code repairs of the newer checks were not kept: with them the playtest failed \(playtest.open_mission_stuck\)/);
    // The same facts as fields, so a reader does not depend on the wording of the notes.
    expect(re.repairsNotKept).toBe(true);
    expect(re.conditions?.length).toBeGreaterThan(0);
  });
});

/** reverify with a report computed from the spec and options verification gets. */
describe("one republish where both rules apply (R1 and the repaired list)", () => {
  it("a settle changes a group AND the fresh balance is harder: the published number is kept and said, and the group change is named", async () => {
    const s = parseSpec(structuredClone(Object.values(FIXTURES).find((x) => x.open && (x.factions ?? []).length >= 2)!));
    const [a, b] = s.factions!;
    const member = a!.members[0]!;
    b!.members = [...b!.members, member];
    const boss = s.bosses[0]!.id;
    const published = { [`${boss}.hp`]: 0.8 };
    const both = (x: GameSpec) => x.factions!.filter((f) => f.members.includes(member)).length > 1;
    next.reportOf = (x) => report({
      human: undefined,
      balance: { [`${boss}.hp`]: 1.2 },
      playtests: [{ outcome: "won", questsDone: x.quests.map((q) => q.id), stagesDone: {} } as unknown as VerifyReport["playtests"][number]],
      issues: both(x) ? [{ code: "open.faction_shared_member", severity: "error" as const, path: "factions[1].members[0]", message: "x" }] : [],
    });
    let re;
    try {
      re = await reverify({ ...bundle, spec: s, balance: published }, {});
    } finally {
      next.reportOf = undefined;
    }
    expect(re.ok).toBe(true);
    // R1: the published number stays, and the notes say so.
    expect(re.bundle!.balance[`${boss}.hp`]).toBe(0.8);
    expect(re.notes.some((n) => n.startsWith(`${boss}: kept as published: hp x0.8`))).toBe(true);
    // The settle's change is in the game returned and has its own line; never "nothing a player sees changed".
    expect(both(re.bundle!.spec)).toBe(false);
    expect(re.repaired?.some((l) => / no longer fight for /.test(l))).toBe(true);
    expect(re.repaired?.join(" ")).not.toMatch(/nothing a player sees changed/);
  });
});

async function reverifyWith(s: GameSpec, reportOf: NonNullable<typeof next.reportOf>) {
  next.reportOf = reportOf;
  try {
    return await reverify({ ...bundle, spec: s, balance: {} }, {});
  } finally {
    next.reportOf = undefined;
  }
}
