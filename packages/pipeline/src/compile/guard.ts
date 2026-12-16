/**
 * A defend game with nothing to defend (issue #69, step e). When the goal says to guard or defend something,
 * the game has pylons (objects enemies wear down) in a region that runs waves, and no defend stage names one,
 * the main quest gets the defence it promised: a `defend` stage on the first such pylon, placed before the last
 * survive stage there (the attackers of the waves go for it, sim ai/kernel.ts besiege; the arena stands it near
 * the wave spawns, worldgen top/arena.ts), and a rule that loses the game with its own plain line when it falls
 * during that stage (trigger object_destroyed, guarded by a flag the stage before sets and the defend stage
 * clears, so a pylon broken at another time does not end the game).
 *
 * NOT WIRED into compile yet: the verify bot cannot play the stage. In a sealed arena it engages enemies across the
 * whole room (bot.ts, engageR 60) and walks away from the target, which the attackers then wear down (on the
 * rebuilt Straw Sentinel the mid bot lost 7 s into the stage, 28 tiles from the pumpkin). Wire it once the bot
 * fights only near a target it defends (stream G's bot.ts).
 */
import { settleGenVersion } from "./gen";
import type { Action, GameSpec } from "@gen/spec";
import { unguarded } from "@gen/verify";
import { clip } from "../util/text";

const act = (a: Partial<Action> & { do: Action["do"] }): Action => ({ ref: "", n: 0, at: "", text: "", ...a });

export function guardPylons(spec: GameSpec, fix: (msg: string) => void = () => {}): string[] {
  if (spec.open) return [];
  const u = unguarded(spec);
  if (!u) return [];
  const waveRegions = spec.regions.filter((r) => r.waves && r.enemies.length);
  const pylon = u.pylons.find((p) => waveRegions.some((r) => r.id === p.region));
  if (!pylon) return [];
  const region = waveRegions.find((r) => r.id === pylon.region)!;
  const q = spec.quests.find((x) => x.main && x.stages.some((s) => s.objective.type === "survive"));
  if (!q) return [];
  const at = q.stages.map((s, i) => (s.objective.type === "survive" ? i : -1)).filter((i) => i >= 0).pop()!;
  const name = /^the /i.test(pylon.name) ? pylon.name : `the ${pylon.name}`;
  const Name = name[0]!.toUpperCase() + name.slice(1);
  const flag = `guarding_${pylon.id}`;
  q.stages.splice(at, 0, {
    text: clip(`Defend ${name} in ${/^the /i.test(region.name) ? region.name : `the ${region.name}`}`, 80),
    objective: { type: "defend", ref: pylon.id, to: "", n: region.waves!.seconds },
    then: [act({ do: "clear_flag", ref: flag })],
  });
  if (at > 0) q.stages[at - 1]!.then.push(act({ do: "set_flag", ref: flag }));
  else spec.rules.push({ id: `${flag}_start`, on: "game_start", ref: "", n: 0, if: [], once: true, do: [act({ do: "set_flag", ref: flag })] });
  spec.rules.push({
    id: `${pylon.id}_lost`, on: "object_destroyed", ref: pylon.id, n: 0, once: true,
    if: [{ test: "flag", ref: flag, op: "is", n: 0 }],
    do: [act({ do: "lose", text: clip(`${Name} fell. Stay beside it and strike the enemies that reach it, then try again.`, 120) })],
  });
  // The arena then stands the pylon in the fight: a generator version-2 feature (compile/gen.ts).
  settleGenVersion(spec);
  const msg = `quest ${q.id}: the goal says to guard ${pylon.id}; a defend stage on it was added before stage ${at + 1}, and its fall loses the game`;
  fix(msg);
  return [msg];
}
