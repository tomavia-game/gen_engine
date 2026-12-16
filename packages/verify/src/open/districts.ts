/**
 * District checks (docs/OPENWORLD.md, "Static checks"): every top_open region is a
 * district with settings, play starts in one, the home is a point of interest in one,
 * special regions hang off a district, and every sealed district has exactly the
 * crossing the world generator can build.
 *
 * What the generator builds (W1, step 4): a district with a gated incoming connection
 * from another district is sealed along its whole border with one crossing at the
 * border with the gated neighbour. The crossing is a door for key, flag, quest, boss
 * and rep gates, a wall of seal blocks for tool gates, and a water channel for vehicle
 * gates (boat or hover). Ungated neighbours are open to each other.
 */
import { DISTRICT_STYLES, type Gate } from "@gen/spec";
import { skyChannels } from "@gen/worldgen";
import type { Ctx } from "../context";
import { isDistrict } from "./model";

/** Gate kinds the generator can build as a district crossing. */
export const SEAL_KINDS = new Set<Gate["kind"]>(["key", "flag", "quest", "boss", "rep", "tool", "vehicle"]);
/** Vehicle kinds a water-channel crossing lets through. */
export const CHANNEL_VEHICLES = new Set(["boat", "hover"]);

const styles = Object.keys(DISTRICT_STYLES).join(", ");

export function checkDistricts(ctx: Ctx): void {
  const spec = ctx.spec;
  const open = spec.open!;
  const districts = new Set(spec.regions.filter(isDistrict).map((r) => r.id));
  if (!districts.size) {
    ctx.add("open.settings_missing", "regions", `This game has open settings but no region with layout "top_open", so there is no open world to build.`,
      `Set layout "top_open" (with district settings) on the regions that make up the world, or remove open.`);
    return;
  }
  const start = ctx.ix.regions.get(spec.start);
  if (start && !isDistrict(start)) {
    ctx.add("open.start_not_district", "start", `Play starts in ${spec.start}, a ${start.layout} region; an open world starts in one of its districts.`,
      `Set start to one of: ${[...districts].join(", ")}.`);
  }

  spec.regions.forEach((r, ri) => {
    if (isDistrict(r) && !r.district) {
      ctx.add("open.district_missing", `regions[${ri}].district`, `District ${r.id} has no district settings, so the generator does not know how to lay it out.`,
        `Add district: { style, density, traffic, peds, water } to ${r.id}; style is one of ${styles}.`);
    }
    // Every area of a district (the open world itself when it is the start district, and every building in it)
    // carries the district's region: region waves there turn each building into a wave fight, law officers
    // included, so a building the player hides in from the law is never quiet (issue #212).
    if (isDistrict(r) && r.waves) {
      ctx.add("open.district_waves", `regions[${ri}].waves`, `District ${r.id} has waves: every building in it starts ${r.waves.count} waves of its enemies when the player walks in.`,
        `Remove waves from ${r.id}; an open world's fights come from its missions, its patrols and the law.`);
    }
    if (!isDistrict(r) && r.district) {
      ctx.add("open.district_not_open", `regions[${ri}].district`, `${r.id} has district settings but its layout is ${r.layout}; they are ignored.`,
        `Remove district from ${r.id}, or set its layout to "top_open".`);
    }
  });

  // The home: a landmark of a district, a home or safehouse point of interest.
  if (open.home) {
    const ri = spec.regions.findIndex((r) => r.landmarks.some((l) => l.id === open.home));
    const r = spec.regions[ri];
    const l = r?.landmarks.find((x) => x.id === open.home);
    if (r && l && !isDistrict(r)) {
      ctx.add("open.home", "open.home", `The home ${open.home} is in ${r.id}, which is not a district; play starts at the home's door in the open world.`,
        `Point open.home at a landmark of a district (${[...districts].join(", ")}).`);
    } else if (r && l && l.poi !== "home" && l.poi !== "safehouse") {
      const li = r.landmarks.indexOf(l);
      ctx.add("open.home", `regions[${ri}].landmarks[${li}].poi`, `The home ${open.home} is a ${l.poi ?? "plain"} point of interest; the home is where the player sleeps, saves and respawns.`,
        `Set its poi to "${open.family === "city" ? "safehouse" : "home"}".`, "warn");
    }
  }

  // Special regions need a district to put their door in.
  spec.regions.forEach((r, ri) => {
    if (isDistrict(r)) return;
    const linked = r.connections.some((c) => districts.has(c.to))
      || spec.regions.some((o) => isDistrict(o) && o.connections.some((c) => c.to === r.id))
      || spec.objects.some((o) => o.type === "portal" && o.text === r.id && districts.has(o.region));
    if (!linked) {
      ctx.add("open.special_unanchored", `regions[${ri}].connections`, `${r.id} (${r.layout}) connects to no district, so no door in the open world leads to it.`,
        `Connect ${r.id} to the district its entrance is in, e.g. add { to: "${r.id}" } to that district's connections.`);
    }
  });

  checkSeals(ctx, districts);
}

