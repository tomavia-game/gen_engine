/**
 * The last place of an open world's story is shut until the story opens it, and a key opens something
 * (study round A, ringside-couriers-03: the Governor's Spire stood open from the first minute, the Spire
 * Keycard opened nothing, and the game was won in 130 s without a mission).
 *
 * `finaleSeal` finds the special region the finale ends in when a way the world builds into it is ungated and
 * no other mission needs it, and says which gate belongs on it: the idle key a story mission hands out (one the
 * finale does not need again inside), else a gate already written on a way the world does not build, else the
 * idle flag a story mission sets for it, else the mission the finale requires. The ways are read as the world
 * generator reads them (`specialDoorWays` in @gen/worldgen): one door, in the first district joined either way,
 * gated by that district's own connection; portals; exits from other special regions. The check reports it
 * (`open.finale_open`); the pipeline applies the same answer (compile/open/seals.ts `sealFinale`, and the
 * static repair before any model round), so the rule is written once.
 */
import type { Action, GameSpec, Gate, Quest } from "@gen/spec";
import { portalWays, specialDoorWays } from "@gen/worldgen";
import type { Ctx } from "../context";

type Shape = Pick<GameSpec, "regions" | "quests" | "items" | "npcs" | "objects" | "start"> & { open?: { home?: string } | undefined; dialogues?: GameSpec["dialogues"] | undefined };

export interface FinaleSeal {
  /** The special region the finale ends in. */
  region: string;
  /**
   * Open ways in to shut: connections (region index and connection index) the world builds a way from. The
   * district its door is built in may have no connection written (only the region names it): `conn` is -1,
   * and the seal is a new connection `{ to: region }` on that district, the side the generator reads.
   */
  ways: { from: number; conn: number }[];
  /** Portal objects into it with no gate (indexes in spec.objects). */
  portals: number[];
  gate: Gate;
  /** Which rule chose the gate, for the fix line ("written": a gate already written on a way the world does not build). */
  by: "key" | "flag" | "quest" | "written";
}

const isDistrict = (r: { layout: string }) => r.layout === "top_open";

function regionOf(s: Shape, id: string): string {
  if (!id) return "";
  if (s.regions.some((r) => r.id === id)) return id;
  const lm = s.regions.find((r) => r.landmarks.some((l) => l.id === id));
  if (lm) return lm.id;
  const npc = s.npcs.find((n) => n.id === id);
  if (npc) return npc.region;
  const boss = s.regions.find((r) => r.boss === id);
  if (boss) return boss.id;
  return s.objects.find((o) => o.id === id)?.region ?? "";
}

const stageActions = (q: Quest): Action[] => q.stages.flatMap((st) => [...(st.begin ?? []), ...st.then]);

/** Regions a mission's giver, place, objectives and begin actions are in. */
function placesOf(s: Shape, q: Quest): Set<string> {
  const out = new Set<string>();
  const add = (id: string | undefined) => { const r = regionOf(s, id ?? ""); if (r) out.add(r); };
  add(q.mission?.giver);
  add(q.mission?.at);
  for (const st of q.stages) {
    add(st.objective.ref);
    add(st.objective.to);
    for (const a of st.begin ?? []) add(a.at);
    // A choice is made with whoever's dialogue sets its flag (#290: "Tell Thrum your choice" in the mission before
    // the finale, Thrum standing in the finale's hall, and the hall sealed behind that same mission).
    if (st.objective.type === "choice" && st.objective.ref) {
      const speakers = (s.dialogues ?? []).filter((d) => d.nodes.some((n) => n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === st.objective.ref)))).map((d) => d.id);
      const where = s.npcs.filter((n) => speakers.includes(n.dialogue ?? "")).map((n) => n.region);
      // Only when every speaker stands in one place: a choice two people offer can be made with either.
      if (where.length && where.every((r) => r === where[0])) out.add(where[0]!);
    }
  }
  return out;
}

