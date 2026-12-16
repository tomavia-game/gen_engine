import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { staticCheck, unreachableEndings } from "@gen/verify";
import { settleChoiceEffects } from "./choicefx";
import { STORED_FIXES } from "../../stages/repair";

const ROOT = path.join(__dirname, "../../../../..");
const bundle = (slug: string): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(ROOT, `docs/study/2026-12-14/data/${slug}/bundle.json`), "utf8")) as { spec: unknown }).spec);
const stored = (s: GameSpec) => STORED_FIXES.reduce((x, f) => f.apply(x).spec, s);
const neverSet = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.code === "flag.never_set").map((i) => i.message);
const option = (s: GameSpec, dialogue: string, node: string, starts: string) =>
  s.dialogues.find((d) => d.id === dialogue)!.nodes.find((n) => n.id === node)!.choices.find((c) => c.text.startsWith(starts))!;

describe("what a story choice does is what its option says (issue #40)", () => {
  it("Woolwind: the rules on chose_guardian and chose_sleep run on the options that name them", () => {
    const before = bundle("sky-shepherd");
    expect(neverSet(before)).toEqual(expect.arrayContaining([expect.stringMatching(/chose_guardian/), expect.stringMatching(/chose_sleep/)]));
    const s = stored(before);
    expect(neverSet(s)).toEqual([]);
    expect(unreachableEndings(s)).toEqual([]);
    const flags = (starts: string) => option(s, "rumble_talk", "pick", starts).do.filter((a) => a.do === "set_flag").map((a) => a.ref);
    expect(flags("Stay as guardian")).toEqual(expect.arrayContaining(["chose_rumble_stays", "chose_guardian"]));
    expect(flags("Sleep")).toContain("chose_sleep");
    expect(flags("Sleep")).not.toContain("chose_guardian");
  });

  it("Fog and Rye: keeping the ledger gives one Steel Vest, from the rule on the choice's flag", () => {
    const vests = (s: GameSpec) => option(s, "maggie_talk", "ledger_q", "Keep it").do.filter((a) => a.do === "give_item" && a.ref === "steel_vest").length;
    const before = bundle("cannery-row");
    expect(vests(before)).toBe(1);
    expect(before.rules.find((r) => r.id === "ledger_kept")!.do.some((a) => a.do === "give_item" && a.ref === "steel_vest")).toBe(true);
    const s = stored(before);
    expect(vests(s)).toBe(0);
    expect(s.rules.find((r) => r.id === "ledger_kept")!.do.some((a) => a.do === "give_item" && a.ref === "steel_vest")).toBe(true);
    expect(unreachableEndings(s)).toEqual([]);
  });

  it("a flag no option names is left alone; the reference games are unchanged", () => {
    for (const [name, raw] of Object.entries(OPEN_FIXTURES)) {
      const s = parseSpec(raw);
      const lines: string[] = [];
      settleChoiceEffects(s, (m) => lines.push(m));
      expect(lines, name).toEqual([]);
    }
    const s = bundle("sky-shepherd");
    s.rules.find((r) => r.id === "crown_sleep_end")!.if[0]!.ref = "chose_storm";
    const lines: string[] = [];
    settleChoiceEffects(s, (m) => lines.push(m));
    expect(lines.some((l) => /chose_storm/.test(l))).toBe(false);
  });
});
