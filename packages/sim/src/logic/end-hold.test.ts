/**
 * An ending that fires while a conversation is open waits until the player closes it (#155), so the
 * verdict line and the banner of the same event are read before the end card; a hard cap ends it
 * anyway, and an ending with no conversation open is immediate as before. Regional games only.
 */
import { describe, expect, it } from "vitest";
import type { Action, Dialogue, GameSpec, Quest, Rule } from "@gen/spec";
import type { Game } from "../game";
import { spawnNpc } from "../spawn";
import { run } from "../testing";
import { bareSpec, game, OPEN_TOP, world } from "../test-utils";
import { END_HOLD_TICKS } from "../modes";
import { advanceDialogue, chooseDialogue, interactNpc } from "./dialogue";
import { runActions } from "./index";

const act = (d: string, ref = "", text = ""): Action => ({ do: d, ref, text, n: 0 } as Action);

/** Ode asks for a verdict: choosing sets "accused"; the verdict line follows, then the conversation ends. */
const verdict: Dialogue = {
  id: "ode_talk",
  starts: [{ node: "ask", if: [] }],
  nodes: [
    { id: "ask", who: "postmaster_ode", text: "Who took the pearls?", do: [], next: "end", choices: [{ text: "Accuse Mr. Finch", next: "right", if: [], do: [act("set_flag", "accused")] }] },
    { id: "right", who: "postmaster_ode", text: "Mr. Finch bows his head. Case closed.", do: [], choices: [], next: "end" },
  ],
} as unknown as Dialogue;

const caught = { id: "caught", on: "flag_set", ref: "accused", n: 0, if: [], once: true, do: [act("banner", "", "Mr. Finch is caught."), act("win", "", "You named Mr. Finch, rightly.")] } as unknown as Rule;

function setup(): Game {
  const spec: GameSpec = bareSpec("top", (s) => {
    s.quests = [] as Quest[];
    s.dialogues = [verdict];
    s.rules = [caught];
  });
  const g = game(spec, world({ map: OPEN_TOP }, "top"));
  run(g, 2);
  return g;
}

function accuse(g: Game): void {
  const e = spawnNpc(g, "postmaster_ode", g.player.x + 1, g.player.y)!;
  interactNpc(g, e);
  chooseDialogue(g, 0);
  run(g, 3);
}

describe("an ending waits for the open conversation (#155)", () => {
  it("a win fired by a dialogue choice holds until the verdict line is closed, then the game is won", () => {
    const g = setup();
    accuse(g);
    expect(g.d.state.flags.accused).toBe(true);
    expect(g.d.dialogue?.node).toBe("right");
    expect(g.d.state.mode).not.toBe("won");
    expect(g.d.pendingEnd?.result).toBe("won");
    advanceDialogue(g);
    expect(g.d.dialogue).toBeNull();
    expect(g.d.state.mode).toBe("won");
    expect(g.d.endText).toBe("You named Mr. Finch, rightly.");
  });

  it("a held ending is released after END_HOLD_TICKS even if nobody closes the conversation", () => {
    const g = setup();
    accuse(g);
    expect(g.d.state.mode).not.toBe("won");
    run(g, END_HOLD_TICKS + 2);
    expect(g.d.dialogue).toBeNull();
    expect(g.d.state.mode).toBe("won");
  });

  it("a win with no conversation open is immediate, as before", () => {
    const g = setup();
    runActions(g, [act("win", "", "Done.")]);
    expect(g.d.state.mode).toBe("won");
    expect(g.d.pendingEnd).toBeUndefined();
  });

  it("a held ending is final: a dialogue_ended rule that wins does not replace a wrong accusation's held lose", () => {
    const wrong = { id: "wrong", on: "flag_set", ref: "accused", n: 0, if: [], once: true, do: [act("lose", "", "That was the wrong person. Try again.")] } as unknown as Rule;
    const after = { id: "after", on: "dialogue_ended", ref: "ode_talk", n: 0, if: [], once: true, do: [act("win", "", "Case closed.")] } as unknown as Rule;
    const spec: GameSpec = bareSpec("top", (s) => {
      s.quests = [] as Quest[];
      s.dialogues = [verdict];
      s.rules = [wrong, after];
    });
    const g = game(spec, world({ map: OPEN_TOP }, "top"));
    run(g, 2);
    accuse(g);
    expect(g.d.pendingEnd?.result).toBe("lost");
    advanceDialogue(g);
    run(g, 2);
    expect(g.d.state.mode).toBe("lost");
    expect(g.d.endText).toBe("That was the wrong person. Try again.");
  });
});
