import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { evaluateChecklist, readings, staticCheck } from "@gen/verify";
import { CostMeter } from "../providers/cost";
import { runPipelineDetailed } from "../run";
import { spineFix } from "../stages/fixes";
import { intake } from "../stages/intake";
import { readingLine, readingsWanted, withReadPromise } from "../stages/reading";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { applyTextFixes } from "../text/keys";
import { readingLines } from "../text/readings";
import { refreshText } from "../text/stale";
import { enforcePlainText } from "../text/templates";
import { compile } from "./compile";
import { decompile } from "./decompile";

const load = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(fileURLToPath(new URL(`../../../../docs/study/2026-12-23/bundles/${slug}.json`, import.meta.url)), "utf8")).spec);
const derelict = () => load("derelict-nine");
const LOGS = [
  "Day 212. The reactor hums at night now. Nobody on the crew sleeps well.",
  "Bolt found something soft growing in the coolant pipes. We cut it out and it grew back.",
  "The growth reached the Cargo Shaft. It moves toward heat, and toward us.",
  "We sealed the lab with Dr. Hale inside. Hale asked us to do it.",
  "The Hive Heart began as a sample we brought aboard. We named it ourselves.",
];
function build(texts: string[] | undefined, change: (s: GameSpec) => void = () => {}) {
  const s = derelict();
  change(s);
  const d = decompile(s);
  return compile({ ...d, brief: withReadPromise(d.brief, "crew log"), skeleton: { ...d.skeleton, ...(texts ? { readings: [{ item: "crew_log", texts }] } : {}) }, seed: 7 });
}
const check = (s: GameSpec) => evaluateChecklist(s).find((r) => s.brief.checklist.find((c) => c.id === r.id)!.check === "text_per_item")!;

describe("a thing the prompt says is read has words (#336)", () => {
  it("the stored game fails the check and the creator is told", () => {
    const s = derelict();
    s.brief = parseSpec({ ...s, brief: { ...s.brief, checklist: [{ id: "c", text: "Logs.", check: "text_per_item", ref: "crew log" }] } }).brief;
    expect(check(s)).toMatchObject({ pass: false, note: "nothing of its own to read in 5 of 5 Crew Log" });
    expect(readingLine(s)).toEqual(["The game was asked to let you read crew logs. The 5 you find have nothing written in them."]);
  });

  it("five logs carry five texts, and only the placed copies exist", () => {
    const { spec } = build(LOGS);
    expect(readings(spec)).toEqual({ found: 5, unread: [] });
    expect(check(spec).pass).toBe(true);
    expect(readingLine(spec)).toEqual([]);
    const world = buildWorld(spec, 7);
    expect(Object.values(world.areas).flatMap((a) => a.spawns).filter((x) => x.ref === "crew_log" || (x.props as { item?: string } | undefined)?.item === "crew_log")).toHaveLength(5);
    const mine = new Set(spec.rules.flatMap((r, i) => (r.id.startsWith("read_") ? [`rules[${i}]`] : [])).concat(spec.dialogues.flatMap((d, i) => (d.id.startsWith("read_") ? [`dialogues[${i}]`] : []))));
    expect(mine.size).toBe(10);
    expect(staticCheck(spec).issues.filter((i) => [...mine].some((m) => i.path.startsWith(m)))).toEqual([]);
  });

  it("a missing, a short and a repeated text are left out, and the line counts them", () => {
    const { spec, repairs } = build([LOGS[0]!, "Dark.", LOGS[0]!, LOGS[1]!]);
    expect(readings(spec).unread).toEqual([{ name: "Crew Log", missing: 3, of: 5 }]);
    expect(readingLine(spec)).toEqual(["The game was asked to let you read crew logs. 3 of the 5 you find have no text of their own."]);
    expect(repairs).toContain("text 2 of crew_log left out: it is shorter than 30 characters");
    expect(repairs).toContain("text 3 of crew_log left out: another one already says it");
  });

  it("a rebuild keeps them, and no text pass rewords one", () => {
    const { spec } = build(LOGS);
    const d = decompile(spec);
    expect(d.skeleton.readings).toEqual([{ item: "crew_log", texts: LOGS }]);
    expect(d.narrative!.dialogues.some((x) => x.id.startsWith("read_"))).toBe(false);
    const again = compile({ ...d, seed: 7 }).spec;
    expect(readingLines(again)).toEqual(readingLines(spec));
    const fixed = structuredClone(spec);
    const at = spec.dialogues.findIndex((x) => x.id === "read_crew_log_2");
    expect(applyTextFixes(fixed, { [`dialogues[${at}].nodes[0].text`]: "Find Bolt." })).toBe(0);
    enforcePlainText(fixed);
    refreshText(fixed, structuredClone(spec));
    expect(readingLines(fixed)).toEqual(readingLines(spec));
  });

  it("a log about a thing the ladder removed is not shown with a stand-in line", () => {
    const { spec } = build(LOGS);
    const authored = structuredClone(spec);
    authored.regions.push({ ...authored.regions[0]!, id: "med_bay", name: "Med Bay" });
    const d = spec.dialogues.find((x) => x.id === "read_crew_log_3")!;
    d.nodes[0]!.text = "Crew Log 3: Everyone in the Med Bay was gone by morning.";
    refreshText(spec, authored);
    expect(spec.dialogues.some((x) => x.id === "read_crew_log_3")).toBe(false);
    expect(readings(spec).unread).toEqual([{ name: "Crew Log", missing: 1, of: 5 }]);
  });

  it("the spine keeps no text for a copy it cut", () => {
    const { spec } = build(LOGS);
    const spine = spineFix(false).apply(spec).spec;
    const { found } = readings(spine);
    expect(spine.rules.filter((r) => r.id.startsWith("read_")).length).toBe(found);
    expect(spine.dialogues.filter((x) => x.id.startsWith("read_")).length).toBe(found);
  });

  it("without the promise nothing changes", () => {
    const d = decompile(derelict());
    const plain = compile({ ...d, seed: 7 }).spec;
    expect(plain.items.find((i) => i.id === "crew_log")!.kind).toBe("collectible");
    expect(plain.rules.some((r) => r.id.startsWith("read_"))).toBe(false);
  });
});

