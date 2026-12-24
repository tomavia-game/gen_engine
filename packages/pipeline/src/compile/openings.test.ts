import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Dialogue, GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { CREATOR_LINES } from "../stages/repair";
import { missionLooks, withMissionCandidates, type MissionJudgement } from "../text/comprehension";
import { fittingOpenings, OPENINGS_LINE } from "./openings";
import { compile, OPEN_CAPS, type Authoring } from "./compile";

const smoke = (name: string) => JSON.parse(readFileSync(path.join(__dirname, "../../smoke-results/round-f", name), "utf8")) as { spec: GameSpec; axes: Authoring["axes"]; sections: Record<string, unknown> };
const authored = (name: string): Authoring => {
  const j = smoke(name);
  return { seed: j.spec.meta.seed, axes: j.axes, ...(j.sections as object) } as Authoring;
};
const RAFT = "i_wash_up_alone_on_a_tropical_island_after_a_shi.json";
const FIRE = "an_open_world_city_where_i_am_a_firefighter_driv.json";
const rosa = (s: GameSpec): Dialogue => s.dialogues.find((d) => d.id === "captain_rosa_talk")!;
type Raw = { id: string; npc: string; starts: { node: string; if: { test: string; ref: string; op: string; n: number }[] }[]; nodes: { id: string; who: string; text: string; emote: string; next: string; choices: unknown[]; do: unknown[] }[] };
const raw = (a: Authoring) => (a.narrative as unknown as { dialogues: Raw[] }).dialogues.find((d) => d.id === "captain_rosa_talk")!;

describe("a giver keeps an opening for every mission (issue #138)", () => {
  it("Raft Home: all nine written openings of Captain Rosa are kept and heard", () => {
    const a = authored(RAFT);
    const { spec } = compile(a);
    expect(rosa(spec).starts.filter((s) => s.if.length).map((s) => s.node)).toEqual(raw(a).starts.filter((s) => s.if.length).map((s) => s.node));
    expect(rosa(spec).starts.filter((s) => s.if.length)).toHaveLength(9);
    const at = spec.dialogues.indexOf(rosa(spec));
    expect(staticCheck(spec).issues.filter((i) => i.code === "dialogue.unreachable_node" && i.path.startsWith(`dialogues[${at}]`))).toEqual([]);
  });

  it("Engine Nine: Rosa's first line names the Old Bakery and the second mission has its own line", () => {
    const { spec } = compile(authored(FIRE));
    const looks = missionLooks(spec);
    expect(looks.find((l) => l.quest === "bakery_blaze")!.lines.join(" ")).toContain("Old Bakery");
    const school = looks.find((l) => l.quest === "roof_at_maple_school")!;
    expect(school.lines.join(" ")).toContain("Maple School");
    expect(school.paths[1]).not.toBe(looks.find((l) => l.quest === "bakery_blaze")!.paths[1]);
  });

  it("openings past the cap: every mission keeps its own, the first mission too, and the creator is told", () => {
    const a = authored(RAFT);
    const d = raw(a);
    const missions = d.starts.filter((s) => s.if.length).map((s) => s.node);
    const room = 40 - d.nodes.length;
    const line = (id: string) => ({ id, who: "captain_rosa", text: "The tide is kind today.", emote: "neutral", next: "end", choices: [], do: [] });
    const flag = (ref: string) => ({ test: "flag", ref, op: "is", n: 0 });
    d.nodes = [...d.nodes, ...Array.from({ length: room }, (_, i) => line(`gossip_${i}`))];
    d.starts = [...Array.from({ length: OPEN_CAPS.starts }, (_, i) => ({ node: `gossip_${i % room}`, if: [flag("nell_saved"), flag(i < room ? "vine_temple_open" : "iron_pick_ready")] })), ...d.starts];
    const { spec, repairs } = compile(a);
    const kept = rosa(spec).starts.filter((s) => s.if.length).map((s) => s.node);
    expect(kept).toHaveLength(OPEN_CAPS.starts);
    expect(kept).toEqual(expect.arrayContaining(missions));
    expect(repairs.filter((r) => r.startsWith(OPENINGS_LINE))).toEqual([]);

    d.nodes.push(line("one_too_many"), line("two_too_many"));
    const told = compile(a).repairs.filter((r) => r.startsWith(OPENINGS_LINE));
    expect(told).toEqual(["Some lines were left out: Captain Rosa had more to say than one conversation can hold, so 2 lines are not in the game."]);
    expect(CREATOR_LINES).toContain(OPENINGS_LINE);
  });

  it("a small cap drops the repeats and the small talk before any mission's offer", () => {
    const { spec } = compile(authored(RAFT));
    const starts = rosa(spec).starts.filter((s) => s.if.length);
    const kept = fittingOpenings(starts, rosa(spec).nodes, spec.quests, 6).map((s) => s.node);
    expect(kept).toEqual(["basalt_offer", "nell_offer", "supper_offer", "roof_active", "roof_offer", "tools_active"]);
  });
});

describe("a repair of one mission's words leaves another mission's line alone (issue #138)", () => {
  it("a line two missions show is not a candidate; the offer card is", () => {
    const { spec } = smoke(FIRE);
    const looks = missionLooks(spec);
    const first = looks.find((l) => l.quest === "bakery_blaze")!;
    const second = looks.find((l) => l.quest === "roof_at_maple_school")!;
    expect(second.paths[1]).toBe(first.paths[1]);
    const failed = { key: second.key, quest: second.quest, pass: false, step: false, place: false, answer: { firstStep: "", where: "", confusing: "" }, truth: { step: "Drive to Maple School", target: "", place: "Maple School", district: "" } } as MissionJudgement;
    expect(withMissionCandidates(spec, [] as { path: string; text: string; problems: string[] }[], looks, [failed]).map((c) => c.path)).toEqual([second.paths[0]]);
  });
});
