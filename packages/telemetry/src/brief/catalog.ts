import {
  Button, controlActions, controlKind, telemetryKindOf, textStyleOf, type GameSpec, type TelemetryKind, type TextDensity,
} from "@gen/spec";
import { dict, getOwn } from "../aggregate/util";
import { safeId } from "./text";

export type SourceKind = "boss" | "enemy" | "vehicle" | "creature" | "passer-by" | "object";

export interface CatalogSource {
  id: string;
  kind: SourceKind;
  name: string;
  path: string;
  tiers: Record<string, number>;
  tier: number;
  regions: string[];
}

export interface CatalogStage {
  objective: string;
  ref: string;
  to: string;
  target: string;
  targetName: string;
  targetPath: string;
  region: string;
  text: string;
  path: string;
}

export interface CatalogQuest {
  title: string;
  main: boolean;
  mission: string;
  path: string;
  stages: CatalogStage[];
}

export interface CatalogRegion {
  name: string;
  path: string;
  difficulty: number;
  layout: string;
}

export interface CatalogThing {
  name: string;
  path: string;
}

export interface BriefCatalog {
  game: string;
  version: number;
  title: string;
  view: "side" | "top";
  render: "2d" | "3d";
  kind: TelemetryKind;
  open: boolean;
  camera: string;
  difficulty: "relaxed" | "standard" | "tough";
  density: TextDensity;
  gen: number;
  sim: number;
  quests: Record<string, CatalogQuest>;
  regions: Record<string, CatalogRegion>;
  areas: Record<string, { region: string; w: number; h: number }>;
  sources: Record<string, CatalogSource>;
  weapons: Record<string, CatalogThing>;
  vehicles: Record<string, CatalogThing>;
  actions: string[];
  bot: { stages: Record<string, number>; bosses: Record<string, { attempts: number; seconds: number }> } | null;
}

export interface CatalogExtra {
  game: string;
  version: number;
  areas?: Record<string, { region?: string; w: number; h: number }>;
  bot?: { stages: Record<string, number>; bosses: Record<string, { attempts: number; seconds: number }> } | null;
}

const PRESSED = new Set(Object.keys(Button).map((b) => b.toLowerCase()));

interface Named extends CatalogThing {
  id: string;
  region: string;
}

function namedThings(spec: GameSpec): Map<string, Named> {
  const out = new Map<string, Named>();
  const add = (id: string, name: string, path: string, region = "") => {
    if (!out.has(id)) out.set(id, { id, name: name || id, path, region });
  };
  spec.npcs.forEach((n, i) => add(n.id, n.name, `npcs[${i}]`, n.region));
  spec.bosses.forEach((b, i) => add(b.id, b.name, `bosses[${i}]`, spec.regions.find((r) => r.boss === b.id)?.id));
  spec.enemies.forEach((e, i) => add(e.id, e.name, `enemies[${i}]`, spec.regions.find((r) => r.enemies.some((x) => x.enemy === e.id))?.id));
  spec.regions.forEach((r, i) => {
    add(r.id, r.name, `regions[${i}]`, r.id);
    r.landmarks.forEach((l, j) => add(l.id, l.name, `regions[${i}].landmarks[${j}]`, r.id));
  });
  spec.objects.forEach((o, i) => add(o.id, o.name, `objects[${i}]`, o.region));
  spec.items.forEach((x, i) => add(x.id, x.name, `items[${i}]`));
  (spec.vehicles ?? []).forEach((v, i) => add(v.id, v.name, `vehicles[${i}]`));
  (spec.creatures ?? []).forEach((c, i) => add(c.id, c.name, `creatures[${i}]`, c.regions[0]));
  (spec.blocks ?? []).forEach((b, i) => add(b.id, b.name, `blocks[${i}]`, b.regions[0]));
  (spec.jobs ?? []).forEach((j, i) => add(j.id, j.name, `jobs[${i}]`, j.regions[0]));
  (spec.properties ?? []).forEach((p, i) => add(p.id, p.name, `properties[${i}]`));
  (spec.factions ?? []).forEach((f, i) => add(f.id, f.name, `factions[${i}]`));
  return out;
}

const TARGET_IN_TO = new Set(["deliver", "race", "drive"]);
const PLACE_IN_TO = new Set(["deliver", "race", "escort", "steal", "chase", "drive", "tail", "build"]);

function questsOf(spec: GameSpec, things: Map<string, Named>): BriefCatalog["quests"] {
  const out: BriefCatalog["quests"] = dict();
  spec.quests.forEach((q, qi) => {
    out[q.id] = {
      title: q.title, main: q.main, mission: q.mission ? q.mission.kind : "", path: `quests[${qi}]`,
      stages: q.stages.map((s, si): CatalogStage => {
        const { type, ref, to } = s.objective;
        const goal = PLACE_IN_TO.has(type) && to ? things.get(to) : undefined;
        const thing = TARGET_IN_TO.has(type) ? goal ?? things.get(ref) : things.get(ref) ?? goal;
        return {
          objective: type, ref, to, target: thing?.id ?? (ref ? safeId(ref) : ""), targetName: thing?.name ?? "", targetPath: thing?.path ?? "",
          region: (goal ?? thing)?.region || thing?.region || "", text: s.text, path: `quests[${qi}].stages[${si}]`,
        };
      }),
    };
  });
  return out;
}

