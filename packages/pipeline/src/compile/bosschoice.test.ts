import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type InputFrame, type SimEvent, type UiCommand } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "../../../sim/src/index";
import { damage } from "../../../sim/src/combat/damage";
import type { Game } from "../../../sim/src/game";
import { evaluateChecklist, runStatic, verify } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { joinChoiceFlags, settleBossChoice } from "./bosschoice";
import { compile } from "./compile";
import { decompile } from "./decompile";

const stored = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/ronin-bridge.json", import.meta.url), "utf8")).spec);
const rebuild = (s: GameSpec) => {
  const d = decompile(s);
  return compile({ seed: s.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, sim: d.sim });
};
const mended = (edit: (s: GameSpec) => void = () => {}) => {
  const s = stored();
  edit(s);
  const log: string[] = [];
  joinChoiceFlags(s, (m) => log.push(m));
  settleBossChoice(s, (m) => log.push(m));
  return { spec: parseSpec(s), log };
};
const act = (a: Record<string, unknown>) => ({ ref: "", n: 0, at: "", text: "", ...a }) as GameSpec["rules"][number]["do"][number];
const errors = (s: GameSpec) => runStatic(structuredClone(s)).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code} ${i.path}`);
const frame = (ui?: UiCommand): InputFrame => ({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...(ui ? { ui } : {}) });

const QUEST = "free_the_bridges";
const DEFEAT = 4;

function afterTheDuel(spec: GameSpec, stage = DEFEAT) {
  const seed = spec.meta.seed;
  const g = createSim({ spec, world: buildWorld(spec, seed), seed, autostart: true }) as Game;
  g.inject({ godMode: true, area: "kuroda_castle", anchor: "boss", quests: { [QUEST]: stage } });
  const seen: SimEvent[] = [];
  const step = (ui?: UiCommand) => { g.step(frame(ui)); seen.push(...g.drainEvents()); };
  for (let i = 0; i < 40 && !g.d.bossesDown.includes("kuroda"); i++) {
    const boss = (g.d.state.entities as Parameters<typeof damage>[1][]).find((e) => e.kind === "boss" && e.alive);
    if (boss) damage(g, boss, boss.maxHp * 0.5, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "melee" } as Parameters<typeof damage>[3]);
    for (let t = 0; t < 30 && !g.d.bossesDown.includes("kuroda"); t++) step();
  }
  expect(g.d.bossesDown).toContain("kuroda");
  for (let t = 0; t < 600 && g.state.mode !== "dialogue" && g.state.mode !== "won"; t++) step();
  return { g, seen, step, close: () => { for (let t = 0; t < 400 && g.state.mode !== "won"; t++) step(g.state.mode === "dialogue" ? { type: "dialogue_advance" } : undefined); } };
}

const ending = (seen: SimEvent[]) => { const e = seen.find((x) => x.t === "end"); return e?.t === "end" ? e.text : undefined; };

describe("a choice written for the boss that nothing opens (#315, Red Maple Pass)", () => {
  it("the stored game is won on the last hit, shows no choice, and fails has_choice", () => {
    const s = stored();
    const { g } = afterTheDuel(s);
    expect(g.state.mode).toBe("won");
    const miss = evaluateChecklist(s).find((c) => s.brief.checklist.find((x) => x.id === c.id)?.check === "has_choice")!;
    expect(miss.pass).toBe(false);
    expect(miss.note).toContain("kuroda_fate.ask");
  });

  it("compile opens it after the defeat, joins the flag the rule reads and makes the win wait", () => {
    const { spec } = rebuild(stored());
    const q = spec.quests.find((x) => x.id === QUEST)!;
    expect(q.stages.slice(-2).map((s) => s.objective)).toMatchObject([{ type: "defeat", ref: "kuroda" }, { type: "choice", ref: "kuroda_fate_decided" }]);
    expect(evaluateChecklist(spec).filter((c) => !c.pass)).toEqual([]);
    const codes = runStatic(structuredClone(spec)).issues.filter((i) => /kuroda_fate|chose_spare|kuroda_spared|kuroda_slain/.test(i.message)).map((i) => i.code);
    expect(codes).toEqual([]);
    const again = rebuild(spec);
    expect(again.spec.quests).toEqual(spec.quests);
    expect(again.spec.rules).toEqual(spec.rules);
    expect(again.spec.dialogues).toEqual(spec.dialogues);
  });

  it.each([
    [0, "kuroda_spared", "kuroda_slain", "You spared Kuroda. He will guard Kaede Village again."],
    [1, "kuroda_slain", "kuroda_spared", "Kuroda falls. The village is free, but it will grieve for its old guard."],
  ])("option %i ends the game its own way, and not before it is picked", (index, own, other, text) => {
    const { spec } = mended();
    const { g, seen, step, close } = afterTheDuel(spec);
    expect(g.state.dialogue?.id).toBe("kuroda_fate");
    expect(g.state.dialogue?.choices).toHaveLength(2);
    for (let t = 0; t < 300; t++) step({ type: "dialogue_advance" });
    expect(g.state.mode).toBe("dialogue");
    step({ type: "dialogue_choice", index });
    expect(g.state.flags[own]).toBe(true);
    expect(g.state.flags[other]).toBeFalsy();
    expect(!!g.state.flags.chose_spare).toBe(own === "kuroda_spared");
    close();
    expect(g.state.mode).toBe("won");
    expect(ending(seen)).toBe(text);
    expect(g.d.rulesFired.includes("kuroda_spared")).toBe(own === "kuroda_spared");
  });

  it("the bots win it and the played options end differently", async () => {
    const { spec } = mended();
    const { report } = await verify(spec, { seeds: [spec.meta.seed, 2], noBalance: true });
    expect(report.playtests.length).toBeGreaterThan(0);
    expect(report.playtests.every((p) => p.outcome === "won")).toBe(true);
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
  }, 180_000);

  it("a game restored without its open conversation asks again", () => {
    const { spec } = mended();
    const { g, step } = afterTheDuel(spec);
    const saved = g.save();
    const back = JSON.parse(saved);
    back.state.mode = "playing";
    back.state.dialogue = null;
    back.dialogue = null;
    g.load(JSON.stringify(back));
    for (let t = 0; t < 200 && g.state.mode !== "dialogue"; t++) step();
    expect(g.state.dialogue?.id).toBe("kuroda_fate");
  });
});

describe("the other ways such a game is won", () => {
  const plays = (spec: GameSpec) => {
    expect(errors(spec)).toEqual([]);
    return [0, 1].map((index) => {
      const run = afterTheDuel(spec);
      expect(run.g.state.dialogue?.id).toBe("kuroda_fate");
      run.step({ type: "dialogue_choice", index });
      run.close();
      expect(run.g.state.mode).toBe("won");
      return ending(run.seen);
    });
  };

  it("win on the boss", () => {
    const { spec } = mended((s) => { s.win.kind = "boss"; s.win.ref = "kuroda"; });
    expect(spec.win).toMatchObject({ kind: "flag", ref: "kuroda_fate_decided" });
    expect(new Set(plays(spec)).size).toBe(2);
  });

  it("win by a rule on the boss's defeat", () => {
    const { spec } = mended((s) => { s.rules.push({ id: "over", on: "boss_defeated", ref: "kuroda", n: 0, if: [], once: true, do: [act({ do: "win", text: "It is over." })] }); });
    expect(new Set(plays(spec)).size).toBe(2);
  });

  it("win on a flag the defeat sets", () => {
    const { spec } = mended((s) => {
      s.win.kind = "flag";
      s.win.ref = "free";
      s.rules.push({ id: "over", on: "boss_defeated", ref: "kuroda", n: 0, if: [], once: true, do: [act({ do: "set_flag", ref: "free" })] });
    });
    expect(new Set(plays(spec)).size).toBe(2);
  });

  it("a choice stage already written after the defeat keeps its flag, and either option passes it", () => {
    const { spec } = mended((s) => { s.quests[0]!.stages.push({ text: "Decide Kuroda's fate", objective: { type: "choice", ref: "fate_done", to: "", n: 1 }, then: [] }); });
    expect(spec.quests[0]!.stages).toHaveLength(6);
    expect(new Set(plays(spec)).size).toBe(2);
  });

  it("a stage after the defeat still follows the choice", async () => {
    const { spec } = mended((s) => { s.quests[0]!.stages.push({ text: "Return to Fumi in Kaede Village", objective: { type: "talk", ref: "fumi", to: "", n: 1 }, then: [] }); });
    expect(spec.quests[0]!.stages.slice(-3).map((s) => s.objective.type)).toEqual(["defeat", "choice", "talk"]);
    expect(errors(spec)).toEqual([]);
    const { report } = await verify(spec, { seeds: [spec.meta.seed], noBalance: true });
    expect(report.playtests.every((p) => p.outcome === "won")).toBe(true);
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
  }, 180_000);

  it("options that write no flag, or write it in the reply, are told apart too", () => {
    const { spec } = mended((s) => {
      const d = s.dialogues.find((x) => x.id === "kuroda_fate")!;
      const [spare, slay] = d.nodes[0]!.choices;
      d.nodes.find((n) => n.id === spare!.next)!.do.push(...spare!.do);
      spare!.do = [];
      slay!.do = [];
    });
    expect(new Set(plays(spec)).size).toBe(2);
  });
});

describe("what is left alone", () => {
  const same = (edit: (s: GameSpec) => void) => {
    const s = stored();
    edit(s);
    const before = structuredClone(s);
    settleBossChoice(s, () => {});
    expect(s).toEqual(before);
  };
  const renamed = (s: GameSpec, id: string) => { s.dialogues.find((d) => d.id === "kuroda_fate")!.id = id; };

  it("a talk before the fight, a choice for another person, a boss who is not placed", () => {
    same((s) => renamed(s, "kuroda_parley"));
    same((s) => renamed(s, "fumi_choice"));
    same((s) => { for (const r of s.regions) if (r.boss === "kuroda") r.boss = ""; });
  });

  it("two choices written for one boss", () => {
    same((s) => { s.dialogues.push({ ...structuredClone(s.dialogues.find((d) => d.id === "kuroda_fate")!), id: "kuroda_ending" }); });
  });

  it("a waiting flag that fits both options or none is joined to neither", () => {
    for (const flag of ["chose_kuroda", "chose_gold"]) {
      const { log } = mended((s) => { s.rules.find((r) => r.id === "kuroda_spared")!.if[0]!.ref = flag; });
      expect(log.filter((m) => m.includes("also sets"))).toEqual([]);
    }
  });

  it("an option that says not to do it is not the option that does it", () => {
    const { spec } = mended((s) => {
      const c = s.dialogues.find((d) => d.id === "kuroda_fate")!.nodes[0]!.choices;
      c[1]!.text = "Do not spare Kuroda";
    });
    const [spare, slay] = spec.dialogues.find((d) => d.id === "kuroda_fate")!.nodes[0]!.choices;
    expect(spare!.do.map((a) => a.ref)).toContain("chose_spare");
    expect(slay!.do.map((a) => a.ref)).not.toContain("chose_spare");
  });

  it("the regional fixtures", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      if (s.open) continue;
      const copy = structuredClone(s);
      joinChoiceFlags(copy, () => {});
      settleBossChoice(copy, () => {});
      expect(copy, name).toEqual(s);
    }
  });
});
