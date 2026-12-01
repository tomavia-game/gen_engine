/**
 * Every stage of every mission of both reference games, on the hand-built open world:
 * the instruction is one plain sentence with no ids, the target is a point in the
 * current area (or deliberately none), and the fail conditions read as plain words.
 * Each stage is reached the way a player would: the mission is taken at its giver and
 * the stages before it are finished where their targets are. The table is printed so a
 * person can read what the player would see.
 */
import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { completeStage } from "../../logic/quests";
import { openGame, openSpec, place } from "../core/test-helpers";
import { landmarkPoint } from "./places";

const ID = /\b[a-z]+_[a-z_]+\b/;

export interface Row {
  stage: string;
  type: string;
  instruction: string;
  target: string;
  fails: string;
  time: string;
  guide: string;
}

/** Stand where a mission is given. */
function atGiver(g: Game, quest: string): void {
  const ms = g.spec.quests.find((q) => q.id === quest)!.mission!;
  const sp = ms.giver ? g.area.spawns.find((s) => s.kind === "npc" && s.ref === ms.giver) : undefined;
  const pt = sp ?? landmarkPoint(g, ms.at);
  if (pt) place(g, pt.x + 1, pt.y);
}

export function missionTable(spec: GameSpec, seed = 1, world?: Game["world"]): Row[] {
  const rows: Row[] = [];
  for (const qd of spec.quests) {
    if (!qd.mission) continue;
    qd.stages.forEach((st, i) => {
      const g = openGame(structuredClone(spec), {}, seed, world);
      const done: Record<string, number> = {};
      for (const r of qd.mission!.requires) if (r.kind === "quest") done[r.ref ?? ""] = -1;
      g.inject({ quests: done });
      atGiver(g, qd.id);
      g.inject({ quests: { [qd.id]: 0 } });
      for (let k = 0; k < i; k++) {
        const t = g.state.quests.find((q) => q.id === qd.id)!.target;
        if (t && t.area === g.area.id) place(g, t.x, t.y);
        completeStage(g, qd.id);
        g.inject({});
      }
      const v = g.state.quests.find((q) => q.id === qd.id)!;
      const t = v.target;
      rows.push({
        stage: `${qd.id}#${i}`, type: st.objective.type, instruction: v.instruction, target: t ? `${t.label} @ ${t.area} ${t.x.toFixed(0)},${t.y.toFixed(0)}` : "",
        fails: (v.fails ?? []).join("; "), time: v.timeLeft !== undefined && v.timeLeft >= 0 ? `${v.timeLeft}s` : "", guide: g.state.guide ? `${g.state.guide.reason} ${g.state.guide.instruction}`.trim() : "",
      });
    });
  }
  return rows;
}

export function printTable(id: string, rows: Row[]): string {
  return `\n${id}\n${rows.map((r) => `${r.stage} ${r.type}\n    ${r.instruction}\n    target: ${r.target || "none"}${r.fails ? `\n    fails: ${r.fails}` : ""}${r.time ? ` (${r.time})` : ""}`).join("\n")}`;
}

/** Objectives that may have no single place: escape always, craft when it needs no station. */
const NO_TARGET_OK = new Set(["escape", "craft"]);

describe("both reference games: every stage is described, located and its fails stated", () => {
  for (const id of ["open_saltmarrow", "open_sundered_vale"]) {
    it(id, () => {
      const rows = missionTable(openSpec(id));
      if (process.env.MISSION_TABLE) appendFileSync(process.env.MISSION_TABLE, printTable(id, rows));
      for (const r of rows) {
        expect(r.instruction, r.stage).toMatch(/^[A-Z].*[.!]$/);
        expect(r.instruction, r.stage).not.toMatch(ID);
        expect(r.fails, r.stage).not.toMatch(ID);
        if (!NO_TARGET_OK.has(r.type)) expect(r.target, r.stage).not.toBe("");
      }
    });
  }
});
