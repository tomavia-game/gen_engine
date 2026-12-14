/**
 * The opening lessons of an open world (OpenView.tutorial): move, look, use something,
 * the map, then the family's first verbs (driving and the wanted level in a city;
 * gathering, crafting and building in a survival world). One lesson is on screen at a
 * time. Each is finished by doing the thing it teaches, and each shows once per save.
 *
 * Lessons never take input away and never wait on each other: a lesson whose moment has
 * not come (the wanted level before anyone is after the player) is passed over until it
 * has, and a lesson left undone for LESSON_MAX seconds steps aside for good, so nothing
 * here can hold up a player or a bot. Text is engine-written from the game's names, with
 * the control tokens hints use.
 */
import type { Game } from "../../game";
import { rideWords } from "../../guide/ride";
import { definite, indefinite } from "../../guide/words";
import { mineVerb } from "../../guide/open";
import { missions, stageDef, stageOf } from "../missions/data";
import { missionVehicle } from "../missions/fails";
import { thingName } from "../missions/places";
import type { TutorialData } from "./data";

/** Seconds a lesson stays up undone before it steps aside. */
export const LESSON_MAX = 40;
/** Seconds between one lesson finishing and the next appearing. */
export const LESSON_GAP = 1.5;
/** Seconds of play before the first lesson, so the intro and the region banner read first. */
export const LESSON_START = 1;
/** Tiles of walking that finish the move lesson. */
const MOVE_TILES = 4;
/** The overhead camera turns in the renderer, which the sim cannot see: the look lesson finishes on a turn of the
 * chase or first-person camera (InputFrame.look), or after this many seconds on screen. */
const LOOK_SECONDS = 7;

export interface Lesson {
  about: string;
  /** The words, with control tokens. */
  text(g: Game): string;
  /** Whether its moment has come (default: always). */
  when?(g: Game, t: TutorialData): boolean;
  /** Whether it is done, given what happened since it appeared. */
  done(g: Game, t: TutorialData): boolean;
}

const saw = (t: TutorialData, what: string) => t.saw.includes(what);
const vehicles = (g: Game) => (g.spec.vehicles ?? []).filter((v) => v.kind !== "boat");
const driving = (g: Game) => !!g.d.state.open?.vehicle;

function lawName(g: Game): string {
  const id = g.spec.open?.wanted?.faction || g.spec.factions?.find((f) => f.kind === "law")?.id || "";
  const f = g.spec.factions?.find((x) => x.id === id);
  return f ? definite(f.name) : "the law";
}

/** The first natural block the player can take by hand or with what they start with: a tree, a bush. */
function firstBlock(g: Game): { name: string; verb: string } | null {
  const blocks = (g.spec.blocks ?? []).filter((b) => (b.kind === "tree" || b.kind === "plant" || b.kind === "rock" || b.kind === "soil") && b.drops.length);
  if (!blocks.length) return null;
  const b = blocks.find((x) => x.tier <= 0) ?? blocks.reduce((a, x) => (x.tier < a.tier ? x : a));
  return { name: b.name, verb: mineVerb(b).toLowerCase() };
}

function firstRecipe(g: Game): string {
  const r = (g.spec.recipes ?? []).find((x) => !x.station) ?? g.spec.recipes?.[0];
  return r ? g.spec.items.find((i) => i.id === r.item)?.name ?? "" : "";
}

function hasBlockItem(g: Game): boolean {
  const inv = g.d.state.player.inventory;
  return (g.spec.blocks ?? []).some((b) => b.item && (inv[b.item] ?? 0) > 0);
}

/** "Walk up to Rook and press {interact} to talk." when the guide points at a person, else the general line. */
function interactText(g: Game): string {
  const gd = g.d.state.guide;
  const who = gd?.target?.label ?? "";
  if (who && /^Talk to /.test(gd?.instruction ?? "") && g.spec.npcs.some((n) => n.name === who)) {
    return `Walk up to ${who} and press {interact} to talk. People with a job for you have a marker over them.`;
  }
  return "Press {interact} beside people, doors and things to use them. A marker over someone means they have a job for you.";
}

const MOVE: Lesson = {
  about: "move",
  text: () => "Walk with {move}. The beacon and the line on the ground lead to your next step.",
  done: (g, t) => Math.hypot(g.player.x - t.from.x, g.player.y - t.from.y) >= MOVE_TILES || driving(g),
};

