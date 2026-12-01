/**
 * The mission table: every stage of every mission of a game, reached the way a player
 * would (taken at its giver, earlier stages finished where their targets are), with the
 * instruction, target, fail conditions and timer the player would see. Used by the
 * fixture test and to check real worlds from the world generator.
 */
import type { GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { completeStage } from "../../logic/quests";
import { openGame, place } from "../core/test-helpers";
import { landmarkPoint } from "./places";

export const ID = /\b[a-z]+_[a-z_]+\b/;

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

