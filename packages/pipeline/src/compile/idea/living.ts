import { mindsOf, plotPeople, type GameSpec, type NpcMemory } from "@gen/spec";
import { itemRead } from "@gen/verify";
import { canEarnGift } from "@gen/verify/solver/people";
import type { Concept } from "../../idea/concept";
import type { IdeaParts } from "../../idea/parts";
import { clip, slug } from "../../util/text";
import type { Ctx } from "../logic";
import type { Fix, IdeaWorld } from "./types";

export function registerScars(c: Concept | undefined, parts: IdeaParts, stored: GameSpec["scars"], ctx: Ctx): void {
  if (stored) for (const s of stored) ctx.t.scar.add(s.id, "");
  else for (const s of rawScars(c, parts)) ctx.t.scar.add(s.id, "", `${s.region}_${s.kind}`);
}

function rawScars(c: Concept | undefined, parts: IdeaParts): NonNullable<IdeaParts["scars"]> {
  if (parts.scars?.length) return parts.scars.slice(0, 6);
  return (c?.changes ?? []).slice(0, 4).map((x) => ({ id: slug(`${x.where}_${x.kind}`), region: x.where, kind: x.kind, text: "" }));
}

export function scarsOf(c: Concept, parts: IdeaParts, ctx: Ctx, fix: Fix): GameSpec["scars"] {
  const seen = new Set<string>();
  const out = rawScars(c, parts).flatMap((s, i) => {
    const region = ctx.t.region.resolve(s.region);
    const id = ctx.t.scar.ids[i];
    if (region && seen.has(`${region} ${s.kind}`)) {
      fix(`lasting change ${s.id}: ${region} is already ${s.kind} by another; left out`);
      return [];
    }
    seen.add(`${region} ${s.kind}`);
    if (region && id) return [{ id, region, kind: s.kind, text: clip(s.text, 100) }];
    fix(`lasting change ${s.id}: no place called "${s.region}"; left out`);
    return [];
  });
  return out.length ? out : undefined;
}

export function memoryOf(parts: IdeaParts, w: IdeaWorld, ctx: Ctx): Record<string, NpcMemory> | undefined {
  const out: Record<string, NpcMemory> = {};
  for (const p of (parts.people ?? []).slice(0, 6)) {
    const npc = ctx.t.npc.resolve(p.npc);
    if (!npc || out[npc] || !w.npcs.some((n) => n.id === npc)) continue;
    const line = (regard: NpcMemory["lines"][number]["regard"], text: string) => (text ? [{ regard, text: clip(text, 160) }] : []);
    out[npc] = {
      minds: [...new Set(p.minds)].slice(0, 4), tells: p.tells.map((x) => ctx.t.npc.resolve(x)).filter((x) => x && x !== npc).slice(0, 4),
      leaves: p.leaves, gift: ctx.t.item.resolve(p.gift), lines: [...line("warm", p.warm), ...line("cold", p.cold), ...line("hates", p.hates)],
    };
  }
  return Object.keys(out).length ? out : undefined;
}

export function attachScars(spec: GameSpec, fix: Fix): void {
  if (!spec.scars) return;
  const lists = [...spec.rules.map((r) => r.do), ...spec.quests.flatMap((q) => [q.rewards, ...q.stages.flatMap((s) => [s.then, s.begin ?? []])]), ...spec.dialogues.flatMap((d) => d.nodes.flatMap((n) => [n.do, ...n.choices.map((c) => c.do)]))];
  const caused = new Set(lists.flat().filter((a) => a.do === "scar").map((a) => a.ref));
  const shape = spec.shape as { trouble?: { do: { do: string; ref: string }[] }; moments?: { do: { do: string; ref: string }[] }[] } | undefined;
  for (const a of [...(shape?.trouble?.do ?? []), ...(shape?.moments ?? []).flatMap((m) => m.do)]) if (a.do === "scar") caused.add(a.ref);
  const main = spec.quests.find((q) => q.id === spec.win.ref) ?? spec.quests.find((q) => q.main);
  for (const s of spec.scars) {
    if (caused.has(s.id) || !main) continue;
    const here = main.stages.filter((st) => regionOf(spec, st.objective.ref) === s.region && st.then.length < 6);
    const stage = here[here.length - 1] ?? main.stages[Math.floor((main.stages.length - 1) / 2)];
    if (!stage) continue;
    stage.then.push({ do: "scar", ref: s.id, n: 0, at: "", text: "" });
    fix(`lasting change ${s.id}: nothing caused it; it now happens when "${stage.text}" is done`);
  }
}

const TAKEN = new Set(["chest", "pickup"]);

export function settlePeople(spec: GameSpec, fix: Fix): void {
  if (!spec.npcs.some((n) => n.memory)) return;
  const plot = plotPeople(spec);
  for (const n of spec.npcs) {
    const m = n.memory;
    if (!m) continue;
    if (m.leaves && plot.has(n.id)) {
      m.leaves = false;
      fix(`${n.id}: the main story needs them, so they never leave`);
    }
    if (m.gift && !canEarnGift(spec, n)) {
      m.minds = [...mindsOf(m), "help"];
      fix(`${n.id}: nothing could earn ${m.gift}; helping them now does`);
    }
    if (!mindsOf(m).includes("theft") || spec.objects.some((o) => o.owner === n.id)) continue;
    const theirs = spec.objects.find((o) => TAKEN.has(o.type) && o.region === n.region && !o.owner && !!o.item && !itemRead(spec, o.item));
    if (!theirs) continue;
    theirs.owner = n.id;
    fix(`${theirs.id} belongs to ${n.id}, who minds theft`);
  }
}

function regionOf(spec: GameSpec, ref: string): string {
  return spec.regions.find((r) => r.id === ref || r.boss === ref || r.landmarks.some((l) => l.id === ref) || r.beats.some((b) => b.ref === ref))?.id
    ?? spec.npcs.find((n) => n.id === ref)?.region ?? spec.objects.find((o) => o.id === ref)?.region ?? "";
}
