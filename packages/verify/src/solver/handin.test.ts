import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { staticCheck } from "../static";

const load = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("./fixtures/detective-handin.json", import.meta.url), "utf8")));
const claims = (spec: GameSpec) => staticCheck(spec).issues
  .filter((i) => i.code === "progress.softlock" || i.code === "win.unreachable" || i.code === "quest.stage_unreachable");

describe("an item handed in early is counted as the sim counts it", () => {
  it("talking to Lucy with the Pawn Ticket before its stage does not lose it", () => {
    expect(claims(load())).toEqual([]);
  });

  it("without a later stage that wants the ticket, her conversation takes it and the softlock is real", () => {
    const spec = load();
    const q = spec.quests.find((x) => x.id === "find_pearls")!;
    q.stages = q.stages.filter((st) => !(st.objective.type === "deliver" && st.objective.ref === "pawn_ticket"));
    const found = claims(spec);
    expect(found.some((i) => i.code === "progress.softlock" && i.message.includes("pawn_ticket"))).toBe(true);
  });
});
