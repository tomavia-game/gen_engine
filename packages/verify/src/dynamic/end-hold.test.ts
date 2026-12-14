/**
 * Pearls in the Snow's verdict (#155): the narrator's line and the banner of the accusation are on
 * screen before the end card. Played in the engine from the accusation, as the choice probe does, on
 * the game as shipped (the right accusation) and with a wrong accusation made to lose as the
 * deciding repair does (packages/pipeline/src/compile/deciding.ts).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type InputFrame, type SimEvent, type UiCommand } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";

const idle = (ui?: UiCommand): InputFrame => ({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...(ui ? { ui } : {}) });

function hotel(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/hotel-heron.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}

/** Open Mr. Bram's accusation at its choice, pick `option`, and record what the player sees until the game ends. */
function accuse(spec: GameSpec, option: number) {
  const probe = structuredClone(spec);
  const d = probe.dialogues.find((x) => x.id === "mr_bram_talk")!;
  probe.dialogues.push({ ...structuredClone(d), id: "__accuse", starts: [{ node: "pick", if: [] }] });
  probe.rules.push({ id: "__open", on: "game_start", ref: "", n: 0, if: [], do: [{ do: "start_dialogue", ref: "__accuse", n: 0, at: "", text: "" }], once: true });
  const q = probe.quests.find((x) => x.id === "find_the_pearls")!;
  const sim = createSim({ spec: probe, world: buildWorld(probe, probe.meta.seed), seed: probe.meta.seed, autostart: true });
  sim.inject({ godMode: true, quests: { [q.id]: q.stages.length - 1 } });
  sim.drainEvents();
  sim.step(idle({ type: "dialogue_choice", index: option }));
  const seen: string[] = [];
  const note = (evs: SimEvent[]) => { for (const e of evs) if (e.t === "banner") seen.push(`banner: ${e.text}`); else if (e.t === "end") seen.push(`end: ${e.result}`); };
  for (let t = 0; t < 30; t++) sim.step(idle());
  note(sim.drainEvents());
  const shown = sim.state.dialogue?.text ?? "";
  const modeWhileShown = sim.state.mode;
  for (let i = 0; i < 10 && sim.state.dialogue; i++) { sim.step(idle({ type: "dialogue_advance" })); note(sim.drainEvents()); }
  for (let t = 0; t < 10; t++) sim.step(idle());
  note(sim.drainEvents());
  return { shown, modeWhileShown, seen, mode: sim.state.mode };
}

describe("the verdict is read before the end card (#155)", () => {
  it("the right accusation: the verdict line and the banner come first, then the win", () => {
    const r = accuse(hotel(), 0);
    expect(r.shown).toMatch(/Mr\. Finch bows his head/);
    expect(r.modeWhileShown).not.toBe("won");
    expect(r.seen.findIndex((x) => x.startsWith("banner:"))).toBeLessThan(r.seen.indexOf("end: won"));
    expect(r.mode).toBe("won");
  });

  it("a wrong accusation made to lose by the deciding repair shows its line first, then the loss", () => {
    const spec = hotel();
    const vane = spec.dialogues.find((x) => x.id === "mr_bram_talk")!.nodes.find((n) => n.id === "pick")!.choices[1]!;
    vane.do = vane.do.filter((a) => !(a.do === "set_flag" && a.ref === "accused"));
    vane.do.push({ do: "lose", ref: "", n: 0, at: "", text: "The guest is innocent. Mr. Finch slips out into the snow with a smile. The case is lost. Try again." });
    const r = accuse(spec, 1);
    expect(r.shown).toMatch(/The guest is innocent/);
    expect(r.modeWhileShown).not.toBe("lost");
    expect(r.mode).toBe("lost");
    expect(r.seen).toContain("end: lost");
  });
});
