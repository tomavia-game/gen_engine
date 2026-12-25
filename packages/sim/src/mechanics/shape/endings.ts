import type { Ending, GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { conditionsHold } from "../../logic";
import { pickEnding } from "../../open/story/endings";
import { registerMechanic } from "../systems";
import { whyLines } from "./why";

export function judgeEnding(g: Game): Ending | undefined {
  const list = g.spec.endings ?? [];
  if (g.spec.open) return pickEnding(g) ?? list[list.length - 1];
  return list.find((e) => conditionsHold(g, e.if)) ?? list[list.length - 1];
}

export const endingReads = (spec: GameSpec, flag: string): boolean =>
  !!spec.endings?.some((e) => e.if.some((c) => c.test === "flag" && c.ref === flag && c.op !== "not"));

registerMechanic({
  id: "endings",
  order: 100,
  on: (spec) => !!spec.endings?.length,
  load(g) {
    if (g.d.state.mode !== "won") delete g.d.state.ending;
  },
  end(g, result) {
    if (result !== "won") return undefined;
    const e = judgeEnding(g);
    if (!e) return undefined;
    g.d.state.ending = { id: e.id, title: e.title, text: e.text, tone: e.tone ?? "mixed", why: whyLines(g, e) };
    return e.text;
  },
});
