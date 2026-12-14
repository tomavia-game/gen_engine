/**
 * Mission stages that make sense as played (study round A, 2026-12-14). Each settles in code a stage the
 * models wrote that the sim would play in a way the line does not mean:
 * - `splitSiblingActivates` (issue #84): "Ring the 3 Calm Bells" written as one bell used three times while
 *   its lettered siblings stand beside it becomes one stage per bell;
 * - `dropRouteToGiver` (issue #78): a mission that opens by driving to (or reaching) the place its giver
 *   stands, where the player is when they accept it, loses that stage;
 * - `settleHeldCollects` (issue #83): a collect stage of the currency, or of a starting item nothing can use
 *   up, is met before it begins and is dropped; a reward the mission's own stage already handed over is not
 *   given a second time.
 * Every change is a `fix(...)` line. Games whose stages already make sense are left exactly as they are.
 */
import type { GameSpec, Quest, QuestStage } from "@gen/spec";
import { clip } from "../../util/text";

type Fix = (m: string) => void;
type Objects = GameSpec["objects"];

/** Most stages a quest may have (spec limit). */
const MAX_STAGES = 8;

/* ------------------------------------------------------- sibling activates */

/** A stage line for one sibling: the line's own verb and place, the sibling's name ("Ring the Second Calm Bell at Thunder Peak"). */
function siblingLine(text: string, name: string): string {
  const verb = /^([A-Z][a-z]+)\s/.exec(text)?.[1] ?? "Use";
  const where = /\s((?:at|in|on|inside)\s(?:the\s)?[A-Z].*)$/.exec(text)?.[1] ?? "";
  const thing = /^the\s/i.test(name) ? name.replace(/^The\s/, "the ") : `the ${name}`;
  return clip(`${verb} ${thing}${where ? ` ${where}` : ""}`, 80);
}

/**
 * An `activate` stage with n > 1 whose object has lettered siblings of the same type in the same district
 * (calm_bell_a beside calm_bell_b and calm_bell_c) asks for each sibling once, in order: one stage per sibling,
 * as many as were asked for, exist and fit in the quest. The sim counts uses of the one object named, so a
 * switch "rung three times" passed the stage and the other bells were never needed. A switch with no sibling
 * keeps its count (pull the lever three times). Begin actions, timer and fails stay on the first stage, `then`
 * goes to the last.
 */
export function splitSiblingActivates(quests: Quest[], objects: Objects, fix: Fix): void {
  const siblings = (ref: string): Objects => {
    const one = objects.find((x) => x.id === ref);
    const m = /^(.+)_[a-z0-9]$/.exec(ref);
    if (!one || !m) return [];
    const kin = objects.filter((x) => x.id.startsWith(`${m[1]}_`) && /^[a-z0-9]$/.test(x.id.slice(m[1]!.length + 1)) && x.type === one.type && x.region === one.region);
    return kin.length > 1 ? [...kin].sort((a, b) => (a.id < b.id ? -1 : 1)) : [];
  };
  for (const q of quests) {
    if (!q.mission) continue;
    for (let si = 0; si < q.stages.length; si++) {
      const st = q.stages[si]!;
      const o = st.objective;
      if (o.type !== "activate" || o.n <= 1) continue;
      const kin = siblings(o.ref);
      if (!kin.length) continue;
      // The one named first, then its siblings after it in letter order, then those before it.
      const at = kin.findIndex((x) => x.id === o.ref);
      const order = [...kin.slice(at), ...kin.slice(0, at)];
      const room = MAX_STAGES - (q.stages.length - 1);
      const take = order.slice(0, Math.max(1, Math.min(o.n, room)));
      const parts: QuestStage[] = take.map((x, k) => {
        const part: QuestStage = { text: siblingLine(st.text, x.name), objective: { ...o, ref: x.id, n: 1 }, then: k === take.length - 1 ? st.then : [] };
        if (k === 0 && st.begin) part.begin = st.begin;
        if (k === 0 && st.timer !== undefined) part.timer = st.timer;
        if (k === 0 && st.fail) part.fail = st.fail;
        return part;
      });
      q.stages.splice(si, 1, ...parts);
      si += parts.length - 1;
      fix(`mission ${q.id} stage ${si - parts.length + 2}: used ${o.ref} ${o.n} times while its siblings stand beside it; now one stage for each of ${take.map((x) => x.id).join(", ")}`);
    }
  }
}
