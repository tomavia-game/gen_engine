/**
 * The story system (order 42, after missions at 40): calls, acts, endings, stealth and
 * the tail objective. See docs/FLESHOUT.md (M1) and docs/OPENWORLD.md ("Story").
 */
import type { Injection, UiCommand } from "@gen/spec";
import type { Game } from "../../game";
import type { OpenSystem } from "../systems";
import { actView, holdMarkers, holdOffers, injectAct, tickActs } from "./acts";
import { callView, dismissCall, tickCalls } from "./calls";
import { story } from "./data";
import { applyEnding } from "./endings";
import { resetNotice, sneakInput, stealthView, tickNotice } from "./stealth";
import { activeTail, tailFailTexts, tailView, tickTail } from "./tail";

export const storySystem: OpenSystem = {
  id: "story",
  order: 42,

  load(g) {
    story(g);
  },

  modes(g) {
    // A failed stage starts its retry with every watcher calm.
    if (g.d.state.mode === "failed") resetNotice(g);
  },

  prePlayer(g) {
    sneakInput(g);
  },

  stage(g) {
    resetNotice(g);
  },

  world(g) {
    tickCalls(g);
    tickActs(g);
    tickTail(g);
    tickNotice(g);
  },

  ui(g: Game, cmd: UiCommand) {
    if (cmd.type !== "call_dismiss") return false;
    dismissCall(g);
    return true;
  },

  inject(g: Game, inj: Injection) {
    if (inj.act !== undefined) injectAct(g, inj.act);
  },

  sync(g) {
    const s = g.d.state;
    const v = s.open;
    if (!v) return;
    holdOffers(g);
    holdMarkers(g, v.markers);
    const act = actView(g);
    if (act) v.act = act;
    else delete v.act;
    const call = callView(g);
    if (call) v.call = call;
    else delete v.call;
    const stealth = stealthView(g, tailView(g));
    if (stealth) v.stealth = stealth;
    else delete v.stealth;
    const t = activeTail(g);
    if (t) {
      const view = s.quests.find((q) => q.id === t.quest);
      if (view) for (const line of tailFailTexts(g, t.o)) if (!view.fails?.includes(line)) (view.fails ??= []).push(line);
    }
    applyEnding(g);
  },
};
