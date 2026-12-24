import { settleGenVersion } from "./gen";
import type { Action, GameSpec } from "@gen/spec";
import { unguarded } from "@gen/verify";
import { clip } from "../util/text";

const act = (a: Partial<Action> & { do: Action["do"] }): Action => ({ ref: "", n: 0, at: "", text: "", ...a });
const the = (name: string) => (/^the /i.test(name) ? name : `the ${name}`);

export function guardPylons(spec: GameSpec, fix: (msg: string) => void = () => {}, opts: { asked?: boolean } = {}): string[] {
  if (spec.open) return [];
  const out = [...addDefence(spec, !!opts.asked), ...loseOnFall(spec)];
  if (out.length) settleGenVersion(spec);
  for (const m of out) fix(m);
  return out;
}

function addDefence(spec: GameSpec, asked: boolean): string[] {
  const pylons = spec.objects.filter((o) => o.type === "pylon");
  if (!pylons.length) return [];
  const mainDefends = new Set(spec.quests.filter((q) => q.main).flatMap((q) => q.stages).filter((s) => s.objective.type === "defend").map((s) => s.objective.ref));
  if (pylons.some((p) => mainDefends.has(p.id))) return [];
  const waveRegions = spec.regions.filter((r) => r.waves && r.enemies.length);
  const sideDefends = new Set(spec.quests.filter((q) => !q.main).flatMap((q) => q.stages).filter((s) => s.objective.type === "defend").map((s) => s.objective.ref));
  const inWaves = pylons.filter((p) => waveRegions.some((r) => r.id === p.region));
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