interface Edge { from: string; to: string; gate?: Gate; path: string }

function checkSeals(ctx: Ctx, districts: Set<string>): void {
  const spec = ctx.spec;
  const edges: Edge[] = [];
  spec.regions.forEach((r, ri) => r.connections.forEach((c, ci) => {
    if (districts.has(r.id) && districts.has(c.to) && c.to !== r.id) edges.push({ from: r.id, to: c.to, gate: c.gate, path: `regions[${ri}].connections[${ci}]` });
  }));

  for (const e of edges) {
    const g = e.gate;
    if (!g) continue;
    if (!SEAL_KINDS.has(g.kind)) {
      ctx.add("open.seal_kind", `${e.path}.gate.kind`,
        `The ${g.kind} gate from ${e.from} into ${e.to} cannot be built: a district's seal opens with a door (key, flag, quest, boss, rep), a wall of seal blocks (tool) or a water channel (vehicle).`,
        g.kind === "items" ? `Use a key gate (one item) or a quest gate on the mission that gathers the ${g.ref}.` : `Use a flag or quest gate set when the player earns the ${g.kind === "ability" ? `ability ${g.ref}` : "way in"}, or move this gate onto a door inside a special region.`);
    } else if (g.kind === "tool" && g.ref === "hand") {
      ctx.add("open.seal_kind", `${e.path}.gate.ref`, `The tool gate from ${e.from} into ${e.to} names "hand"; a seal is broken with a tool.`,
        `Set ref to the tool kind that breaks the seal (pick, axe or shovel) and n to its tier.`);
    } else if (g.kind === "vehicle" && !CHANNEL_VEHICLES.has(g.ref)) {
      ctx.add("open.seal_kind", `${e.path}.gate.ref`, `The vehicle gate from ${e.from} into ${e.to} needs a ${g.ref}; the generator seals a district for vehicles with a water channel, which only a boat or hover vehicle crosses.`,
        `Set ref to "boat" or "hover", or use another gate kind.`);
    } else if (g.kind === "vehicle" && g.ref === "boat" && skyChannels(spec)) {
      ctx.add("open.sky_boat", `${e.path}.gate.ref`,
        `The way from ${e.from} into ${e.to} is crossed by boat, but this world's islands float in open sky: the channel holds no water a boat can sail.`,
        `Set ref to "hover" and give the player a hover vehicle, or gate this way with a quest or flag (it becomes a bridge).`);
    }
  }

  for (const d of districts) {
    const gatedIn = edges.filter((e) => e.to === d && e.gate);
    if (!gatedIn.length) continue;
    const neighbours = [...new Set(gatedIn.map((e) => e.from))];
    if (neighbours.length > 1) {
      const second = gatedIn.find((e) => e.from === neighbours[1])!;
      ctx.add("open.seal_multiple", `${second.path}.gate`,
        `District ${d} is sealed from ${neighbours.join(" and ")}; a sealed district has exactly one crossing.`,
        `Keep the gate on one way in (from ${neighbours[0]}) and remove the connection from ${neighbours.slice(1).join(", ")}, or route it through ${neighbours[0]}.`);
    }
    const allowed = new Set(neighbours);
    // Districts sealed from d: their ungated connections back into d are their way home.
    const sealedFromD = new Set(edges.filter((e) => e.from === d && e.gate).map((e) => e.to));
    const leaks = edges.filter((e) => !e.gate && (
      (e.to === d && !sealedFromD.has(e.from))
      || (e.from === d && !allowed.has(e.to))));
    for (const e of leaks) {
      const other = e.from === d ? e.to : e.from;
      ctx.add("open.seal_leak", e.path,
        e.to === d && allowed.has(e.from)
          ? `District ${d} is gated from ${other}, but another connection from ${other} into ${d} has no gate, so the seal would leak.`
          : `District ${d} is sealed (its crossing is from ${neighbours[0]}), but it also connects with ${other} without that gate; the seal would cut this way off or leak.`,
        `Remove this connection, or give it the same gate (${gatedIn[0]!.gate!.kind} ${gatedIn[0]!.gate!.ref}) and reach ${d} only through ${neighbours[0]}.`);
    }
  }
}
