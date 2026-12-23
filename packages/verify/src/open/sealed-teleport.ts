import type { Action, GameSpec } from "@gen/spec";
import type { Ctx } from "../context";
import { questsBefore } from "./held";
import { isDistrict } from "./model";

export interface SealedTeleport {
  quest: string;
  qi: number;
  stage: number;
  path: string;
  region: string;
  from: string;
  gate: string;
  conn: string;
}

type Spec = Pick<GameSpec, "quests" | "regions" | "start" | "open">;

export function sealedTeleports(spec: Spec): SealedTeleport[] {
  if (!spec.open) return [];
  const districts = new Set(spec.regions.filter(isDistrict).map((r) => r.id));
  const ways = new Map<string, { from: string; gate: string; conn: string }[]>();
  spec.regions.forEach((r, ri) => {
    if (!districts.has(r.id)) return;
    r.connections.forEach((c, ci) => {
      if (c.to === r.id || !districts.has(c.to) || c.to === spec.start || c.gate?.kind !== "quest") return;
      const list = ways.get(c.to) ?? [];
      list.push({ from: r.id, gate: c.gate.ref, conn: `regions[${ri}].connections[${ci}]` });
      ways.set(c.to, list);
    });
  });
  if (!ways.size) return [];
  const out: SealedTeleport[] = [];
  spec.quests.forEach((q, qi) => {
    let before: Set<string> | undefined;
    const look = (acts: readonly Action[] | undefined, stage: number, path: string) => (acts ?? []).forEach((a, ai) => {
      if (a.do !== "teleport" || !a.ref) return;
      for (const w of ways.get(a.ref) ?? []) {
        if (w.gate === q.id) continue;
        before ??= questsBefore(spec, q.id);
        if (before.has(w.gate)) continue;
        out.push({ quest: q.id, qi, stage, path: `${path}[${ai}]`, region: a.ref, from: w.from, gate: w.gate, conn: w.conn });
      }
    });
    q.stages.forEach((st, si) => {
      look(st.begin, si, `quests[${qi}].stages[${si}].begin`);
      look(st.then, si, `quests[${qi}].stages[${si}].then`);
    });
    look(q.rewards, -1, `quests[${qi}].rewards`);
  });
  return out;
}

export function checkSealedTeleports(ctx: Ctx): void {
  for (const f of sealedTeleports(ctx.spec)) {
    const where = f.stage >= 0 ? `Stage ${f.stage + 1} of mission ${f.quest}` : `The reward of mission ${f.quest}`;
    ctx.add("open.teleport_into_seal", f.path,
      `${where} carries the player into ${f.region}, but the way from ${f.from} into ${f.region} stays shut until mission ${f.gate} is finished (${f.conn}), so the player is locked in ${f.region} and cannot reach anything outside it.`,
      `Open the way into ${f.region} with ${f.quest} (a quest gate on ${f.quest}), or drop the teleport and let the player cross once ${f.gate} is done.`);
  }
}
