/**
 * Endings (spec.open.story.endings, action `set_ending`). On winning, the ending chosen
 * by set_ending, else the first whose conditions all hold, replaces the win text: the
 * `end` event of that step and the stored end text carry the ending's text, and a
 * `banner` event and the end event's optional `title` carry its title. The ending's id
 * is kept as the flag `ending:<id>` in the saved state, for the share page.
 *
 * The win itself is the core's (modes.ts endGame, from the `win` action or the win
 * condition). The story system's sync runs at the end of the same step, before the
 * runtime drains the events, so nothing outside sees the plain win text first.
 * A game without endings wins exactly as before.
 */
import type { Action, Ending } from "@gen/spec";
import type { Game } from "../../game";
import { conditionsHold } from "../../logic";
import { story } from "./data";

export const endingsOf = (g: Game) => g.spec.open?.story?.endings ?? [];

/** The `set_ending` action: remember the choice (an unknown id is ignored). */
export function setEndingAction(g: Game, a: Action): void {
  if (!g.spec.open) return;
  if (!endingsOf(g).some((e) => e.id === a.ref)) return;
  story(g).chosen = a.ref;
}

/** The ending that applies now: the chosen one, else the first whose conditions hold (none: the plain win text). */
export function pickEnding(g: Game): Ending | undefined {
  const list = endingsOf(g);
  if (!list.length) return undefined;
  const chosen = story(g).chosen;
  return (chosen && list.find((e) => e.id === chosen)) || list.find((e) => conditionsHold(g, e.if));
}

/** After the views are synced: the step the game was won in gets the ending. */
export function applyEnding(g: Game): void {
  const s = g.d.state;
  if (s.mode !== "won") return;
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