const LOOK: Lesson = {
  about: "look",
  text: () => "Turn the camera with {camera} to look around.",
  done: (g, t) => saw(t, "look") || g.d.playTime - t.at >= LOOK_SECONDS,
};

const INTERACT: Lesson = {
  about: "interact",
  text: interactText,
  done: (g, t) => saw(t, "interact") || driving(g) || g.d.state.mode === "offer",
};

const MAP: Lesson = {
  about: "map",
  text: () => "Press {map} to open the map. It shows where you are, every job on offer and the way to your next step.",
  done: (_g, t) => saw(t, "map"),
};

/**
 * The vehicle the running mission's stage is about (the one to steal, the one it hands out or names), "" when
 * none: the lesson then names that one, not the first in the game (issue #149: "Walk up to a Drizzle" under
 * "Steal the Comet").
 */
function stepVehicle(g: Game): string {
  const id = missions(g).active;
  const q = id ? g.d.quests.find((x) => x.id === id) : undefined;
  const st = q ? stageDef(g, q.id, q.stage) : undefined;
  const s = q ? stageOf(g, q.id) : undefined;
  if (!q || !st || !s) return "";
  const v = missionVehicle(g, null, st, s);
  return v && v !== s.start.vehicle && (g.spec.vehicles ?? []).some((x) => x.id === v && x.kind !== "boat") ? v : "";
}

const DRIVE: Lesson = {
  about: "drive",
  text: (g) => {
    const step = stepVehicle(g);
    if (step) {
      const w = rideWords(g, step);
      return `Walk up to ${definite(thingName(g.spec, step))} and press {interact} to ${w.getIn}. Steer with {move}; press {exit} to ${w.getOut}.`;
    }
    const v = vehicles(g)[0];
    const what = indefinite(!v || v.kind === "car" || v.kind === "fast_car" || v.kind === "heavy" ? "car" : v.kind === "bike" ? "bike" : v.name);
    const w = rideWords(g, v?.id ?? "");
    return `Walk up to ${what} and press {interact} to ${w.getIn}. Steer with {move}; press {exit} to ${w.getOut}.`;
  },
  done: (g) => driving(g),
};

const WANTED: Lesson = {
  about: "wanted",
  when: (g) => (g.d.state.open?.wanted?.level ?? 0) > 0,
  text: (g) => `${lawName(g).replace(/^the /, "The ")} are after you. Get out of their sight and leave the search circle on the minimap until the stars go out.`,
  done: (g) => (g.d.state.open?.wanted?.level ?? 0) === 0,
};

const GATHER: Lesson = {
  about: "gather",
  text: (g) => {
    const b = firstBlock(g);
    return b ? `Walk up to ${indefinite(b.name)} and hit it with {attack} to ${b.verb} it. What drops goes into your bag.` : "Hit trees, plants and rocks with {attack} to gather what they drop.";
  },
  done: (_g, t) => saw(t, "block_mined"),
};

const CRAFT: Lesson = {
  about: "craft",
  when: (g, t) => t.done.includes("gather") || g.d.playTime > 60,
  text: (g) => {
    const item = firstRecipe(g);
    return `Press {craft} to open crafting.${item ? ` Make ${indefinite(item)} from what you gathered.` : ""}`;
  },
  done: (_g, t) => saw(t, "crafted"),
};

const BUILD: Lesson = {
  about: "build",
  when: (g) => hasBlockItem(g),
  text: (g) => {
    const b = (g.spec.blocks ?? []).find((x) => x.item && (g.d.state.player.inventory[x.item] ?? 0) > 0);
    return `Press {build} to hold ${b ? definite(b.name) : "a block"}, aim at a free spot and press {attack} to place it.`;
  },
  done: (_g, t) => saw(t, "block_placed"),
};

/** The lessons of this game, in order. */
export function lessonsFor(g: Game): Lesson[] {
  const out: Lesson[] = [MOVE, LOOK, INTERACT, MAP];
  const fam = g.spec.open?.family ?? "core";
  const blocks = !!g.spec.blocks?.length;
  if (fam === "survival" || (fam === "core" && blocks)) {
    if (blocks) out.push(GATHER);
    if (g.spec.recipes?.length) out.push(CRAFT);
    if ((g.spec.blocks ?? []).some((b) => b.item)) out.push(BUILD);
  } else {
    if (vehicles(g).length) out.push(DRIVE);
    if (g.spec.open?.wanted) out.push(WANTED);
  }
  return out;
}
