import { REGARDS, SCAR_KINDS, plotPeople } from "@gen/spec";
import type { Ctx } from "./context";
import { buildModel } from "./solver/model";
import { canEarnGift } from "./solver/people";
import { itemRead } from "./uses";
import { forEachActionList } from "./view";

export function checkPeople(ctx: Ctx): void {
  const { spec } = ctx;
  if (!spec.npcs.some((n) => n.memory)) return;
  const plot = plotPeople(spec);
  spec.npcs.forEach((n, i) => {
    const m = n.memory;
    if (!m) return;
    const p = `npcs[${i}].memory`;
    if (m.gift && !canEarnGift(spec, n)) {
      ctx.add("regard.gift_unearned", `${p}.gift`, `${n.id} gives ${m.gift} to a player they are loyal to, but nothing the player does can please them.`,
        `Add "help" or "kindness" to what ${n.id} minds, or a regard action that raises it.`);
    }
    if (m.leaves && plot.has(n.id)) {
      ctx.add("regard.leaves_needed", `${p}.leaves`, `${n.id} is set to leave for good, but the main story needs them, so the engine keeps them.`, `Set leaves to false, or give the story step to someone else.`);
    }
    for (const r of REGARDS) {
      if (m.lines.filter((l) => l.regard === r).length > 1) ctx.add("regard.line_twice", `${p}.lines`, `${n.id} has two lines for "${r}"; only the first is ever said.`, `Keep one line for each regard.`);
    }
  });
  ownedNeeds(ctx);
}

function ownedNeeds(ctx: Ctx): void {
  const { spec } = ctx;
  const owned = new Map(spec.objects.filter((o) => o.owner && o.item).map((o) => [o.id, o] as const));
  if (!owned.size) return;
  const sources = buildModel(spec).itemSources;
  for (const o of owned.values()) {
    const only = (sources.get(o.item) ?? []).every((s) => s.type === "object" && owned.has(s.object));
    if (only && itemRead(spec, o.item)) {
      ctx.add("regard.forced_theft", `objects[${spec.objects.indexOf(o)}].owner`, `The game needs ${o.item}, and the only way to have it is to take it from ${o.owner}.`,
        `Give ${o.item} another source, or remove the owner of ${o.id}.`);
    }
  }
}

export function checkScarsUsed(ctx: Ctx): void {
  const { spec } = ctx;
  if (!spec.scars?.length) return;
  const caused = new Set<string>();
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "scar") caused.add(a.ref); }));
  spec.scars.forEach((s, i) => {
    if (!caused.has(s.id)) ctx.add("scar.never", `scars[${i}]`, `Nothing ever causes the lasting change ${s.id}.`, `Add { do: "scar", ref: "${s.id}" } to a rule, stage or conversation.`);
    if (spec.scars!.findIndex((x) => x.region === s.region && x.kind === s.kind) < i) {
      ctx.add("scar.same_twice", `scars[${i}]`, `${s.region} is ${SCAR_KINDS[s.kind].desc.split(":")[0]!.toLowerCase()} by two changes; the player sees little difference the second time.`, `Give ${s.id} another kind or another region.`);
    }
  });
  if (spec.open) ctx.add("scar.open_world", "scars", "Lasting changes rebuild the maps of regional games only; in an open world the change is remembered and rules can read it, but the ground stays the same.", "Remove the scars, or use them only for what rules read.");
}
