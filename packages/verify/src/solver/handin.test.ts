/**
 * Round B's detective hotel (2026-12-14): the solver said that talking to Lucy Crane while holding
 * the Pawn Ticket, before the "find the Pawn Ticket" stage came round, lost the ticket for good
 * (her conversation takes it), so the game could become unwinnable. In the sim, meeting her hands
 * the ticket over first for the later "show it to Lucy" stage (tryDeliver), her conversation never
 * sees it, and the find stage counts it once it comes round (handedInLater, #37). Both playtests
 * won. The fixture is the game's spec as the build record stored it.
 */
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
    // Drop "show the Pawn Ticket to Lucy": nothing is owed to her, so her "broken" node takes the ticket.
    q.stages = q.stages.filter((st) => !(st.objective.type === "deliver" && st.objective.ref === "pawn_ticket"));
    const found = claims(spec);
    expect(found.some((i) => i.code === "progress.softlock" && i.message.includes("pawn_ticket"))).toBe(true);
  });
});
