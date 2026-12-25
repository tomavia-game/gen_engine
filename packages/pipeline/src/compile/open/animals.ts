import { absentAnimals, animalsIn, animalsOfRef, creatureIs, promisedAnimals, promisesPeace } from "@gen/verify";
import type { Creature, GameSpec, QuestStage } from "@gen/spec";
import { watchedAnimals } from "../../stages/animals";
import { slug } from "../../util/text";
import { isStreet } from "./flesh/build";

type Fix = (m: string) => void;
const MAX_CREATURES = 10;

function regionOfStage(spec: GameSpec, st: QuestStage): string {
  const said = ` ${slug(st.text)} `.replace(/_/g, " ");
  const told = spec.regions.filter((r) => r.landmarks.some((l) => said.includes(` ${slug(l.name).replace(/_/g, " ")} `)));
  if (told.length === 1) return told[0]!.id;
  for (const ref of [st.objective.ref, st.objective.to]) {
    if (!ref) continue;
    const at = spec.objects.find((x) => x.id === ref)?.region ?? spec.npcs.find((n) => n.id === ref)?.region ?? spec.regions.find((r) => r.id === ref || r.landmarks.some((l) => l.id === ref))?.id;
    if (at) return at;
  }
  return "";
}

export function settleAnimals(spec: GameSpec, fix: Fix): void {
  const promise = promisedAnimals(spec);
  const asked = promise ? animalsOfRef(promise.ref) : [];
  if (!asked.length) return;
  const wild = spec.regions.filter((r) => r.layout === "top_open" && !isStreet(r));
  if (!wild.length) return fix("animals: no district of this game is open land, so the animals asked for have nowhere to live");
  const isWild = (id: string) => wild.some((r) => r.id === id);
  const creatures = (spec.creatures ??= []);

  if (promisesPeace(spec)) {
    const used = JSON.stringify([spec.quests, spec.rules, spec.dialogues, spec.jobs ?? [], spec.open ?? {}]);
    for (const e of [...spec.enemies]) {
      const kind = asked.find((n) => creatureIs({ name: e.name, look: { tags: "" } } as Creature, animalsIn(n)[0]!.species));
      if (!kind || used.includes(`"${e.id}"`)) continue;
      spec.enemies = spec.enemies.filter((x) => x !== e);
      for (const r of spec.regions) r.enemies = r.enemies.filter((m) => m.enemy !== e.id);
      fix(`animals: ${e.name} is an animal the player comes to see, not an enemy`);
    }
  }

  const seen = new Map<string, { name: string; regions: Set<string> }>();
  for (const q of spec.quests) for (const st of q.stages) {
    for (const a of watchedAnimals(st.text)) {
      const s = seen.get(a.species) ?? { name: a.name, regions: new Set<string>() };
      const at = regionOfStage(spec, st);
      if (isWild(at)) s.regions.add(at);
      seen.set(a.species, s);
    }
  }
  const placesOf = (species: string): string[] => {
    const told = [...seen].filter(([s]) => s === species || creatureIs({ name: s, look: { tags: "" } } as Creature, species)).flatMap(([, x]) => [...x.regions]);
    const named = wild.filter((r) => [r.name, ...r.landmarks.map((l) => l.name)].some((n) => animalsIn(n).some((a) => a.species === species))).map((r) => r.id);
    return [...new Set([...told, ...named])];
  };
  const everywhere = () => (wild.some((r) => !r.district?.safe) ? [] : wild.map((r) => r.id));
  const add = (name: string, species: string) => {
    let id = slug(name);
    while (creatures.some((c) => c.id === id)) id = `${id}_2`;
    const at = placesOf(species);
    creatures.push({ id, name, kind: "herd", look: { tags: `${name.toLowerCase()}, standing, wild animal` }, regions: at.length ? at : everywhere(), abundance: 3, hp: 3, drops: [], food: "", gives: "", vehicle: "", bite: 0, night: false });
    fix(`animals: ${name} lives in ${at.length ? at.join(", ") : "every wild district"}`);
  };

  for (const [species, s] of seen) {
    if (creatures.length >= MAX_CREATURES - asked.length || creatures.some((c) => creatureIs(c, species))) continue;
    if (asked.some((n) => animalsIn(n)[0]!.species === species)) continue;
    add(s.name, species);
  }
  for (const name of absentAnimals(spec, promise!.ref)) {
    const species = animalsIn(name)[0]!.species;
    const own = creatures.find((c) => creatureIs(c, species));
    if (own) own.regions = placesOf(species).length ? placesOf(species) : everywhere();
    else {
      if (creatures.length >= MAX_CREATURES) {
        const spare = creatures.findLastIndex((c) => !asked.some((n) => creatureIs(c, animalsIn(n)[0]!.species)) && !JSON.stringify(spec.quests).includes(`"${c.id}"`));
        if (spare < 0) continue;
        creatures.splice(spare, 1);
      }
      add(name, species);
    }
  }
  for (const c of creatures) {
    if (!c.regions.length) continue;
    const more = asked.map((n) => animalsIn(n)[0]!.species).filter((s) => creatureIs(c, s)).flatMap(placesOf).filter((r) => !c.regions.includes(r));
    if (more.length) c.regions = [...new Set([...c.regions, ...more])];
  }
}
