import { GEN_PAID_MOVES, type Action, type GameSpec } from "@gen/spec";
import { locateRef } from "./locate";

export interface Payment {
  ability: string;
  quest: string;
  stage: number;
  payer: string;
  region: string;
  beat: number;
}

type Stage = GameSpec["quests"][number]["stages"][number];

export const paymentId = (p: Payment): string => `${p.quest}/${p.stage}/${p.ability}`;

export const targetOf = ({ objective: o }: Stage): string => (o.type === "deliver" && o.to ? o.to : o.ref);

export const plansPayments = (spec: GameSpec): boolean => spec.meta.view === "side" && !spec.open && (spec.meta.gen ?? 1) >= GEN_PAID_MOVES;

function beatOf(spec: GameSpec, region: string, target: string): number {
  const beats = spec.regions.find((r) => r.id === region)?.beats ?? [];
  const at = spec.objects.find((o) => o.id === target)?.at || spec.npcs.find((n) => n.id === target)?.at || target;
  const own = beats.findIndex((b) => b.ref === target);
  const beat = own >= 0 ? own : beats.findIndex((b) => b.beat === "landmark" && b.ref === at);
  return beat < 0 ? beats.length : beat;
}

export function paidMoves(spec: GameSpec): Payment[] {
  const out: Payment[] = [];
  const pays = (acts: Action[], q: GameSpec["quests"][number], stage: number) => {
    const paying = q.stages[stage];
    const payer = paying && targetOf(paying);
    const region = payer && locateRef(spec, payer);
    if (!region) return;
    const beat = Math.max(...q.stages.slice(0, stage + 1).map(targetOf).filter((t) => locateRef(spec, t) === region).map((t) => beatOf(spec, region, t)));
    for (const a of acts) {
      const item = a.do === "give_item" ? spec.items.find((i) => i.id === a.ref && i.kind === "ability") : undefined;
      const ability = a.do === "grant_ability" ? a.ref : item?.ref;
      if (!ability || spec.player.abilities.some((x) => x === ability)) continue;
      const payment = { ability, quest: q.id, stage, payer, region, beat };
      if (!out.some((p) => paymentId(p) === paymentId(payment))) out.push(payment);
    }
  };
  for (const q of spec.quests) {
    q.stages.forEach((s, k) => pays(s.then, q, k));
    for (const r of spec.rules) if (r.on === "quest_stage" && r.ref === q.id && !r.if.length) pays(r.do, q, r.n ? r.n - 1 : 0);
  }
  return out;
}

export function regionsBefore(spec: GameSpec, start: string, payment: Payment): Set<string> {
  const seen = new Set([start]);
  for (const id of seen) for (const c of spec.regions.find((r) => r.id === id)?.connections ?? []) {
    const shut = (c.gate?.kind === "ability" && c.gate.ref === payment.ability) || (c.gate?.kind === "quest" && c.gate.ref === payment.quest);
    if (!shut) seen.add(c.to);
  }
  return seen;
}
