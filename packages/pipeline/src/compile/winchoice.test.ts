import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createSim } from "../../../sim/src/index";
import { Button, NO_INPUT, parseSpec, type GameSpec, type UiCommand } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { evaluateChecklist, runStatic, verify } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { settleChoiceAfterWin } from "./winchoice";

const QUEST = "main_lantern_broth";
const FISH = 4;
const stored = (): GameSpec => parseSpec((JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/ramen-run.json", import.meta.url), "utf8")) as { spec: unknown }).spec);
const mended = (edit: (s: GameSpec) => void = () => {}) => {
  const s = stored();
  edit(s);
  const log: string[] = [];
  settleChoiceAfterWin(s, (m) => log.push(m));
  return { spec: parseSpec(s), log };
};
const rebuild = (s: GameSpec) => {
  const d = decompile(s);
  return compile({ seed: s.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, sim: d.sim }).spec;
};
const choicePassed = (s: GameSpec) => evaluateChecklist(s).find((c) => s.brief.checklist.find((x) => x.id === c.id)?.check === "has_choice")!;
const taro = (s: GameSpec) => s.dialogues.find((d) => d.id === "grandpa_taro_talk")!;
const main = (s: GameSpec) => s.quests.find((q) => q.id === QUEST)!;

function player(spec: GameSpec) {
  const world = buildWorld(spec, spec.meta.seed);
  const sim = createSim({ spec, world, seed: spec.meta.seed, autostart: true });
  const asked: string[] = [];
  let ending = "";
  const step = (buttons = 0, ui?: UiCommand) => {
    sim.step({ ...NO_INPUT, buttons, ...(ui ? { ui } : {}) });
    for (const e of sim.drainEvents()) if (e.t === "end") ending = e.text;
  };
  sim.inject({ quests: { [QUEST]: FISH }, items: { silver_fish: 1, lantern_charm: 5 }, clearEnemies: true, godMode: true });
  for (let i = 0; i < 60; i++) step();
  const talk = (id: string, option = 0) => {
    const npc = spec.npcs.find((n) => n.id === id)!;
    sim.inject({ area: Object.values(world.areas).find((a) => a.regionId === npc.region)!.id });
    for (let i = 0; i < 60; i++) step();
    const at = sim.state.entities.find((e) => e.kind === "npc" && e.ref === id)!;
    sim.inject({ pos: { x: at.x + 0.9, y: at.y + 0.1 } });
    let opened = false;
    for (let i = 0; i < 900 && sim.state.mode !== "won"; i++) {
      const d = sim.state.dialogue;
      if (!d) {
        if (opened) break;
        step(i % 8 < 4 ? Button.Interact : 0);
        continue;
      }
      opened = true;
      if (i % 30 !== 29) { step(); continue; }
      if (d.choices.length) asked.push(d.text);
      step(0, d.choices.length ? { type: "dialogue_choice", index: option } : { type: "dialogue_advance" });
    }
    for (let i = 0; i < 60; i++) step();
  };
  const reach = (region: string, anchor: string) => {
    sim.inject({ area: Object.values(world.areas).find((a) => a.regionId === region)!.id, anchor });
    for (let i = 0; i < 60; i++) step();
  };
  return { sim, talk, reach, asked, stage: () => sim.state.quests.find((q) => q.id === QUEST)!, end: () => ending };
}

describe("a choice that waits for the winning quest to be done (#315, Lantern Broth)", () => {
  it("as stored, Taro never asks, the game is won without it, and verify says so", () => {
    const s = stored();
    const p = player(s);
    p.talk("grandpa_taro");
    p.reach("lantern_square", "critics_table");
    p.talk("grandpa_taro");
    expect(p.asked).toEqual([]);
    p.talk("madame_saffron");
    expect(p.sim.state.mode).toBe("won");
    expect(p.asked).toEqual([]);
    expect(p.end()).toBe(s.win.text);
    expect(choicePassed(s).pass).toBe(false);
    expect(runStatic(s).issues.filter((i) => i.code === "win.waits_on_win")).toMatchObject([{ severity: "warn", path: "dialogues[0].starts[0]" }]);
  });

  it.each([[0, "You chose to cook Taro's old recipe."], [1, "You chose to cook your own new recipe."]])("mended, option %i is offered once before the critic and names the ending", (option, text) => {
    const { spec } = mended();
    const p = player(spec);
    expect(p.stage().stage).toBe(FISH + 1);
    p.reach("lantern_square", "critics_table");
    expect(p.stage().stage).toBe(FISH + 1);
    p.talk("grandpa_taro", option);
    expect(p.asked).toEqual(["Which recipe will you cook for her?"]);
    expect(p.stage().stage).toBeGreaterThan(FISH + 1);
    expect(p.sim.state.mode).toBe("playing");
    p.talk("grandpa_taro", option);
    expect(p.asked).toHaveLength(1);
    p.reach("lantern_square", "critics_table");
    p.talk("madame_saffron");
    expect(p.sim.state.mode).toBe("won");
    expect(p.end()).toBe(text);
  });

  it("every build mends it, once, and the finding is gone", () => {
    const spec = rebuild(stored());
    expect(main(spec).stages.slice(-3).map((s) => s.objective.type)).toEqual(["choice", "reach", "talk"]);
    expect(main(spec).stages.at(-3)!.text).toMatch(/Talk to Grandpa Taro.* and choose/);
    expect(choicePassed(spec).pass).toBe(true);
    expect(runStatic(spec).issues.filter((i) => i.code === "win.waits_on_win" || (i.severity === "error" && !i.fixed))).toEqual([]);
    const again = rebuild(spec);
    expect([again.quests, again.dialogues, again.rules]).toEqual([spec.quests, spec.dialogues, spec.rules]);
  });

  it("the bots win the mended game", async () => {
    const { report } = await verify(mended().spec, { noBalance: true });
    expect(report.playtests.length).toBeGreaterThan(0);
    expect(report.playtests.every((p) => p.outcome === "won")).toBe(true);
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
  }, 180_000);

  it("is the last step when the words do not send the player on, and each option then ends the game", () => {
    const { spec } = mended((s) => { taro(s).nodes.find((n) => n.id === "after")!.text = "You did it, little ladle."; });
    expect(main(spec).stages.slice(-2).map((s) => s.objective.type)).toEqual(["talk", "choice"]);
    for (const [option, text] of [[0, "You chose to cook Taro's old recipe."], [1, "You chose to cook your own new recipe."]] as const) {
      const p = player(spec);
      p.reach("lantern_square", "critics_table");
      p.talk("madame_saffron");
      expect(p.sim.state.mode).toBe("playing");
      p.talk("grandpa_taro", option);
      expect(p.sim.state.mode).toBe("won");
      expect(p.end()).toBe(text);
    }
  });

  it("takes the place of a last talk with the same person", () => {
    const { spec } = mended((s) => { main(s).stages.at(-1)!.objective.ref = "grandpa_taro"; });
    expect(main(spec).stages).toHaveLength(7);
    expect(main(spec).stages.slice(-2).map((s) => s.objective.type)).toEqual(["reach", "choice"]);
  });

  it("leaves alone a question with a right answer, a farewell, an earlier quest's line and every fixture", () => {
    const same = (edit: (s: GameSpec) => void) => {
      const s = stored();
      edit(s);
      const before = structuredClone(s);
      settleChoiceAfterWin(s, () => {});
      expect(s).toEqual(before);
    };
    same((s) => { taro(s).nodes.find((n) => n.id === "choose")!.text = "Who stole the recipe?"; });
    same((s) => { taro(s).nodes.find((n) => n.id === "after")!.next = "end"; });
    same((s) => { taro(s).starts[0]!.if[0]!.ref = "side_eggs"; });
    for (const f of Object.values(FIXTURES)) { const c = structuredClone(f); settleChoiceAfterWin(c, () => {}); expect(c).toEqual(f); }
  });
});
