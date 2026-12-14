/**
 * A mission's stage line that sends the player somewhere else than the stage's target (issue #76,
 * Woolwind: "Find 3 Wool Tufts at Storm Crown" while the tufts lay at the Great Windmill; "Talk to
 * Rook at the Long Rope Bridge" while he stood at the Petal Shrine).
 *
 * A place a stage line names (a landmark or a district, by its game name) must be one the stage
 * is about: a landmark among the stage's own refs and places (its objective, the people and
 * things it names and where they stand, the places its actions spawn at), a district one of
 * those lies in. The text pass rewrites such a line from the stage (text/final.ts), as for a
 * stray item.
 */
import type { GameSpec, QuestStage } from "@gen/spec";
import type { Ctx } from "../context";
import { stageRefs } from "../promises";

export interface PlaceHit {
  path: string;
  quest: number;
  stage: number;
  /** Names of the places the line names that the stage is not about. */
  places: string[];
  text: string;
}

/** Objectives whose target stands at one landmark: a line naming another landmark sends the player wrong. */
const EXACT = new Set(["talk", "reach", "drive", "deliver", "escort", "tail", "steal", "race", "job", "buy"]);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const named = (text: string, name: string) => name.length > 2 && new RegExp(`(^|[^A-Za-z])${esc(name)}($|[^A-Za-z])`, "i").test(text);

/** Landmark ids and district ids a stage is about. */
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
    // Enemies, bosses and items of the stage are where the world puts them: their districts count too.
    for (const r of spec.regions) if (r.enemies.some((e) => e.enemy === id) || r.boss === id) regions.add(r.id);
    for (const b of spec.blocks ?? []) if (b.drops.some((d) => d.item === id)) for (const r of b.regions ?? []) regions.add(r);
    for (const c of spec.creatures ?? []) if (c.id === id || c.drops.some((d) => d.item === id)) for (const r of c.regions ?? []) regions.add(r);
    // A side job or a place to buy is at its landmark.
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
      // A stage about no place at all (survive, escape, a count of any kind): what it names is not checked.
      if (!about.landmarks.size && !about.regions.size) return;
      // A building is a region and a landmark of one name ("the Drip Loft"): either is the same place.
      // A person or a place is at one landmark; foes, things to use or gather are spread over their district.
      const spread = !EXACT.has(st.objective.type) || about.landmarks.size === 0;
      const regionNames = new Set(spec.regions.filter((r) => about.regions.has(r.id)).map((r) => r.name.toLowerCase()));
      const lms = landmarks.filter((l) => named(st.text, l.name));
      // A district named only as part of a landmark's name ("Harbor Row Docks") is not named on its own.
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
