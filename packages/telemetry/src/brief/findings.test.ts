import { describe, expect, it } from "vitest";
import type { FindingKind, GameBrief, SessionTrace } from "@gen/spec";
import { GameBrief as GameBriefSchema } from "@gen/spec";
import { buildBrief } from "./brief";
import { isSerious } from "./findings";
import { briefMarkdown } from "./markdown";
import { boss, catalog, done, fall, fault, help, map, mission, quit, stage, stalled, stuck, summary, trace, traces, winner } from "./testkit";

const brief = (sessions: SessionTrace[], cat = catalog()): GameBrief => buildBrief({ traces: traces(sessions), summary: summary(2), catalog: cat });
const finding = (b: GameBrief, kind: FindingKind) => {
  const f = b.findings.find((x) => x.kind === kind);
  if (!f) throw new Error(`no ${kind} among ${b.findings.map((x) => x.id).join(", ")}`);
  return f;
};

describe("each kind of finding", () => {
  it("stall: who, how long, doing what, where, and where the guide pointed", () => {
    const b = brief([stalled(), stalled(), stalled(), winner()]);
    const f = finding(b, "stall");
    expect(f).toMatchObject({ id: "stall:letters:1", hurt: 3, of: 4, serious: true, title: "3 of 4 sessions stalled for 90 seconds or more on 'Talk to Hermit Sedge' (quest letters, stage 1)" });
    expect(f.place).toMatchObject({ quest: "letters", stage: 1, objective: "talk", area: "fen", region: "fen", x: 40, y: 12, guide: { x: 42, y: 12, area: "fen" }, specPath: "quests[3].stages[1]", subject: "hermit", subjectPath: "npcs[2]" });
    expect(f.evidence.join(" ")).toMatch(/median 135, longest 135.*pushing.*interact 6.*tile 40,12.*tile 42,12.*2 tiles from the player.*0 got past this objective and 3 ended/s);
    expect(f.cause.where).toBe("content");
    expect(f.repro[0]).toBe("pnpm --filter @gen/telemetry repro gameabcd0001 --quest letters --stage 1 --area fen --at 40,12");
    expect(f.read[0]).toContain("spec.quests[3].stages[1]");
    expect(f.prove.join(" ")).toMatch(/exit code 0.*12 seconds.*replay-gate/s);
    expect(f.sessions).toHaveLength(3);
  });

  it("stall: a guide target outside the area's grid is said, and points at the engine", () => {
    const off = { gx: 59, gy: 12, gout: true as const, how: "far" as const };
    const f = finding(brief([stalled(off), stalled(off), winner()]), "stall");
    expect(f.evidence.join(" ")).toMatch(/In 4 of 4 spells the guide's target lay outside the area's grid/);
    expect(f.cause.where).toBe("engine");
    expect(f.cause.why.join(" ")).toMatch(/outside the area's grid/);
    expect(f.read.join(" ")).toContain("packages/sim/src/guide/places.ts");
  });

  it("stall: says when the game holds its instructions back, from the game's own text density", () => {
    const held = finding(brief([stalled(), stalled()], catalog({ density: "lean" })), "stall");
    expect(held.evidence.join(" ")).toMatch(/text density `lean`.*only after 25 seconds without progress/);
    expect(held.read.join(" ")).toContain("packages/runtime/src/ui/director.ts");
    expect(finding(brief([stalled(), stalled()]), "stall").evidence.join(" ")).not.toContain("text density");
  });

  it("stall: not below 90 seconds", () => {
    expect(brief([trace([stage(10), stuck(60, 45), quit(80)])]).findings.map((f) => f.kind)).toEqual(["quit"]);
  });

  it("deaths: the source by name and tiers, beside its region's difficulty", () => {
    const hard = () => trace([stage(10), fall(30, "ogre"), fall(60, "ogre"), fall(90, "ogre"), quit(100)], { dmg: { ogre: 90, gnat: 10 } });
    const f = finding(brief([hard(), hard()]), "deaths");
    expect(f).toMatchObject({ hurt: 2, of: 2, serious: true, place: { subject: "ogre", subjectPath: "enemies[4]", x: 50, y: 9 }, cause: { where: "content" } });
    expect(f.evidence.join(" ")).toMatch(/Bog Ogre \(enemy `ogre`\) 6.*Bog Ogre \(enemy `ogre`\) 90%.*toughness 5, speed 2, power 5; Sedge Fen has difficulty 2/s);
  });

  it("deaths: a pit and a hard enemy are both named, each with its own place", () => {
    const pit = (t: number) => fall(t, "hazard", { x: 31, y: 36 });
    const mauled = (t: number) => fall(t, "ogre", { x: 101, y: 32 });
    const both = () => trace([stage(10), pit(30), pit(50), pit(70), mauled(90), mauled(110), quit(120)], { dmg: { hazard: 60, ogre: 40 } });
    const f = finding(brief([both(), both()]), "deaths");
    expect(f.evidence.join(" ")).toMatch(/a hazard in the ground 6 \(6 around tile 31,36\), Bog Ogre \(enemy `ogre`\) 4 \(4 around tile 101,32\).*toughness 5, speed 2, power 5; Sedge Fen has difficulty 2.*6 of 10 around tile 31,36/s);
    expect(f.place).toMatchObject({ x: 31, y: 36, subject: "ogre", subjectPath: "enemies[4]" });
    expect(f.cause.where).toBe("content");
    expect(f.cause.why.join(" ")).toMatch(/Two things knocked people down.*tier of 5 out of 5.*difficulty is 2 out of 10/s);
  });

  it("deaths: an unnamed cause takes the source that dealt most of the damage", () => {
    const f = finding(brief([trace([stage(10), fall(30, "stray_bolt"), fall(60, "stray_bolt"), fall(90, "stray_bolt"), quit(100)], { dmg: { ogre: 80, gnat: 5 } })]), "deaths");
    expect(f.place.subject).toBe("ogre");
    expect(f.evidence.join(" ")).toContain("In 3 the page did not name the source");
    expect(f.evidence.join(" ")).not.toContain("stray_bolt");
  });

  it("boss: attempts, phase, health and the bot's own numbers, at the stage that names it", () => {
    const f = finding(brief([trace([stage(5, { i: 2, k: "defeat" }), boss(40, 1), boss(80, 2), boss(120, 3), quit(130, { i: 2, k: "defeat" })])]), "boss");
    expect(f).toMatchObject({ id: "boss:warden", hurt: 1, of: 1, serious: true, place: { quest: "letters", stage: 2, subject: "warden", subjectPath: "bosses[0]", region: "fen" } });
    expect(f.evidence.join(" ")).toMatch(/most 3.*60% health.*phase 2.*needed 1 attempt and 40 seconds/s);
  });

  it("boss: none for a fight that was won in the end", () => {
    expect(brief([trace([stage(5), boss(40, 1), boss(80, 2), boss(120, 3), boss(160, 4, "won"), quit(170)])]).findings.some((f) => f.kind === "boss")).toBe(false);
  });

  it("mission: a stage failed twice", () => {
    const f = finding(brief([trace([stage(5), mission(20, "failed"), mission(21, "retry"), mission(40, "failed"), quit(50)])]), "mission");
    expect(f.evidence[0]).toBe("In these sessions the stage failed 2 times, was tried again 1 time and was given up in 0 sessions.");
  });

  it("quit: how, after how long and what the last minute held, after its cause", () => {
    const b = brief([stalled(), stalled()]);
    expect(b.findings.map((f) => f.kind)).toEqual(["stall", "quit"]);
    const f = finding(b, "quit");
    expect(f.evidence.join(" ")).toMatch(/`stall:letters:1`.*the page was closed 2.*170 seconds.*a stall 2/s);
    expect(f.cause.where).toBe("content");
  });

  it("slow: against the bot's time, and never serious", () => {
    const slow = () => trace([stage(10), done(110, 100)], { end: "won" });
    expect(finding(brief([slow(), slow()]), "slow")).toMatchObject({ hurt: 2, serious: false, evidence: ["These people needed 100 seconds (median); the bot needed 12 seconds, so 8.33 times as long."] });
    expect(brief([slow()], catalog({ bot: null })).findings).toEqual([]);
  });

  it("lost: help and the map opened three times", () => {
    expect(finding(brief([trace([stage(10), help(20), map(30), map(40), done(50, 40)], { end: "won" })]), "lost")).toMatchObject({ hurt: 1, serious: false });
  });

  it("first_minute: left early or never began", () => {
    const f = finding(brief([trace([stage(5), quit(20)]), trace([], { began: false, load: "very_slow" }), winner()]), "first_minute");
    expect(f).toMatchObject({ hurt: 2, of: 3, serious: true, cause: { where: "engine" } });
    expect(f.evidence[0]).toBe("1 never began play; 1 left within 60 seconds of play.");
  });

  it("fault: one finding per word, serious alone only when the play ended there", () => {
    const f = finding(brief([trace([stage(5), fault(90), quit(100)])]), "fault");
    expect(f).toMatchObject({ id: "fault:script_error", serious: true, cause: { where: "engine" } });
    expect(finding(brief([trace([stage(5), fault(90), done(300, 295), quit(400)])]), "fault").serious).toBe(false);
  });

  it("performance: by device and renderer", () => {
    const f = finding(brief([trace([stage(5), done(90, 85)], { end: "won", fps: [0, 50, 0, 0, 50], dev: "phone", r: ["3d"] }), winner()]), "performance");
    expect(f).toMatchObject({ hurt: 1, of: 2 });
    expect(f.evidence).toContain("phone in 3d: frames choppy, loading fast (1 session).");
  });

  it("unused: only from three sessions, and only what the newer page measures", () => {
    const three = [winner(), winner(), winner()];
    expect(finding(brief(three), "unused")).toMatchObject({ hurt: 0, of: 3, serious: false });
    expect(finding(brief(three), "unused").evidence.join(" ")).toMatch(/dash\..*Sword \(`spec.weapons\[0\]`\), Bow/s);
    expect(brief(three.slice(1)).findings).toEqual([]);
    const old = three.map((t) => ({ ...t, scr: undefined, load: undefined }));
    expect(finding(brief(old), "unused").evidence.join(" ")).not.toContain("Sword");
  });

  it("transport: a note about the data", () => {
    const b = brief([{ ...winner(), missing: 2, lost: 1 }]);
    expect(finding(b, "transport")).toMatchObject({ serious: false, hurt: 1 });
    expect(b.quality[0]).toContain("gaps in the data");
  });
});

describe("serious and rank", () => {
  it.each([
    ["stall", 1, 1, 1, true, true], ["stall", 1, 1, 1, false, false], ["stall", 1, 2, 2, true, true], ["stall", 1, 3, 3, true, false],
    ["stall", 2, 6, 9, false, true], ["stall", 2, 7, 9, false, false], ["quit", 1, 1, 1, true, false], ["quit", 2, 2, 2, true, true], ["slow", 9, 9, 9, true, false], ["lost", 9, 9, 9, true, false],
  ] as const)("%s hurting %i of %i in %i sessions (ended one: %s) is serious: %s", (kind, hurt, of, all, ended, want) => {
    expect(isSerious(kind, hurt, of, all, ended)).toBe(want);
  });

  it("puts serious first, then the most hurt, and a quit after the finding that explains it", () => {
    const deadly = trace([stage(1, { i: 0, k: "reach" }), ...[10, 20, 30].map((t) => fall(t, "gnat", { i: 0, k: "reach" })), done(80, 79, { i: 0, k: "reach" }), stage(80), done(100, 20), stage(100, { i: 2, k: "defeat" })], { end: "won" });
    const b = brief([stalled(), stalled(), stalled(), deadly, winner(), winner(), winner()]);
    expect(b.findings.map((f) => `${f.kind}${f.serious ? "!" : ""}`)).toEqual(["stall!", "quit!", "deaths", "slow", "unused"].filter((k) => k !== "slow" || b.findings.some((f) => f.kind === "slow")));
  });
});

describe("which plays count", () => {
  it("leaves out earlier content, probes and scripted play", () => {
    const b = buildBrief({ traces: traces([{ ...stalled(), gv: 1 }, { ...stalled(), gv: 2, probe: true }, { ...stalled(), gv: 2, auto: true }, { ...winner(), gv: 2 }], { epoch: 2 }), summary: null, catalog: catalog() });
    expect(b).toMatchObject({ sessions: 1, automated: 1, wins: 1, people: 0, findings: [] });
    expect(b.quality.join(" ")).toMatch(/1 session of earlier content.*1 probe play/);
  });

  it("falls back to scripted play, says so first and marks nothing serious", () => {
    const b = brief([{ ...stalled(), auto: true }, { ...stalled(), auto: true }]);
    expect(b).toMatchObject({ sessions: 0, automated: 2 });
    expect(b.findings.length).toBeGreaterThan(0);
    expect(b.findings.some((f) => f.serious)).toBe(false);
    expect(briefMarkdown(b).split("\n")[2]).toMatch(/^\*\*Automated play only\.\*\*/);
  });

  it("works on an empty file", () => {
    expect(brief([]).findings).toEqual([]);
    expect(briefMarkdown(brief([]))).toContain("Nothing in these plays crossed a threshold.");
  });
});

describe("the markdown", () => {
  const b = brief([stalled(), stalled(), stalled(), winner()]);
  it("opens with the game and what the numbers rest on, and has every part of a finding", () => {
    const md = briefMarkdown(b, { site: "https://games.example/" });
    expect(md).toContain("Rests on 4 sessions from 2 address-days; an address on a day stands in for a person. 1 won.");
    expect(md).toContain("https://games.example/g/gameabcd0001");
    for (const part of ["**Evidence**", "**Where**", "**Likely cause:", "**Read**", "**Reproduce**", "**A fix must prove**", "telemetry/traces/gameabcd0001.json"]) expect(md).toContain(part);
    expect(md.trimEnd().endsWith("`skills/play-data/SKILL.md`.")).toBe(true);
    expect(() => GameBriefSchema.parse(b)).not.toThrow();
  });
  it("holds at most 12 findings and 60,000 characters", () => {
    const many = { ...b, findings: Array.from({ length: 30 }, () => ({ ...b.findings[0]!, evidence: Array.from({ length: 80 }, () => "x".repeat(100)) })) };
    const md = briefMarkdown(many);
    expect(md.length).toBeLessThanOrEqual(60_000);
    expect(md).toMatch(/further findings are left out/);
    expect((briefMarkdown({ ...b, findings: Array.from({ length: 30 }, () => b.findings[0]!) }).match(/^## \d+\./gm) ?? []).length).toBe(12);
  });
});