function sourcesOf(spec: GameSpec): BriefCatalog["sources"] {
  const out: BriefCatalog["sources"] = dict();
  const add = (kind: SourceKind, id: string, name: string, path: string, tiers: Record<string, number>, regions: string[]) => {
    if (!getOwn(out, id)) out[id] = { id, kind, name: name || id, path, tiers, tier: Math.max(0, ...Object.values(tiers)), regions };
  };
  spec.bosses.forEach((b, i) => {
    const power = Math.max(...b.phases.flatMap((p) => p.attacks.map((a) => a.power)));
    const speed = Math.max(...b.phases.flatMap((p) => p.attacks.map((a) => a.speed)));
    add("boss", b.id, b.name, `bosses[${i}]`, { toughness: b.toughness, power, speed }, spec.regions.filter((r) => r.boss === b.id).map((r) => r.id));
  });
  spec.enemies.forEach((e, i) => add("enemy", e.id, e.name, `enemies[${i}]`, { toughness: e.toughness, speed: e.speed, power: e.power },
    spec.regions.filter((r) => r.enemies.some((x) => x.enemy === e.id)).map((r) => r.id)));
  (spec.vehicles ?? []).forEach((v, i) => add("vehicle", v.id, v.name, `vehicles[${i}]`, { toughness: v.toughness, speed: v.speed }, v.regions));
  (spec.creatures ?? []).forEach((c, i) => add("creature", c.id, c.name, `creatures[${i}]`, { health: c.hp, bite: c.bite }, c.regions));
  (spec.peds ?? []).forEach((p, i) => add("passer-by", p.id, p.name, `peds[${i}]`, {}, p.regions));
  spec.objects.forEach((o, i) => add("object", o.id, o.name, `objects[${i}]`, {}, [o.region]));
  return out;
}

function playerWeapons(spec: GameSpec): BriefCatalog["weapons"] {
  const held = new Set([spec.player.primary, spec.player.secondary, spec.player.special, ...spec.items.filter((i) => i.kind === "weapon").map((i) => i.ref || i.id)]);
  const out: BriefCatalog["weapons"] = dict();
  spec.weapons.forEach((w, i) => {
    if (held.has(w.id) && w.kind !== "none") out[w.id] = { name: w.name, path: `weapons[${i}]` };
  });
  return out;
}

function actionsOf(spec: GameSpec): string[] {
  const arms = new Set(spec.items.filter((i) => i.kind === "weapon").map((i) => i.id));
  const usable: Record<string, boolean> = {
    jump: spec.meta.view === "side" || !!spec.open,
    attack: !!spec.player.primary || arms.size > 0,
    secondary: !!spec.player.secondary || arms.size > 0,
    special: !!spec.player.special,
    item: spec.items.length > 0,
    reload: !!spec.open?.arsenal, next: !!spec.open?.arsenal, prev: !!spec.open?.arsenal,
  };
  return controlActions(controlKind(spec)).map((a) => a.id).filter((id) => PRESSED.has(id) && usable[id] !== false);
}

export function briefCatalog(spec: GameSpec, extra: CatalogExtra): BriefCatalog {
  const things = namedThings(spec);
  const regions: BriefCatalog["regions"] = dict();
  const areas: BriefCatalog["areas"] = dict();
  const vehicles: BriefCatalog["vehicles"] = dict();
  spec.regions.forEach((r, i) => {
    regions[r.id] = { name: r.name, path: `regions[${i}]`, difficulty: r.difficulty, layout: r.layout };
    areas[r.id] = { region: r.id, w: 0, h: 0 };
  });
  if (spec.open) areas.open = { region: "", w: 0, h: 0 };
  for (const [id, a] of Object.entries(extra.areas ?? {})) {
    const region = a.region ?? (getOwn(regions, id) ? id : "");
    areas[id] = { region: id === "open" || !getOwn(regions, region) ? "" : region, w: a.w, h: a.h };
  }
  (spec.vehicles ?? []).forEach((v, i) => (vehicles[v.id] = { name: v.name, path: `vehicles[${i}]` }));
  return {
    game: extra.game, version: extra.version, title: spec.meta.title, view: spec.meta.view, render: spec.meta.render,
    kind: telemetryKindOf(spec), open: !!spec.open, camera: spec.meta.camera ?? (spec.open ? "overhead" : ""),
    difficulty: spec.meta.difficulty, density: textStyleOf(spec).density, gen: spec.meta.gen ?? 1, sim: spec.meta.sim ?? 1,
    quests: questsOf(spec, things), regions, areas, sources: sourcesOf(spec), weapons: playerWeapons(spec), vehicles,
    actions: actionsOf(spec), bot: extra.bot ?? null,
  };
}
