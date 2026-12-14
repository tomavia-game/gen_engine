/**
 * A landmark whose rules end the game is a step the player chooses (the detective case of the
 * 2026-12-14 study, round A's Hotel Heron re-made): the accusation was a rule on entering the Long
 * Table that set a flag a second rule turned into a win. Taken eagerly on the way, it ended every
 * order of play before the win quest could finish, so verify reported win.unreachable and the
 * ladder cut the game down to two rooms.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { runStatic } from "../static";
import { fixture, make } from "../testkit";

function accusingAtTheDesk(): GameSpec {
  const s = fixture("top_lanternfox");
  s.rules.push(
    make.rule({ id: "accuse", on: "enter_landmark", ref: "writing_room", do: [{ do: "set_flag", ref: "named_thief" }] }),
    make.rule({ id: "verdict", on: "flag_set", ref: "named_thief", do: [{ do: "win", text: "You named the thief at the Writing Room." }] }),
  );
  return s;
}

describe("solver: a game-ending landmark is the player's choice", () => {
  it("does not end every order of play before the win quest finishes", () => {
    const codes = runStatic(accusingAtTheDesk()).issues.map((i) => i.code);
    expect(codes).not.toContain("win.unreachable");
    expect(codes).not.toContain("quest.stage_unreachable");
    // Walking there early still wins by the action: that is the bypass warning, not an error.
    expect(codes).toContain("win.bypass");
  });
});
