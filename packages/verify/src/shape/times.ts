import { CLOCK_PLAN, type Action, type Cond, type GameSpec } from "@gen/spec";
import { forEachActionList } from "../view";

interface Errand {
  region: string;
  needs: { item?: string; flag?: string }[];
}

const DEPTH = 4;

function hops(spec: GameSpec): (from: string, to: string) => number {
  const next = new Map(spec.regions.map((r) => [r.id, r.connections.map((c) => c.to)]));
  const from = new Map<string, Map<string, number>>();
  return (a, b) => {
    let seen = from.get(a);
    if (!seen) {
      seen = new Map([[a, 0]]);
      for (const r of seen.keys()) for (const to of next.get(r) ?? []) if (!seen.has(to)) seen.set(to, seen.get(r)! + 1);
      from.set(a, seen);
    }
    return seen.get(b) ?? Infinity;
  };
}

const needsOf = (conds: readonly Cond[]): Errand["needs"] =>
  conds.flatMap((c): Errand["needs"] => (c.test === "has_item" && c.op !== "not" && c.op !== "lt" ? [{ item: c.ref }] : c.test === "flag" && c.op !== "not" ? [{ flag: c.ref }] : []));

function flagErrands(spec: GameSpec): Map<string, Errand[]> {
  const out = new Map<string, Errand[]>();
  const add = (flag: string, e: Errand) => out.set(flag, [...(out.get(flag) ?? []), e]);
  const gateNeeds = (g: { kind: string; ref: string } | undefined): Errand["needs"] =>
    g?.kind === "key" || g?.kind === "items" ? [{ item: g.ref }] : g?.kind === "flag" ? [{ flag: g.ref }] : [];
  for (const o of spec.objects) if (o.flag) add(o.flag, { region: o.region, needs: gateNeeds(o.gate) });
  forEachActionList(spec, (list, path) => {
    for (const a of list as Action[]) {
      if (a.do !== "set_flag") continue;
      const d = /^dialogues\[(\d+)\]\.nodes\[(\d+)\](?:\.choices\[(\d+)\])?/.exec(path);
      const r = /^rules\[(\d+)\]/.exec(path);
      if (d) {
        const talk = spec.dialogues[Number(d[1])]!;
        const conds = d[3] === undefined ? [] : talk.nodes[Number(d[2])]!.choices[Number(d[3])]!.if;
        for (const n of spec.npcs) if (n.dialogue === talk.id) add(a.ref, { region: n.region, needs: needsOf(conds) });
      } else if (r) {
        const rule = spec.rules[Number(r[1])]!;
        const region = rule.on === "interact" ? spec.objects.find((o) => o.id === rule.ref)?.region
          : rule.on === "enter_region" ? rule.ref
            : rule.on === "enter_landmark" ? spec.regions.find((x) => x.landmarks.some((l) => l.id === rule.ref))?.id
              : "";
        const first = rule.on === "item_collected" ? [{ item: rule.ref }] : rule.on === "flag_set" ? [{ flag: rule.ref }] : [];
        if (region || first.length) add(a.ref, { region: region ?? "", needs: [...first, ...needsOf(rule.if)] });
      }
    }
  });
  return out;
}

export function itemRegions(spec: GameSpec, item: string): string[] {
  if (spec.player.items.some((x) => x.item === item)) return [""];
  const out = spec.objects.filter((o) => o.item === item).map((o) => o.region);
  for (const r of spec.regions) if (r.beats.some((b) => (b.beat === "treasure" || b.beat === "secret") && b.ref === item)) out.push(r.id);
  for (const e of spec.enemies) if (e.drops.some((d) => d.item === item)) for (const r of spec.regions) if (r.enemies.some((x) => x.enemy === e.id)) out.push(r.id);
  for (const n of spec.npcs) if (n.shop.some((x) => x.item === item)) out.push(n.region);
  forEachActionList(spec, (list, path) => {
    if (!(list as Action[]).some((a) => (a.do === "give_item" || a.do === "spawn_item") && a.ref === item)) return;
    const d = /^dialogues\[(\d+)\]/.exec(path);
    if (d) for (const n of spec.npcs) if (n.dialogue === spec.dialogues[Number(d[1])]!.id) out.push(n.region);
  });
  return [...new Set(out)];
}

export interface Trip {
  seconds: number;
  at: string;
}

export function missionTimes(spec: GameSpec): (flag: string, from: string) => Trip | null {
  const byId = new Map(spec.quests.map((q) => [q.id, q]));
  const chain = (id: string): number => {
    const seen = new Set<string>();
    const todo = [id];
    for (const at of todo) {
      if (seen.has(at)) continue;
      seen.add(at);
      for (const r of byId.get(at)?.mission?.requires ?? []) if (r.kind === "quest") todo.push(r.ref);
    }
    return seen.size;
  };
  const talk = errands(spec);
  return (flag, from) => {
    const by = spec.quests.filter((q) => [q.rewards, ...q.stages.map((s) => s.then)].some((list) => list.some((a) => a.do === "set_flag" && a.ref === flag)));
    if (!by.length) return talk(flag, from);
    return { seconds: Math.min(...by.map((q) => chain(q.id))) * CLOCK_PLAN.missionSeconds, at: from };
  };
}

export const errandTimes = (spec: GameSpec): ((flag: string, from: string) => Trip | null) => (spec.open ? missionTimes(spec) : errands(spec));

function errands(spec: GameSpec): (flag: string, from: string) => Trip | null {
  const known = flagErrands(spec);
  const gap = hops(spec);
  const walk = (at: Trip, to: string): Trip => {
    if (!to) return at;
    const n = gap(at.at, to);
    return { seconds: at.seconds + (n ? n + 0.5 : 0.5) * CLOCK_PLAN.areaSeconds + CLOCK_PLAN.actSeconds, at: to };
  };
  const least = (list: (Trip | null)[]) => list.reduce<Trip | null>((a, b) => (b && Number.isFinite(b.seconds) && (!a || b.seconds < a.seconds) ? b : a), null);
  const toFlag = (flag: string, at: Trip, depth: number): Trip | null =>
    depth > DEPTH ? null : least((known.get(flag) ?? []).map((e) => {
      let t: Trip | null = at;
      for (const n of e.needs) t = t && (n.item ? least(itemRegions(spec, n.item).map((r) => walk(t!, r))) : toFlag(n.flag!, t, depth + 1));
      return t && walk(t, e.region);
    }));
  return (flag, from) => toFlag(flag, { seconds: 0, at: from }, 0);
}
