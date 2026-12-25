import { FIXTURES } from "@gen/spec/fixtures";
import { signatureFits, type GameSpec, type PowerId, type Signature } from "@gen/spec";
import { SITE_KINDS, buildWorld, siteLab } from "@gen/worldgen";
import { createSim } from "@gen/sim";
import { describe, expect, it } from "vitest";
import { Bot } from "../bot";
import { POWER_GAMES } from "../fixtures/powers";
import { playthrough } from "../playtest";
import { runLab } from "./lab";
import type { SiteRunner } from "./run";
import { HARD_TRIES, hardSiteIssues, proofIssues, proofOf } from "./stage";
import { unpowered } from "./without";

const lab = (view: "side" | "top", power: PowerId, extra: Partial<Signature> = {}): GameSpec => {
  const spec = structuredClone(view === "side" ? FIXTURES.side_emberwake! : FIXTURES.top_lanternfox!);
  Object.assign(spec, { rules: [], quests: [], items: spec.items.filter((i) => i.kind !== "ability"), win: { kind: "flag", ref: "never", n: 0, text: "" } });
  spec.signature = { name: "The Turn", rule: "", lesson: "", power, use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery", ...extra };
  return spec;
};

const kinds = SITE_KINDS.flatMap((k) => k.views.map((view) => ({ id: k.id, power: k.power, view })));

describe("a site", () => {
  it.each(kinds)("$id in $view view is passed by its plan and shut without $power", ({ id, power, view }) => {
    let built = 0;
    for (let seed = 1; seed <= 6 && built < 2; seed++) for (const [speed, jump] of [[3, 3], [1, 1]] as const) {
      const spec = lab(view, power);
      spec.player = { ...spec.player, abilities: [], speed, jump };
      const world = siteLab(spec, { kind: id, seed });
      if (!world) continue;
      built++;
      const on = runLab(spec, world, { seed });
      expect(on.passed, on.log.slice(-6).join("\n")).toBe(true);
      expect(runLab(spec, world, { seed, off: true, seconds: 30 }).passed).toBe(false);
    }
    expect(built).toBeGreaterThan(0);
  }, 60_000);
});

describe("a whole game", () => {
  it.each(Object.keys(POWER_GAMES))("%s is won through its power, and only through it", (id) => {
    const spec = POWER_GAMES[id]!;
    const seed = spec.meta.seed;
    expect(signatureFits(spec.signature!, spec.meta.view)).toBe(true);
    const world = buildWorld(spec, seed);
    const { bot, run } = playthrough(spec, world, { seed, hints: { flags: new Set(), steps: [] } });
    expect(run.result.outcome, run.log.slice(-8).join("\n")).toBe("won");
    const { proof, open } = proofOf(spec, world, bot.sites!, seed);
    expect(open).toEqual([]);
    expect(proof).toMatchObject({ finale: true, without: "blocked", regions: spec.regions.length });
    expect(proof.passed).toBe(proof.sites);
    expect(proofIssues(spec, proof, open, true)).toEqual([]);

    const without = new Bot(createSim({ spec: unpowered(spec), world, seed }), spec, { seed, hints: { flags: new Set(), steps: [] } });
    without.sites!.off = true;
    const end = 90 * 60;
    while (without.tick < end && without.state.mode !== "won") {
      const t = without.tick;
      without.decideAndStep();
      if (without.tick === t) without.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
    }
    expect(without.state.mode).not.toBe("won");
    expect(without.state.power!.passed).toEqual([]);
  }, 180_000);
});

describe("the proof", () => {
  const spec = lab("side", "world_swap");
  const good = { uses: 9, sites: 9, passed: 9, regions: 3, finale: true, without: "blocked" as const };

  it("fails a game that shows too little of its power, or can be won without it", () => {
    const codes = (p: Partial<typeof good>, open: string[] = [], won = true) => proofIssues(spec, { ...good, ...p }, open, won).map((i) => i.code);
    expect(codes({})).toEqual([]);
    expect(codes({ passed: 1, regions: 1 })).toEqual(["signature.floor"]);
    expect(codes({ finale: false })).toEqual(["signature.finale"]);
    expect(codes({}, ["ghost_walls (a_site1)"])).toEqual(["signature.bypass"]);
    const tried = (tries: number) => ({ tries: new Map([["a", { id: "a", kind: "vault", role: "test", region: "a", passed: true, tries, seconds: 9, note: "" }]]) }) as unknown as SiteRunner;
    expect(hardSiteIssues(spec, tried(HARD_TRIES)).map((i) => i.code)).toEqual(["signature.hard"]);
    expect(hardSiteIssues(spec, tried(HARD_TRIES - 1))).toEqual([]);
    expect(codes({ passed: 1, regions: 1, finale: false }, [], false)).toEqual([]);
  });
});