/** Key items no connection, object or key door names. */
export function idleKeys(s: Pick<GameSpec, "regions" | "objects" | "items">): string[] {
  const named = new Set<string>();
  for (const r of s.regions) {
    for (const c of r.connections) if (c.gate && (c.gate.kind === "key" || c.gate.kind === "items")) named.add(c.gate.ref);
    for (const b of r.beats) if (b.beat === "key_door" && b.ref) named.add(b.ref);
  }
  for (const o of s.objects) if (o.gate && (o.gate.kind === "key" || o.gate.kind === "items")) named.add(o.gate.ref);
  return s.items.filter((i) => i.kind === "key" && !named.has(i.id)).map((i) => i.id);
}

/** The special region the finale ends in: the last of its stages' places that is not an open district. */
export function finaleRegion(s: Shape): string {
  const finale = s.quests.find((q) => q.mission?.kind === "finale");
  if (!finale) return "";
  let out = "";
  for (const st of finale.stages) {
    for (const id of [st.objective.ref, st.objective.to]) {
      const r = s.regions.find((x) => x.id === regionOf(s, id));
      if (r && !isDistrict(r)) out = r.id;
    }
  }
  return out;
}

/**
 * `plain`: only the gate that is open by the time the finale is offered (the mission the finale requires),
 * never a key or a flag. The ladder's last resorts use it: they opened the way because the bot was stuck on
 * it, and the seal they put back must not be the thing it was stuck on.
 */
export function finaleSeal(s: Shape, o: { plain?: boolean } = {}): FinaleSeal | null {
  const finale = s.quests.find((q) => q.mission?.kind === "finale");
  const region = finaleRegion(s);
  if (!finale || !region || region === s.start || regionOf(s, s.open?.home ?? "") === region) return null;
  // The ways the world builds (code review 4, finding 5): the one door from a district, read as the generator
  // reads it (worldgen open/ways.ts), portals, and exits from other special regions. A gate written on a
  // district's connection the generator builds no door for shuts nothing.
  const ways: FinaleSeal["ways"] = [];
  const written: Gate[] = [];
  const door = specialDoorWays(s).find((w) => w.region === region);
  if (door && !door.gate) ways.push({ from: door.district, conn: door.into });
  s.regions.forEach((r, ri) => r.connections.forEach((c, ci) => {
    if (r.id === region || c.to !== region) return;
    if (isDistrict(r)) { if (c.gate && ri !== door?.district) written.push(c.gate); return; }
    if (!c.gate) ways.push({ from: ri, conn: ci });
  }));
  const portals = portalWays(s, region).filter((p) => !p.gate).map((p) => p.object);
  // Every way in is shut already, or there is none.
  if (!ways.length && !portals.length) return null;
  // A place the story uses before its end is open on purpose.
  const missions = s.quests.filter((q) => q.mission);
  if (missions.some((q) => q !== finale && placesOf(s, q).has(region))) return null;
  const story = missions.filter((q) => q.mission!.kind === "story");
  const idle = new Set(idleKeys(s));
  // A key the story hands out, or has the player collect or craft, before the finale reaches the place.
  const inRegion = (st: Quest["stages"][number]) => [st.objective.ref, st.objective.to].some((id) => regionOf(s, id) === region);
  const firstThere = finale.stages.findIndex(inRegion);
  const lead: Quest = { ...finale, rewards: [], stages: finale.stages.slice(0, Math.max(0, firstThere)) };
  // A key is used up at the gate it opens (sim logic/gates.ts): never one the finale still needs once inside,
  // a stage from the region's first on delivering, collecting or making it, taking it, or another gate asking for it.
  const later = finale.stages.slice(Math.max(0, firstThere));
  const neededLater = (id: string) =>
    later.some((st) => st.objective.ref === id || st.objective.to === id || [...(st.begin ?? []), ...st.then].some((a) => a.do === "take_item" && a.ref === id))
    || s.objects.some((x) => x.gate?.ref === id && (x.gate.kind === "key" || x.gate.kind === "items"));
  const keys: string[] = [];
  for (const q of [...story, lead]) {
    const given = [...q.rewards, ...stageActions(q)].filter((a) => a.do === "give_item" || a.do === "spawn_item").map((a) => a.ref);
    const made = q.stages.filter((st) => st.objective.type === "collect" || st.objective.type === "craft").map((st) => st.objective.ref);
    for (const id of [...given, ...made]) if (idle.has(id) && !keys.includes(id) && !neededLater(id)) keys.push(id);
  }
  const shut = (gate: Gate, by: FinaleSeal["by"]): FinaleSeal => ({ region, ways, portals, gate, by });
  if (keys.length && !o.plain) {
    // Of several idle keys the one named for the place (the Tower Keycard for the Customs Tower), else the first handed out.
    const words = new Set(region.split("_").filter((w) => w.length >= 4));
    const key = keys.find((id) => id.split("_").some((w) => words.has(w))) ?? keys[0]!;
    return shut({ kind: "key", ref: key, n: 1 }, "key");
  }
  // A gate already written on a way the world does not build (a second district's connection): the author's own.
  const own = o.plain ? undefined : written.find((g) => (g.kind !== "key" && g.kind !== "items") || !neededLater(g.ref));
  if (own) return shut({ ...own }, "written");
  const read = new Set<string>();
  for (const r of s.regions) for (const c of r.connections) if (c.gate?.kind === "flag") read.add(c.gate.ref);
  for (const o of s.objects) if (o.gate?.kind === "flag") read.add(o.gate.ref);
  const names = (flag: string) => {
    const core = flag.replace(/(^|_)(is_)?(open|opened|unlocked|unsealed)(_|$)/g, "_").replace(/^_+|_+$/g, "");
    return core.length >= 3 && (region.includes(core) || core.includes(region));
  };
  for (const q of o.plain ? [] : story) {
    const flag = [...q.rewards, ...stageActions(q)].find((a) => a.do === "set_flag" && !read.has(a.ref) && names(a.ref));
    if (flag) return shut({ kind: "flag", ref: flag.ref, n: 1 }, "flag");
  }
  const pre = finale.mission!.requires.filter((g) => g.kind === "quest").map((g) => g.ref).filter((id) => s.quests.some((q) => q.id === id));
  if (pre.length) return shut({ kind: "quest", ref: pre[pre.length - 1]!, n: 1 }, "quest");
  return null;
}

