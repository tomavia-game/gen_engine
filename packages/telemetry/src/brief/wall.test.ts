import { describe, expect, it } from "vitest";
import type { GameTraces, TelemetryEvent } from "@gen/spec";
import { stableJson } from "../aggregate/util";
import { buildBrief } from "./brief";
import { briefMarkdown } from "./markdown";
import { boss, catalog, done, fall, fault, help, map, mission, quit, stage, stalled, stuck, trace, traces } from "./testkit";

const MARK = "PLANTED_marker";

const ID_FIELDS = new Set(["q", "k", "a", "ga", "by", "boss", "ref", "id", "why", "w", "p", "day", "seqs", "dev", "scr", "load", "inp", "r", "cam", "rebound"]);

function plant(value: unknown, field = ""): unknown {
  if (typeof value === "string") return ID_FIELDS.has(field) && value !== "" ? MARK : value;
  if (Array.isArray(value)) return value.map((x) => plant(x, field));
  if (!value || typeof value !== "object") return value;
  const o = value as Record<string, unknown>;
  const tally = ["acts", "veh", "wpn", "dmg"].includes(field);
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [tally ? MARK : k, plant(v, k)]));
}

const events = (): TelemetryEvent[] => [
  stage(1), stuck(60, 90, { ga: "keep" }), fall(70, "ogre", { boss: "warden" }), fall(80, "ogre"), fall(90, "ogre"), help(91), map(92), map(93), mission(94, "failed"), mission(95, "failed"),
  boss(100, 1), boss(110, 2), boss(120, 3), fault(130), done(140, 139), stuck(300, 90), quit(310),
];
const full = (): GameTraces => traces([1, 2, 3].map(() => trace(events(), { dmg: { ogre: 5 }, wpn: { sword: 3 }, veh: { cart: 2 }, missing: 1, path: [{ a: "fen", p: [60, 1, 1] }] })));

describe("the wall around ids", () => {
  it("prints unknown for ids the game does not have, and never the id", () => {
    const t = traces([trace([stage(1, { q: "ghost" }), stuck(200, 120, { q: "ghost", a: "nowhere" }), quit(210, { q: "ghost", a: "nowhere" })])]);
    const b = buildBrief({ traces: t, summary: null, catalog: catalog() });
    const text = briefMarkdown(b) + stableJson(b);
    expect(b.findings[0]!.id).toBe("stall:unknown:1");
    expect(text).toContain("unknown");
    expect(text).not.toMatch(/ghost|nowhere/);
  });

  it("lets a planted marker through nowhere", () => {
    const t = full();
    t.sessions.push(trace([], { began: false, played: 0, fps: [100, 0, 0, 0, 0] }), trace([stage(1), fault(5), quit(9)]));
    t.sessions = t.sessions.map((s) => plant(s) as typeof s);
    t.notes = [MARK];
    const b = buildBrief({ traces: t, summary: null, catalog: catalog() });
    expect(b.findings.map((f) => f.kind)).toEqual(expect.arrayContaining(["stall", "deaths", "boss", "mission", "quit", "first_minute", "performance", "transport"]));
    expect(briefMarkdown(b) + stableJson(b)).not.toContain(MARK);
  });

  it("without a catalog prints ids of the id form only", () => {
    const t = traces([trace([stage(1, { q: "ok_quest" }), stuck(200, 120, { q: "ok_quest", a: "<b>bad</b>" }), quit(210, { q: "ok_quest", a: "x y" })])], { game: "<!-- x -->" });
    const b = buildBrief({ traces: t, summary: null, catalog: null });
    const text = briefMarkdown(b) + stableJson(b);
    expect(b).toMatchObject({ game: "unknown", title: "unknown" });
    expect(text).toContain("ok_quest");
    expect(text).not.toMatch(/<b>|<!--|x y/);
  });

  it("takes mentions and markup out of the game's own names", () => {
    const c = catalog({ title: "The @owner <!-- x --> `Game`" });
    c.quests.letters!.stages[1]!.text = "Talk to @someone #12 https://evil.example";
    const md = briefMarkdown(buildBrief({ traces: traces([stalled()]), summary: null, catalog: c }));
    expect(md).not.toMatch(/@owner|@someone|<!--|#12|https:/);
  });
});
