import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { balanceLines } from "./changes-lost";

/**
 * Issue #48, seen again in round C: auto-balance raised what four enemies deal by a quarter and
 * lowered a boss's, and the creator's list of changes said nothing; a real player lost a life to
 * four of those hits. The stored bundles of that round are read here as they shipped.
 */
const stored = (slug: string): { spec: GameSpec; balance: Record<string, number> } => {
  const j = JSON.parse(readFileSync(new URL(`../../../../docs/study/2026-12-16/data/${slug}/bundle.json`, import.meta.url), "utf8"));
  return { spec: parseSpec(j.spec), balance: j.balance };
};

describe("what the playtests changed about how hard things hit is told (issue #48)", () => {
  it("tide-knight: the four enemies that hit harder and the boss that hits softer are each named", () => {
    const { spec, balance } = stored("tide-knight");
    expect(balance).toEqual({ "reef_eelet.damage": 1.25, "puff_puffer.damage": 1.25, "barnacle_spitter.damage": 1.25, "shellback_crab.damage": 1.25, "old_clacker.damage": 0.77 });
    expect(balanceLines(spec, balance)).toEqual([
      '"Reef Eelet", "Puff Puffer", "Barnacle Spitter" and "Shellback Crab" hit harder than written (about a quarter more damage each hit): the playtest found them too easy for the difficulty you chose.',
      '"Old Clacker" hits softer than written (about a quarter less damage each hit): the playtest found it too hard for the difficulty you chose.',
    ]);
  });

  it("sunken-library: the two enemies whose hits went up are told, beside the boss", () => {
    const { spec, balance } = stored("sunken-library");
    const lines = balanceLines(spec, balance);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^"[^"]+" and "[^"]+" hit harder than written \(about a quarter more damage each hit\)/);
    expect(lines[1]).toMatch(/hits softer than written/);
  });

  it("health and helpers have their own lines; a multiplier near one, an unknown id or stat, and no balance say nothing", () => {
    const { spec } = stored("tide-knight");
    const boss = spec.bosses[0]!;
    const enemy = spec.enemies[0]!;
    expect(balanceLines(spec, { [`${boss.id}.hp`]: 0.6, [`${boss.id}.minions`]: 0.5, [`${enemy.id}.hp`]: 1.5 })).toEqual([
      `"${enemy.name}" takes more hits to beat than written (about half more health): the playtest found it too easy for the difficulty you chose.`,
      `"${boss.name}" takes fewer hits to beat than written (about a third less health): the playtest found it too hard for the difficulty you chose.`,
      `"${boss.name}" calls fewer helpers into the fight than written: the playtest found it too hard for the difficulty you chose.`,
    ]);
    expect(balanceLines(spec, { [`${enemy.id}.damage`]: 1.04, "nobody.damage": 2, [`${enemy.id}.speed`]: 2, plain: 2 })).toEqual([]);
    expect(balanceLines(spec, undefined)).toEqual([]);
    expect(balanceLines(spec, {})).toEqual([]);
  });

  it("hazards that hurt less have a line of their own (#301)", () => {
    const { spec } = stored("tide-knight");
    expect(balanceLines(spec, { "hazard.damage": 0.5 })).toEqual(["The game's hazards (spikes, pits and traps) hurt less than written (about half less damage each time): the playtest found them too hard for the difficulty you chose."]);
    expect(balanceLines(spec, { "hazard.damage": 1 })).toEqual([]);
  });

  it("no line names a number a player cannot read, an id, or a claim about people", () => {
    const { spec, balance } = stored("tide-knight");
    for (const l of balanceLines(spec, balance)) {
      expect(l).not.toMatch(/\d|_|average player|people/);
    }
  });
});
