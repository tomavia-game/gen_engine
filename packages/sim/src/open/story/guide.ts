/**
 * The guide's instruction and target for the `tail` objective, registered into the
 * guide's objective registry (guide/registry.ts), like the mission objectives:
 *
 *   tail  "Follow Ines Larkspur to Gull Hall in Harbor Row without being seen."  (the target, live)
 *         "Drop back from Ines Larkspur before they notice you."                (too close)
 *         "Catch up with Ines Larkspur before you lose them."                   (falling behind)
 *
 * Before the target is live (the offer card, another area) the spot is where the NPC
 * stands in the world, or the destination.
 */
import type { Objective } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Plan, Planner, Spot } from "../../guide/plan";
import { registerObjectiveGuide } from "../../guide/registry";
import { landmarkName, npcName } from "../../guide/names";
import { sentence } from "../../guide/words";
import { landmarkPoint } from "../missions/places";
import { story } from "./data";
import { tailTarget } from "./tail";

function npcSpot(p: Planner, ref: string, label: string): Spot | null {
  for (const aid in p.g.world.areas) {
    const sp = p.g.world.areas[aid]!.spawns.find((s) => s.kind === "npc" && s.ref === ref);
    if (sp) return { area: aid, x: sp.x, y: sp.y, label };
  }
  return null;
}

function tail(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const name = npcName(p.k, o.ref);
  const pt = landmarkPoint(p.g, o.to);
  const to = pt ? ` to ${landmarkName(p.k, o.to)} ${p.c.where(pt.area, pt)}` : "";
  const rec = story(p.g).tail;
  const mine = !!q && !!rec && rec.quest === q.id && rec.stage === q.stage;
  const e = mine || q ? tailTarget(p.g, mine ? rec : null, o) : undefined;
  if (e && q) {
    const spot: Spot = { area: p.g.area.id, x: e.x, y: e.y, entity: e.id, label: name };
    if (mine && rec!.band < 0) return { text: sentence(`Drop back from ${name} before they notice you`), reason: "", spot };
    if (mine && rec!.band > 0) return { text: sentence(`Catch up with ${name} before you lose them`), reason: "", spot };
    return { text: sentence(`Follow ${name}${to} without being seen`), reason: "", spot };
  }
  const spot = npcSpot(p, o.ref, name) ?? (pt ? { ...pt, label: landmarkName(p.k, o.to) } : null);
  return p.go({ text: sentence(`Follow ${name}${to} without being seen`), reason: "", spot });
}

export function registerTailGuide(): void {
  registerObjectiveGuide("tail", { describe: tail });
}
