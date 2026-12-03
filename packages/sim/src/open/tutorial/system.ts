/**
 * K1 clarity as an OpenSystem (order 60): the opening lessons (OpenView.tutorial), the
 * free-roam list (OpenView.todo), the `track` command and the plain-reason notes. It runs
 * after every other system, so it sees this tick's mission, wanted and clock state.
 *
 * Nothing here takes input or changes play: lessons and notes only describe, and the
 * tracked mission only changes what the guide points at.
 */
import type { Injection, UiCommand } from "@gen/spec";
import type { Game } from "../../game";
import { missions, questDef } from "../missions/data";
import { offerable } from "../missions/offers";
import type { OpenSystem } from "../systems";
import { tutorial, type TutorialData } from "./data";
import { LESSON_GAP, LESSON_MAX, LESSON_START, lessonsFor, type Lesson } from "./lessons";
import { noteDeath, tickNotes } from "./notes";
import { TODO_EVERY, buildTodo } from "./todo";

/** Signals and states lessons wait for. */
const WATCHED = new Set(["interact", "block_mined", "crafted", "block_placed"]);

const lessonCache = new WeakMap<Game, Lesson[]>();
function lessons(g: Game): Lesson[] {
  let l = lessonCache.get(g);
  if (!l) lessonCache.set(g, (l = lessonsFor(g)));
  return l;
}

function finish(g: Game, t: TutorialData, about: string): void {
  if (!t.done.includes(about)) t.done.push(about);
  t.shown = "";
  t.saw = [];
  t.last = g.d.playTime;
  g.emit({ t: "lesson", about, state: "done" });
}

/** Per playing tick: finish the lesson on screen when it is done, and show the next one when its moment comes. */
function tickLessons(g: Game, t: TutorialData): void {
  if (t.skip) return;
  const list = lessons(g);
  if (t.shown) {
    const cur = list.find((l) => l.about === t.shown);
    if (!cur || cur.done(g, t) || g.d.playTime - t.at >= LESSON_MAX) finish(g, t, t.shown);
    return;
  }
  if (g.d.playTime < LESSON_START || g.d.playTime - t.last < LESSON_GAP) return;
  for (const l of list) {
    if (t.done.includes(l.about)) continue;
    if (l.when && !l.when(g, t)) continue;
    t.shown = l.about;
    t.at = g.d.playTime;
    t.from = { x: g.player.x, y: g.player.y };
    t.saw = [];
    // Already done before it could appear (the player drove off at once): count it and move on.
    if (l.done(g, t) && l.about !== "look") {
      finish(g, t, l.about);
      return;
    }
    g.emit({ t: "lesson", about: l.about, state: "show" });
    return;
  }
}

function track(g: Game, quest: string): void {
  const t = tutorial(g);
  if (!quest) {
    t.track = "";
    g.d.guideDirty = true;
    return;
  }
  const qd = questDef(g, quest);
  if (!qd?.mission) return;
  if (missions(g).active !== quest && !offerable(g, qd)) return;
  t.track = quest;
  g.d.guideDirty = true;
}

export const tutorialSystem: OpenSystem = {
  id: "tutorial",
  order: 60,

  load(g) {
    tutorial(g);
  },

  modes(g) {
    const t = tutorial(g);
    const s = g.d.state;
    if (s.mode === "dead") noteDeath(g, t);
    // The map is a menu over a frozen world: the lesson sees it from here.
    if (t.shown === "map" && s.open?.menu === "map" && !t.saw.includes("map")) t.saw.push("map");
    const look = g.input?.look;
    if (t.shown === "look" && look !== undefined && !t.saw.includes("look")) t.saw.push("look");
  },

  signal(g, type) {
    if (!WATCHED.has(type)) return;
    const t = tutorial(g);
    if (t.shown && !t.saw.includes(type)) t.saw.push(type);
  },

  world(g) {
    if (g.d.state.mode !== "playing") return;
    const t = tutorial(g);
    tickNotes(g, t);
    tickLessons(g, t);
  },

  ui(g: Game, cmd: UiCommand) {
    if (cmd.type !== "track") return false;
    track(g, cmd.quest);
    // The list shows which mission is tracked: rebuild it now rather than at the next turn.
    if (g.d.state.open) g.d.state.open.todo = undefined;
    return true;
  },

  sync(g) {
    const s = g.d.state;
    const v = s.open;
    if (!v) return;
    const t = tutorial(g);
    const list = t.shown && !t.skip ? lessons(g) : [];
    const i = list.findIndex((l) => l.about === t.shown);
    v.tutorial = i >= 0 && s.mode === "playing" ? { about: t.shown, text: list[i]!.text(g), step: t.done.length + 1, of: list.length } : null;
    if (v.todo === undefined || s.tick % TODO_EVERY === 0) v.todo = buildTodo(g);
  },

  inject(g: Game, inj: Injection) {
    const t = tutorial(g);
    if (inj.noTutorial) {
      t.skip = true;
      t.shown = "";
      if (g.d.state.open) g.d.state.open.tutorial = null;
    }
  },
};
