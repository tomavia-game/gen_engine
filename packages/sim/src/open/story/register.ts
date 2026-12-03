/**
 * M1 missions and story: acts, calls, endings, stealth and the tail objective (docs/FLESHOUT.md).
 *
 * Registers the story OpenSystem (order 42), the actions `call` and `set_ending`, the
 * condition `act`, the trigger `act_began`, the objective `tail` with its guide entry,
 * the ability `sneak`, and the notice meter behind the `spotted` fail condition.
 */
import type { Action, Cond, Rule } from "@gen/spec";
import type { Game } from "../../game";
import type { QuestData } from "../../data";
import { capitalize, definite } from "../../guide/words";
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS, compare } from "../../logic";
import { OBJECTIVE_IMPLS } from "../../logic/quests";
import { ABILITY_IMPLS } from "../../player/abilities";
import { MISSION_FAILS_IMPL } from "../missions/fails";
import { registerOpenSystem } from "../systems";
import { currentAct } from "./acts";
import { callAction } from "./calls";
import { setEndingAction } from "./endings";
import { registerTailGuide } from "./guide";
import { factionSpotted } from "./stealth";
import { storySystem } from "./system";
import { tailProgress } from "./tail";
import { registerStoryHow } from "./how";

registerOpenSystem(storySystem);

Object.assign(ACTION_IMPLS, {
  call: (g: Game, a: Action) => callAction(g, a),
  set_ending: (g: Game, a: Action) => setEndingAction(g, a),
});
Object.assign(COND_IMPLS, {
  act: (g: Game, c: Cond) => compare(currentAct(g), c.op, c.n),
});
Object.assign(TRIGGER_IMPLS, {
  act_began: { match: (r: Rule, _ref: string, n: number) => !r.n || r.n === n },
});
Object.assign(OBJECTIVE_IMPLS, {
  tail: {
    // Open worlds only; should one reach a regional game it counts as met (as the mission objectives do).
    progress: (g: Game, _o: unknown, q: QuestData) => (g.spec.open ? tailProgress(g, q.id) : 1),
    goal: () => 1,
  },
});
Object.assign(ABILITY_IMPLS, { sneak: { where: "open/story/stealth.ts (Button.Sneak, Flag.Sneaking, notice distances)" } });

// The spotted fail waits for a watcher's notice meter to fill instead of failing at first sight.
const spotted = MISSION_FAILS_IMPL.spotted!;
spotted.check = (g, f) => {
  if (!factionSpotted(g, f.ref)) return "";
  const fac = g.spec.factions?.find((x) => x.id === f.ref);
  return `${capitalize(fac ? definite(fac.name) : "the enemy")} saw you.`;
};

registerTailGuide();
registerStoryHow();