describe("a run asked for things to read (#336)", () => {
  const run = async (prompt: string, spec: GameSpec) => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const rules = decompile(spec).skeleton.rules;
    const models = new FakeModels(spec, clock, meter, { answers: { rules: () => ({ rules, readings: [{ item: "crew_log", texts: LOGS }] }) } });
    const h = fakeHost();
    const i = await intake(prompt, h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt, answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock });
    return { r, models };
  };
  const readable = (): GameSpec => {
    const s = structuredClone(FIXTURES.top_lanternfox!) as GameSpec;
    s.items.push({ id: "crew_log", name: "Crew Log", kind: "collectible", ref: "", n: 0, look: { tags: "log" }, desc: "A log." });
    s.regions.forEach((r) => r.beats.splice(1, 0, { beat: "treasure", ref: "crew_log" }));
    return s;
  };

  it("asks the brief and the rules stage, ships the texts or tells the creator", async () => {
    const { r, models } = await run("A dark old mine. I explore it and read crew logs.", readable());
    expect(models.requests.find((q) => q.label === "brief")!.user).toContain("The prompt asks the player to read crew logs.");
    const q = models.requests.find((x) => x.label === "rules")!;
    expect(Object.keys(q.schema.properties!)).toEqual(["rules", "readings"]);
    expect(q.user).toContain("# Things to read");
    const shipped = r.output.bundle.spec;
    const told = r.output.changes!.filter((c) => c.startsWith("The game was asked to let you read"));
    expect(readingsWanted(shipped, "crew log")[0]!.copies).toBeGreaterThan(0);
    expect(told).toHaveLength(check(shipped).pass ? 0 : 1);
    expect(shipped.dialogues.some((d) => d.nodes[0]!.text === `Crew Log 1: ${LOGS[0]}`)).toBe(true);
  }, 240_000);

  it("a game nobody asked to read in has no trace of it", async () => {
    const { r, models } = await run("a test game", readable());
    expect(Object.keys(models.requests.find((x) => x.label === "rules")!.schema.properties!)).toEqual(["rules"]);
    expect(models.requests.some((q) => JSON.stringify(q.schema).includes("text_per_item") || /Things to read|asks the player to read/.test(q.user))).toBe(false);
    expect(r.output.bundle.spec.brief.checklist.some((c) => c.check === "text_per_item")).toBe(false);
  }, 240_000);
});
