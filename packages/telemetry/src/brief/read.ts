import type { FindingKind } from "@gen/spec";
import { getOwn } from "../aggregate/util";

export interface ReadEntry {
  path: string;
  what: string;
}

const G = "packages/sim/src/guide";
const O = "packages/sim/src/open";
const V = "packages/verify/src";

const at = (path: string, what: string): ReadEntry => ({ path, what });
const planner = (type: string) => at(`${G}/plan.ts`, `the guide's instruction and target for \`${type}\` (\`Planner.objective\`)`);
const regional = (type: string) => at("packages/sim/src/logic/quests.ts", `when \`${type}\` counts as done (\`OBJECTIVE_IMPLS.${type}\`)`);
const mission = (type: string) => at(`${O}/missions/objectives.ts`, `when \`${type}\` counts as done (\`MISSION_OBJECTIVES\`, \`tickObjective\`)`);
const described = (type: string) => at(`${O}/missions/describe.ts`, `the guide's instruction and target for \`${type}\``);

export const OBJECTIVE_READ: Record<string, readonly ReadEntry[]> = {
  reach: [planner("reach"), regional("reach"), at("packages/sim/src/logic/index.ts", "when a landmark counts as reached (`atLandmark`, `LANDMARK_NEAR`)")],
  defeat: [planner("defeat"), regional("defeat"), at("packages/sim/src/spawn.ts", "how the target is put into the area")],
  collect: [planner("collect"), regional("collect"), at("packages/sim/src/logic/items.ts", "how items are given and counted")],
  talk: [planner("talk"), regional("talk"), at("packages/sim/src/logic/dialogue.ts", "how a conversation opens and ends")],
  deliver: [planner("deliver"), regional("deliver"), at("packages/sim/src/logic/dialogue.ts", "how a delivery is handed over")],
  activate: [planner("activate"), regional("activate"), at("packages/sim/src/objects/index.ts", "how an object is used and its gate checked")],
  survive: [planner("survive"), regional("survive"), at("packages/sim/src/logic/waves.ts", "how waves start, end and count")],
  choice: [planner("choice"), regional("choice"), at("packages/sim/src/logic/dialogue.ts", "how a dialogue choice sets its flag")],
  defend: [planner("defend"), regional("defend"), at("packages/sim/src/logic/defend.ts", "how the guarded object is attacked and the time counted")],
  clear: [planner("clear"), regional("clear"), at("packages/sim/src/logic/waves.ts", "which enemies still count as left")],
  escape: [described("escape"), mission("escape"), at(`${O}/missions/escape.ts`, "when the player counts as free"), at(`${O}/crime/pursuit.ts`, "how pursuers search and give up")],
  chase: [described("chase"), mission("chase"), at(`${O}/missions/ram.ts`, "how a chased vehicle is rammed")],
  race: [described("race"), mission("race"), at(`${O}/missions/race.ts`, "how checkpoints are placed and passed")],
  escort: [described("escort"), mission("escort"), at(`${O}/missions/escort.ts`, "how the escorted person follows")],
  steal: [described("steal"), mission("steal"), at(`${O}/missions/spawns.ts`, "where the vehicle is put")],
  destroy: [described("destroy"), mission("destroy"), at(`${O}/missions/places.ts`, "which objects and vehicles match the target")],
  gather: [described("gather"), mission("gather"), at(`${O}/survival/mining.ts`, "how blocks are mined and what they drop")],
  craft: [described("craft"), mission("craft"), at(`${O}/survival/crafting.ts`, "what a recipe needs and where it can be made")],
  build: [described("build"), mission("build"), at(`${O}/survival/build.ts`, "where a block may be placed")],
  drive: [described("drive"), mission("drive"), at(`${O}/vehicles/player.ts`, "how the player gets in and drives")],
  tail: [at(`${O}/story/guide.ts`, "the guide's instruction and target for `tail`"), at(`${O}/story/tail.ts`, "when the target notices or is lost")],
  discover: [at(`${O}/explore/guide.ts`, "the guide's instruction and target for `discover`"), at(`${O}/explore/logic.ts`, "when a place counts as found")],
  tame: [at(`${O}/wild/guide.ts`, "the guide's instruction and target for `tame`"), at(`${O}/wild/logic.ts`, "when `tame` counts as done"), at(`${O}/wild/tame.ts`, "how feeding tames")],
  job: [at(`${O}/city/guide.ts`, "the guide's instruction and target for `job`"), at(`${O}/city/jobs.ts`, "how a side job runs")],
  buy: [at(`${O}/city/guide.ts`, "the guide's instruction and target for `buy`"), at(`${O}/city/property.ts`, "how a property is bought")],
};

export const LAYOUT_READ: Record<string, string> = {
  side_linear: "packages/worldgen/src/side/linear.ts",
  side_vertical: "packages/worldgen/src/side/vertical.ts",
  side_hub: "packages/worldgen/src/side/hub.ts",
  side_arena: "packages/worldgen/src/side/arena.ts",
  top_dungeon: "packages/worldgen/src/top/dungeon.ts",
  top_overworld: "packages/worldgen/src/top/overworld.ts",
  top_arena: "packages/worldgen/src/top/arena.ts",
  top_chambers: "packages/worldgen/src/top/chambers.ts",
  top_town: "packages/worldgen/src/top/town.ts",
  top_open: "packages/worldgen/src/open/gen.ts",
  top_interior: "packages/worldgen/src/open/interior.ts",
};

