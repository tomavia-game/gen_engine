import type { Game } from "../../game";
import { rideWords } from "../../guide/ride";
import { definite, indefinite } from "../../guide/words";
import { mineVerb } from "../../guide/open";
import type { TutorialData } from "./data";

export const LESSON_MAX = 40;
export const LESSON_GAP = 1.5;
export const LESSON_START = 1;
const MOVE_TILES = 4;
const LOOK_SECONDS = 7;

export interface Lesson {
  about: string;
  text(g: Game): string;
  when?(g: Game, t: TutorialData): boolean;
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

const DRIVE: Lesson = {
  about: "drive",
  text: (g) => {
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