export function checkFinaleSeal(ctx: Ctx): void {
  const spec = ctx.spec;
  if (!spec.open) return;
  const seal = finaleSeal(spec);
  const name = (id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;
  if (seal) {
    const w = seal.ways[0];
    if (w && w.conn >= 0) {
      ctx.add("open.finale_open", `regions[${w.from}].connections[${w.conn}]`,
        `${name(seal.region)}, where the story ends, is open from the start: nothing gates the way in from ${name(spec.regions[w.from]!.id)}, so the last fight can be had before any mission.`,
        `Gate that connection with ${JSON.stringify(seal.gate)}.`);
    } else if (w) {
      ctx.add("open.finale_open", `regions[${w.from}].connections`,
        `${name(seal.region)}, where the story ends, is open from the start: its door stands in ${name(spec.regions[w.from]!.id)}, which has no connection to it, so nothing gates the door and the last fight can be had before any mission.`,
        `Add { to: "${seal.region}", gate: ${JSON.stringify(seal.gate)} } to ${spec.regions[w.from]!.id}'s connections.`);
    } else {
      const oi = seal.portals[0]!;
      ctx.add("open.finale_open", `objects[${oi}].gate`,
        `${name(seal.region)}, where the story ends, is open from the start: the portal ${spec.objects[oi]!.id} leads in with no gate, so the last fight can be had before any mission.`,
        `Gate that portal with ${JSON.stringify(seal.gate)}.`);
    }
  }
  const used = seal?.gate.kind === "key" ? seal.gate.ref : "";
  for (const id of idleKeys(spec)) {
    if (id === used) continue;
    const ii = spec.items.findIndex((i) => i.id === id);
    ctx.add("open.key_opens_nothing", `items[${ii}]`, `${spec.items[ii]!.name} is a key and opens nothing: no connection or door names it, so what its text promises to open stands open.`,
      `Gate the way it should open with { kind: "key", ref: "${id}" }, or make it a plain story item (kind "quest").`);
  }
}
