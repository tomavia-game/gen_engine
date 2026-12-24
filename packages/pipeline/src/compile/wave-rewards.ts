import type { GameSpec } from "@gen/spec";
import { objectUsed } from "@gen/verify/chests";
import { GIVING_OBJECTS } from "@gen/verify/supply";
import { waveGifts } from "@gen/verify/waves";

type SpecObject = GameSpec["objects"][number];

function hadElsewhere(spec: GameSpec, o: SpecObject): boolean {
  const gives = (acts: { do: string; ref: string }[]) => acts.some((a) => (a.do === "give_item" || a.do === "spawn_item") && a.ref === o.item);
  return spec.regions.some((r) => r.beats.some((b) => b.beat === "treasure" && b.ref === o.item))
    || spec.objects.some((x) => x !== o && !x.hidden && x.item === o.item && GIVING_OBJECTS.has(x.type))
    || spec.rules.some((r) => gives(r.do))
    || spec.quests.some((q) => gives(q.rewards) || q.stages.some((st) => gives(st.then)));
}

export function settleWaveRewards(spec: GameSpec, fix: (msg: string) => void): void {
  const { items: gifts } = waveGifts(spec);
  if (!gifts.size) return;
  for (const r of spec.regions) {
    const before = r.beats.length;
    r.beats = r.beats.filter((b) => !(b.beat === "treasure" && gifts.has(b.ref)));
    if (r.beats.length < before) fix(`region ${r.id}: ${before - r.beats.length} treasure of wave rewards removed; a wave_cleared rule gives them`);
  }
  for (let i = spec.objects.length - 1; i >= 0; i--) {
    const o = spec.objects[i]!;
    if (!o.item || !GIVING_OBJECTS.has(o.type) || o.flag || objectUsed(spec, o.id)) continue;
    const early = !o.hidden && gifts.has(o.item);
    const dead = o.hidden && hadElsewhere(spec, o);
    if (!early && !dead) continue;
    spec.objects.splice(i, 1);
    fix(early ? `object ${o.id}: held ${o.item}, which a cleared wave gives; removed` : `object ${o.id}: hidden and never shown, and ${o.item} is had another way; removed`);
  }
}
