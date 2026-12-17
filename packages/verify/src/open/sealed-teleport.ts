/**
 * A mission that carries the player into a sealed district before the way in opens (issue #290, a generated
 * sky-islands game).
 *
 * A district whose only way in is a quest gate on mission G is sealed until G is done: the world generator builds
 * the crossing as a shut gate (a bridge, a door), and a one-sided gate (gate on the way in, an ungated connection
 * back) is the normal form of a sealed district (districts.ts, open.seal_leak). A `teleport` action of an earlier
 * mission Q (a stage's begin or then, or Q's rewards) puts the player inside that district anyway. The static
 * solver counts the district as entered and every other district as still reachable, so verification passes; in
 * the built world the crossing is still shut, so the player is locked in until G, and any step of Q (or of the
 * missions between Q and G) that needs a place outside can never be done, by the bot or by a person.
 *
 * `sealedTeleports` finds each such action: its target R is a top_open district that is not the start district,
 * some district X has a connection into R gated by a `quest` gate on G, and Q is not G and does not come after G
 * (G is not in `questsBefore(spec, Q)`). Only quest gates are read: a flag, items, tool, key or rep gate may well
 * be open by the time Q runs (another mission set the flag, the player holds the key or the tool), and telling
 * which needs the progression search; those are out of scope here.
 *
 * `open.teleport_into_seal` reports each finding; compile/open/sealed-teleport.ts in @gen/pipeline mends it (the
 * gate opens with the earliest mission that carries the player in). Pure and deterministic.
 */
import type { Action, GameSpec } from "@gen/spec";
import type { Ctx } from "../context";
import { questsBefore } from "./held";
import { isDistrict } from "./model";

export interface SealedTeleport {
  /** The mission whose action carries the player in. */
  quest: string;
  qi: number;
  /** The stage index of the action, or -1 for the mission's rewards. */
  stage: number;
  /** Path of the action ("quests[2].stages[0].begin[1]", "quests[2].rewards[0]"). */
  path: string;
  /** The sealed district. */
  region: string;
  /** The district the gated way in starts from. */
  from: string;
  /** The mission the way in waits for. */
  gate: string;
  /** Path of the gated connection ("regions[1].connections[0]"). */
  conn: string;
}

type Spec = Pick<GameSpec, "quests" | "regions" | "start" | "open">;

/** Every teleport into a district whose way in a quest gate keeps shut until a mission that is not done by then. */
export function sealedTeleports(spec: Spec): SealedTeleport[] {
  if (!spec.open) return [];
  const districts = new Set(spec.regions.filter(isDistrict).map((r) => r.id));
  // The quest-gated ways in, per district.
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

/** `open.teleport_into_seal`: see the file comment. */
export function checkSealedTeleports(ctx: Ctx): void {
  for (const f of sealedTeleports(ctx.spec)) {
    const where = f.stage >= 0 ? `Stage ${f.stage + 1} of mission ${f.quest}` : `The reward of mission ${f.quest}`;
    ctx.add("open.teleport_into_seal", f.path,
      `${where} carries the player into ${f.region}, but the way from ${f.from} into ${f.region} stays shut until mission ${f.gate} is finished (${f.conn}), so the player is locked in ${f.region} and cannot reach anything outside it.`,
      `Open the way into ${f.region} with ${f.quest} (a quest gate on ${f.quest}), or drop the teleport and let the player cross once ${f.gate} is done.`);
  }
}
