import type { Action, Ending } from "@gen/spec";
import type { Game } from "../../game";
import { conditionsHold } from "../../logic";
import { story } from "./data";

export const endingsOf = (g: Game) => (g.spec.endings?.length ? g.spec.endings : g.spec.open?.story?.endings ?? []);

export function setEndingAction(g: Game, a: Action): void {
  if (!g.spec.open) return;
  if (!endingsOf(g).some((e) => e.id === a.ref)) return;
  story(g).chosen = a.ref;
}

export function pickEnding(g: Game): Ending | undefined {
  const list = endingsOf(g);
  if (!list.length) return undefined;
  const chosen = story(g).chosen;
  return (chosen && list.find((e) => e.id === chosen)) || list.find((e) => conditionsHold(g, e.if));
}

export function applyEnding(g: Game): void {
  const s = g.d.state;
  if (s.mode !== "won" || g.spec.endings?.length) return;
  const d = story(g);
  if (d.ended) return;
  d.ended = true;
  const e = pickEnding(g);
  if (!e) return;
  d.ending = e.id;
  s.flags[`ending:${e.id}`] = true;
  g.d.endText = e.text;
  for (const ev of g.events) {
    if (ev.t !== "end" || ev.result !== "won") continue;
    ev.text = e.text;
    ev.title = e.title;
  }
  g.emit({ t: "banner", text: e.title, sub: e.text });
}
