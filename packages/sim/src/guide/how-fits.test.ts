import { describe, expect, it } from "vitest";
import { districtAt, type GameSpec, type GuideView, type Quest } from "@gen/spec";
import { Game } from "../game";
import { completeStage } from "../logic/quests";
import { openGame, openSpec, place } from "../open/core/test-helpers";
import { landmarkPoint } from "../open/missions/places";
import { actionOfKey, actionOfText, howFits } from "./how";
import { howKeyOf } from "./index";
import { HOW_GUIDES, type HowCtx } from "./registry";

const VALE = "open_sundered_vale";

function excerptMission(foe: string): Quest {
  return {
    id: "stone_from_fernwood", title: "Stone from Fernwood", desc: "Mine stone, fight off two foes, then make a furnace and the Stone Pick.",
    main: true, auto: false, requires: [], rewards: [],
    stages: [
      { text: "Mine 6 stone", objective: { type: "gather", ref: "stone", to: "", n: 6 }, then: [] },
      { text: "Defeat 2 foes", objective: { type: "defeat", ref: foe, to: "", n: 2 }, then: [] },
      { text: "Make the Furnace", objective: { type: "craft", ref: "furnace_item", to: "", n: 1 }, then: [] },
      { text: "Make the Stone Pick", objective: { type: "craft", ref: "stone_pick", to: "", n: 1 }, then: [] },
    ],
    mission: { kind: "story", giver: "bramble", at: "", requires: [], reward: 1, rep: [], repeat: false },
  } as unknown as Quest;
}

function excerptSpec(foe: string, mut?: (s: GameSpec) => void): GameSpec {
  return openSpec(VALE, false, (s) => {
    s.quests = [excerptMission(foe), ...s.quests];
    mut?.(s);
  });
}

function atStage(g: Game, quest: string, stage: number): void {
  const qd = g.spec.quests.find((q) => q.id === quest)!;
  const done: Record<string, number> = {};
  for (const r of qd.mission?.requires ?? []) if (r.kind === "quest") done[r.ref ?? ""] = -1;
  g.inject({ quests: done });
  const ms = qd.mission;
  const sp = ms?.giver ? g.area.spawns.find((s) => s.kind === "npc" && s.ref === ms.giver) : undefined;
  const pt = sp ?? (ms ? landmarkPoint(g, ms.at) : null);
  if (pt) place(g, pt.x + 1, pt.y);
  g.inject({ quests: { [quest]: 0 } });
  for (let k = 0; k < stage; k++) {
    const t = g.state.quests.find((q) => q.id === quest)!.target;
    if (t && t.area === g.area.id) place(g, t.x, t.y);
    completeStage(g, quest);
    g.inject({});
  }
}

function noTools(g: Game): void {
  const inv = g.state.player.inventory;
  for (const it of g.spec.items) if (it.kind === "tool" && inv[it.id]) inv[it.id] = 0;
  g.inject({});
}

function lineOf(g: Game, key: string, view: GuideView): string {
  const fn = HOW_GUIDES[key];
  const h: HowCtx = { g, name: view.target?.label ?? "", driving: false };
  return fn ? fn(h) : "";
}

function expectFits(view: GuideView | null, where: string): void {
  if (!view?.how) return;
  const key = howKeyOf(view);
  expect(key, `${where}: how line with no key: ${view.how}`).not.toBe("");
  expect(howFits(key, view.instruction), `${where}: "${view.instruction}" shown with the ${key} line "${view.how}"`).toBe(true);
}

describe("guide: a step's how line fits the step (issue #25)", () => {
  it("a fight the player can walk to is the step, with the fight line", () => {
    const g = openGame(excerptSpec("stone_beetle"));
    atStage(g, "stone_from_fernwood", 1);
    const v = g.state.guide!;
    expect(v.instruction).toMatch(/^Defeat 2 Stone Beetles in the Stonebarrow Hills/);
    expect(v.reason).toBe("");
    expect(actionOfKey(howKeyOf(v))).toBe("fight");
    expect(v.how).not.toMatch(/best tool|mine/i);
    expectFits(v, "stone beetles");
  });

  it("a fight behind a shut seal shows the detour with the detour's own line, and the fight after it", () => {
    const g = openGame(excerptSpec("delve_crawler"));
    atStage(g, "stone_from_fernwood", 1);
    noTools(g);
    const v = g.state.guide!;
    const stage = g.state.quests.find((q) => q.id === "stone_from_fernwood")!.instruction;
    expect(stage).toMatch(/^Defeat 2 Delve Crawlers /);
    expect(v.instruction).not.toMatch(/^Defeat /);
    expect(v.reason).not.toBe("");
    expectFits(v, "delve crawlers");
    expect(v.how).toBe(lineOf(g, howKeyOf(v), v) || v.how);
    expect(v.after?.[0]).toBe(stage);
  });

  it("a foe in an open district beats a nearer one behind a shut seal", () => {
    const spec = excerptSpec("delve_crawler", (s) => {
      s.regions.find((r) => r.id === "greenhollow")!.enemies.push({ enemy: "delve_crawler", weight: 3 } as never);
    });
    const g = openGame(spec);
    atStage(g, "stone_from_fernwood", 1);
    noTools(g);
    const a = g.area;
    const deep = a.spawns.filter((s) => s.kind === "enemy" && s.ref === "delve_crawler" && districtAt(a, s.x, s.y) === "deepdelve");
    expect(deep.length).toBeGreaterThan(0);
    const c0 = deep[0]!;
    let best: { x: number; y: number } | null = null;
    let bd = Infinity;
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      if (a.tiles[y * a.w + x] !== 0 || districtAt(a, x + 0.5, y + 0.5) !== "stonebarrow") continue;
      const d = (x + 0.5 - c0.x) ** 2 + (y + 0.5 - c0.y) ** 2;
      if (d < bd) (bd = d), (best = { x: x + 0.5, y: y + 0.5 });
    }
    place(g, best!.x, best!.y);
    g.d.guideDirty = true;
    g.step({ moveX: 0, moveY: 0, buttons: 0 } as never);
    const v = g.state.guide!;
    expect(v.instruction).toMatch(/^Defeat 2 Delve Crawlers in Greenhollow/);
    expect(v.reason).toBe("");
    expectFits(v, "crawler in the open");
  });

  for (const id of ["open_saltmarrow", VALE]) {
    it(`${id}: at every stage of every mission, with and without tools, the how line fits the step`, () => {
      const spec = openSpec(id);
      const types = new Set<string>();
      for (const qd of spec.quests) {
        if (!qd.mission) continue;
        qd.stages.forEach((st, i) => {
          for (const strip of [false, true]) {
            const g = openGame(structuredClone(spec));
            atStage(g, qd.id, i);
            if (strip) noTools(g);
            g.d.guideDirty = true;
            g.step({ moveX: 0, moveY: 0, buttons: 0 } as never);
            const where = `${qd.id}#${i} ${st.objective.type}${strip ? " (no tools)" : ""}`;
            const v = g.state.guide;
            expectFits(v, where);
            const own = g.state.quests.find((q) => q.id === qd.id)!.instruction;
            expect(howFits(st.objective.type, own), `${where}: "${own}" vs the ${st.objective.type} line`).toBe(true);
            if (v?.how && !v.reason && actionOfText(v.instruction) === "fight") expect(v.how, where).not.toMatch(/best tool you carry/);
            types.add(st.objective.type);
          }
        });
      }
      expect(types.size).toBeGreaterThan(5);
    });
  }
});