const HOW = at(`${G}/how.ts`, "the how-to line under the instruction");
const GUIDE = at(`${G}/index.ts`, "how the guide picks the step and its target (`computeGuide`, `stageTarget`)");
const PLACES = at(`${G}/places.ts`, "where the guide finds things, the way between areas and the target it shows on the way (`Ctx`)");
const WORDS = at("packages/runtime/src/ui/director.ts", "which words reach the screen and when (`Director`; the waits are `MESSAGE_POLICY` in `packages/spec/src/textStyle.ts`)");
const STAGES = at(`${V}/dynamic/inject.ts`, "the check that plays each main stage from where it begins (`checkStages`)");
const OPEN_PLAY = at(`${V}/dynamic/open/playtest.ts`, "the check that plays each mission (`playMission`)");
const REACH = at("packages/worldgen/src/check/index.ts", "the check that everything placed in the world can be reached");
const TUNING = at("packages/spec/src/tuning.ts", "what a tier means in health, damage and time");
const TELEMETRY_PAGE = at("packages/runtime/src/telemetry", "how the page records and sends a play");

export const KIND_READ: Record<FindingKind, { all: readonly ReadEntry[]; regional: readonly ReadEntry[]; open: readonly ReadEntry[] }> = {
  stall: { all: [GUIDE, PLACES, HOW, WORDS, REACH], regional: [STAGES], open: [at(`${O}/missions/stages.ts`, "how a mission stage begins and what it puts in the world"), OPEN_PLAY] },
  deaths: {
    all: [TUNING, at("packages/sim/src/combat/damage.ts", "how a hit becomes damage"), at("packages/sim/src/ai", "how enemies move and attack")],
    regional: [at(`${V}/dynamic/balance.ts`, "the balance pass that scales damage"), at(`${V}/fairness.ts`, "the static fairness checks")],
    open: [at(`${V}/dynamic/open/balance.ts`, "the balance pass of open worlds"), at(`${V}/fairness.ts`, "the static fairness checks")],
  },
  boss: {
    all: [at("packages/sim/src/boss", "how a boss moves, attacks and changes phase"), TUNING, at(`${V}/dynamic/human/stage.ts`, "the check that a simulated player can win the fight (`judgeBoss`)")],
    regional: [at(`${V}/dynamic/balance.ts`, "the balance pass that sets the boss's health and damage")],
    open: [at(`${V}/dynamic/open/balance.ts`, "the balance pass of open worlds")],
  },
  mission: { all: [at(`${O}/missions/fails.ts`, "what fails a stage, and its timer"), at(`${O}/missions/stages.ts`, "how a stage begins, fails and is tried again")], regional: [], open: [OPEN_PLAY] },
  quit: { all: [GUIDE, PLACES, HOW], regional: [STAGES], open: [OPEN_PLAY] },
  slow: { all: [GUIDE, PLACES, HOW, WORDS], regional: [STAGES], open: [OPEN_PLAY] },
  lost: { all: [GUIDE, HOW, WORDS, at("packages/runtime/src/ui/objectives.ts", "how the target is shown on the screen")], regional: [], open: [at("packages/runtime/src/ui/open/Minimap.tsx", "the map's marker")] },
  first_minute: {
    all: [at("packages/runtime/src/player/controller.ts", "loading, starting and the renderer choice"), at("packages/runtime/src/ui/screens", "the title and intro screens"), at(`${V}/dynamic/opening.ts`, "the check of a game's opening")],
    regional: [], open: [],
  },
  fault: { all: [at("packages/runtime/src/player/controller.ts", "the shell that starts the renderer and reports faults"), TELEMETRY_PAGE], regional: [at("packages/runtime/src/render2d", "the 2D renderer")], open: [at("packages/runtime/src/render3d", "the 3D renderers")] },
  performance: { all: [at("packages/runtime/src/player/controller.ts", "the renderer choice and the slow-frame fallback")], regional: [at("packages/runtime/src/render2d", "the 2D renderer")], open: [at("packages/runtime/src/render3d/open", "the open-world 3D renderer")] },
  unused: { all: [at("packages/sim/src/guide/hints.ts", "the hints that teach a control"), at("packages/spec/src/controls.ts", "the actions a kind of game has")], regional: [], open: [at(`${O}/tutorial/lessons.ts`, "the tutorial's lessons")] },
  transport: { all: [TELEMETRY_PAGE, at("packages/server/src/telemetry.ts", "the route that stores a batch")], regional: [], open: [] },
};

const ABOUT_A_STAGE = new Set<FindingKind>(["stall", "mission", "quit", "slow", "lost"]);
const ABOUT_THE_PLACE = new Set<FindingKind>(["stall", "deaths", "quit"]);

export function readFor(kind: FindingKind, o: { objective?: string; layout?: string; open: boolean }): string[] {
  const own = o.objective && ABOUT_A_STAGE.has(kind) ? getOwn(OBJECTIVE_READ, o.objective) ?? [] : [];
  const layout = o.layout && ABOUT_THE_PLACE.has(kind) ? getOwn(LAYOUT_READ, o.layout) : undefined;
  const table = KIND_READ[kind];
  const entries = [
    ...own,
    ...(layout ? [at(layout, `the generator of this region's layout (\`${o.layout}\`)`)] : []),
    ...table.all, ...(o.open ? table.open : table.regional),
  ];
  const seen = new Set<string>();
  return entries.filter((e) => !seen.has(e.path) && seen.add(e.path)).map((e) => `${e.path}: ${e.what}`);
}

export function readPaths(): string[] {
  const entries = [...Object.values(OBJECTIVE_READ).flat(), ...Object.values(KIND_READ).flatMap((k) => [...k.all, ...k.regional, ...k.open])];
  return [...new Set([...entries.map((e) => e.path), ...Object.values(LAYOUT_READ)])];
}
