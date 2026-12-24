import type { GameSpec, QuestStage } from "@gen/spec";
import type { Ctx } from "../context";
import { stageRefs } from "../promises";

export interface PlaceHit {
  path: string;
  quest: number;
  stage: number;
  places: string[];
  text: string;
}

const EXACT = new Set(["talk", "reach", "drive", "deliver", "escort", "tail", "steal", "race", "job", "buy"]);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const named = (text: string, name: string) => name.length > 2 && new RegExp(`(^|[^A-Za-z])${esc(name)}($|[^A-Za-z])`, "i").test(text);

function stagePlaces(spec: GameSpec, st: QuestStage): { landmarks: Set<string>; regions: Set<string> } {
  const refs = stageRefs(spec, st);
  const landmarks = new Set<string>();
  const regions = new Set<string>();
  const regionOfLandmark = new Map<string, string>();
  for (const r of spec.regions) for (const l of r.landmarks) regionOfLandmark.set(l.id, r.id);
  const addLandmark = (id: string) => {
    if (!regionOfLandmark.has(id)) return;
    landmarks.add(id);
    regions.add(regionOfLandmark.get(id)!);
  };
  for (const id of refs) {
    if (spec.regions.some((r) => r.id === id)) regions.add(id);
    addLandmark(id);
    const npc = spec.npcs.find((n) => n.id === id);
    if (npc) (regions.add(npc.region), npc.at && addLandmark(npc.at));
    const ob = spec.objects.find((o) => o.id === id);
    if (ob) (regions.add(ob.region), ob.at && addLandmark(ob.at));
    for (const r of spec.regions) if (r.enemies.some((e) => e.enemy === id) || r.boss === id) regions.add(r.id);
    for (const b of spec.blocks ?? []) if (b.drops.some((d) => d.item === id)) for (const r of b.regions ?? []) regions.add(r);
    for (const c of spec.creatures ?? []) if (c.id === id || c.drops.some((d) => d.item === id)) for (const r of c.regions ?? []) regions.add(r);
    const job = (spec.jobs ?? []).find((j) => j.id === id);
    if (job) addLandmark(job.at);
    const prop = (spec.properties ?? []).find((x) => x.id === id);
    if (prop) addLandmark(prop.at);
  }
  return { landmarks, regions };
}

export function strayPlaces(spec: GameSpec): PlaceHit[] {
  if (!spec.open) return [];
  const out: PlaceHit[] = [];
  const landmarks = spec.regions.flatMap((r) => r.landmarks.map((l) => ({ id: l.id, name: l.name, region: r.id })));
  const regions = spec.regions.map((r) => ({ id: r.id, name: r.name }));
  spec.quests.forEach((q, qi) => {
    if (!q.mission) return;
    q.stages.forEach((st, si) => {
      if (!st.text) return;
      const about = stagePlaces(spec, st);
      if (!about.landmarks.size && !about.regions.size) return;
      const spread = !EXACT.has(st.objective.type) || about.landmarks.size === 0;
      const regionNames = new Set(spec.regions.filter((r) => about.regions.has(r.id)).map((r) => r.name.toLowerCase()));
      const lms = landmarks.filter((l) => named(st.text, l.name));
      const rgs = regions.filter((r) => named(st.text, r.name) && !lms.some((l) => named(l.name, r.name)));
      const bad = [
        ...lms.filter((l) => !about.landmarks.has(l.id) && !regionNames.has(l.name.toLowerCase()) && !(spread && about.regions.has(l.region))).map((l) => l.name),
        ...rgs.filter((r) => !about.regions.has(r.id)).map((r) => r.name),
      ];
      if (bad.length) out.push({ path: `quests[${qi}].stages[${si}].text`, quest: qi, stage: si, places: [...new Set(bad)], text: st.text });
    });
  });
  return out;
}

export function checkStagePlaces(ctx: Ctx): void {
  for (const h of strayPlaces(ctx.spec)) {
    ctx.add("text.stray_place", h.path, `"${h.text.slice(0, 120)}" names ${h.places.join(", ")}, which the stage does not send the player to.`,
      `Name the place the stage's target is at, or leave the place out (the guide says where).`, "warn");
  }
}
