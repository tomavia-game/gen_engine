/**
 * A defend game with nothing to defend (issue #69). Two shapes, regional games only:
 *
 * 1. The goal (or tagline, twist, loop) says to guard or defend something (verify `unguarded`), the game has
 *    pylons (objects enemies wear down) in a region that runs waves (or a side quest defends such a pylon), the main quest has a survive stage, and no
 *    stage of the MAIN quest defends a pylon (a side quest's defence can be skipped, so it promises nothing). The
 *    main quest gets the defence it promised: a `defend` stage on the pylon (the one a side quest already defends,
 *    else the first in a wave region), placed before the last survive stage.
 * 2. A main-quest defend stage names a pylon and nothing reacts to its fall: the stage would only start again.
 *
 * In both, a rule loses the game with its own plain line when the pylon falls during that stage (trigger
 * object_destroyed, guarded by a flag the stage before sets and the defend stage clears, so a pylon broken at
 * another time does not end the game). The wave attackers go for the target (sim logic/defend.ts siegeTarget,
 * generator GEN_SIEGE; from SIM_DEFEND a guarded target too, and it is as sturdy as its region's tier).
 */
import { settleGenVersion } from "./gen";
import type { Action, GameSpec } from "@gen/spec";
import { unguarded } from "@gen/verify";
import { clip } from "../util/text";

const act = (a: Partial<Action> & { do: Action["do"] }): Action => ({ ref: "", n: 0, at: "", text: "", ...a });
const the = (name: string) => (/^the /i.test(name) ? name : `the ${name}`);

/**
 * `opts.asked`: a revision whose request asks to lose the game when a guarded thing falls (revise/guard.ts, through
 * build's `Sections.guard`): the goal's words are not needed then, since the request said it.
 */
export function guardPylons(spec: GameSpec, fix: (msg: string) => void = () => {}, opts: { asked?: boolean } = {}): string[] {
  if (spec.open) return [];
  const out = [...addDefence(spec, !!opts.asked), ...loseOnFall(spec)];
  if (out.length) settleGenVersion(spec);
  for (const m of out) fix(m);
  return out;
}

/** Shape 1: the main quest gets the defend stage the text promised. */
function addDefence(spec: GameSpec, asked: boolean): string[] {
  const pylons = spec.objects.filter((o) => o.type === "pylon");
  if (!pylons.length) return [];
  const mainDefends = new Set(spec.quests.filter((q) => q.main).flatMap((q) => q.stages).filter((s) => s.objective.type === "defend").map((s) => s.objective.ref));
  if (pylons.some((p) => mainDefends.has(p.id))) return [];
  const waveRegions = spec.regions.filter((r) => r.waves && r.enemies.length);
  const sideDefends = new Set(spec.quests.filter((q) => !q.main).flatMap((q) => q.stages).filter((s) => s.objective.type === "defend").map((s) => s.objective.ref));
  const inWaves = pylons.filter((p) => waveRegions.some((r) => r.id === p.region));
  // The promise: the text says to guard something (verify's own test, asked of the game without its side-quest
  // defences), or a side quest already defends a pylon where the waves run (round B's pumpkin patch).
  const said = asked || unguarded({ ...spec, quests: spec.quests.filter((q) => q.main) }) || inWaves.some((p) => sideDefends.has(p.id));
  if (!said) return [];
  const pylon = inWaves.find((p) => sideDefends.has(p.id)) ?? inWaves[0];
  if (!pylon) return [];
  const region = waveRegions.find((r) => r.id === pylon.region)!;
  const q = spec.quests.find((x) => x.main && x.stages.some((s) => s.objective.type === "survive"));
  if (!q) return [];
  const at = q.stages.map((s, i) => (s.objective.type === "survive" ? i : -1)).filter((i) => i >= 0).pop()!;
  q.stages.splice(at, 0, {
    text: clip(`Defend ${the(pylon.name)} in ${the(region.name)}`, 80),
    objective: { type: "defend", ref: pylon.id, to: "", n: region.waves!.seconds },
    then: [],
  });
  return [`quest ${q.id}: the game promises to guard ${pylon.id}; a defend stage on it was added before stage ${at + 1}`];
}

/** Shape 2 (and the end of shape 1): the fall of a pylon a main-quest defend stage guards loses the game. */
function loseOnFall(spec: GameSpec): string[] {
  const out: string[] = [];
  for (const q of spec.quests.filter((x) => x.main)) {
    q.stages.forEach((st, i) => {
      if (st.objective.type !== "defend") return;
      const pylon = spec.objects.find((o) => o.id === st.objective.ref && o.type === "pylon");
      if (!pylon || spec.rules.some((r) => r.on === "object_destroyed" && r.ref === pylon.id)) return;
      const flag = `guarding_${pylon.id}`;
      const Name = the(pylon.name).replace(/^t/, "T");
      if (!st.then.some((a) => a.do === "clear_flag" && a.ref === flag)) st.then.push(act({ do: "clear_flag", ref: flag }));
      if (i > 0) q.stages[i - 1]!.then.push(act({ do: "set_flag", ref: flag }));
      else spec.rules.push({ id: `${flag}_start`, on: "game_start", ref: "", n: 0, if: [], once: true, do: [act({ do: "set_flag", ref: flag })] });
      spec.rules.push({
        id: `${pylon.id}_lost`, on: "object_destroyed", ref: pylon.id, n: 0, once: true,
        if: [{ test: "flag", ref: flag, op: "is", n: 0 }],
        do: [act({ do: "lose", text: clip(`${Name} fell. Stay beside it and strike the enemies that reach it, then try again.`, 120) })],
      });
      out.push(`quest ${q.id}: stage ${i + 1} defends ${pylon.id}; its fall during that stage now loses the game`);
    });
  }
  return out;
}
