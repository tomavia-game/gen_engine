/**
 * X1 exploration checks (docs/FLESHOUT.md): `open.explore` names real items of the right
 * kinds, roofs are reachable by someone who can climb, `discover` stages can be met, and
 * the exploration triggers name things that exist.
 *
 * `discoverMet` is the progression solver's view of a `discover` stage (search.ts
 * openMet): met once the things it counts can exist in the regions reached. The world
 * builder places stashes in every district and the sim counts places as they are found,
 * so the solver only asks whether there is anything of that kind at all.
 */
import { POI_KINDS, type GameSpec, type Objective } from "@gen/spec";
import type { Ctx } from "../context";

/** Does the game hide anything a `discover` of ref "secret" can count? */
export function hidesSecrets(spec: GameSpec): boolean {
  const ex = spec.open?.explore;
  if (!ex) return false;
  return ex.secrets > 0 || ex.interiors > 0 || (!!ex.collectible && ex.secrets > 0) || spec.items.some((i) => i.kind === "note");
}

/** Does the world hide the game's collectible (a `discover` of ref "collectible")? */
export function hidesCollectible(spec: GameSpec): boolean {
  const ex = spec.open?.explore;
  return !!ex?.collectible && ex.secrets > 0;
}

/** Landmark ids per point-of-interest kind, in the regions given (all when omitted). */
function landmarksOfKind(spec: GameSpec, kind: string, regions?: Set<string>): string[] {
  const out: string[] = [];
  for (const r of spec.regions) {
    if (r.layout !== "top_open" || (regions && !regions.has(r.id))) continue;
    for (const l of r.landmarks) if (!kind || (l.poi ?? "landmark") === kind) out.push(l.id);
  }
  return out;
}

/** The solver: a discover stage is met once what it counts exists where the player has been. */
export function discoverMet(spec: GameSpec, o: Objective, regions: Set<string>): boolean {
  if (o.ref === "secret") return hidesSecrets(spec);
  if (o.ref === "collectible") return hidesCollectible(spec);
  const home = spec.open?.home ?? "";
  return landmarksOfKind(spec, o.ref, regions).filter((id) => id !== home).length > 0;
}

export function checkExplore(ctx: Ctx): void {
  const spec = ctx.spec;
  const ex = spec.open?.explore;
  const items = new Map(spec.items.map((i) => [i.id, i]));

  if (ex) {
    if (ex.collectible) {
      const it = items.get(ex.collectible);
      if (!it) ctx.add("open.explore_ref", "open.explore.collectible", `open.explore.collectible names ${ex.collectible}, which is not an item.`,
        `Add an item ${ex.collectible} of kind "collectible", or clear the field.`);
      else if (it.kind !== "collectible") ctx.add("open.explore_ref", "open.explore.collectible", `The hidden collectible ${it.id} is a ${it.kind} item, not a collectible.`,
        `Set items.${it.id}.kind to "collectible", or name a collectible item.`);
      if (ex.secrets === 0) ctx.add("open.explore_ref", "open.explore.secrets", `A hidden collectible is set, but open.explore.secrets is 0, so none is hidden.`,
        `Raise open.explore.secrets to 1 or more, or clear open.explore.collectible.`, "warn");
    }
    ex.loot.forEach((id, k) => {
      const it = items.get(id);
      if (!it) ctx.add("open.explore_ref", `open.explore.loot[${k}]`, `Loot ${id} is not an item.`, `Remove it from open.explore.loot, or add the item.`);
      else if (it.kind === "quest" || it.kind === "key") ctx.add("open.explore_ref", `open.explore.loot[${k}]`,
        `Loot ${id} is a ${it.kind} item; searched buildings hold random things, so nothing the story needs may be among them.`,
        `Give ${id} through the story (a reward, a chest, an object), and put ordinary goods in the loot list.`);
    });
    if (ex.roofs > 0 && !spec.player.abilities.includes("climb") && !itemGrants(spec, "climb")) {
      ctx.add("open.explore_climb", "open.explore.roofs", `Roofs can be climbed (open.explore.roofs ${ex.roofs}), but the player never gets the climb ability.`,
        `Add "climb" to player.abilities, give it with an item of kind "ability", or set open.explore.roofs to 0.`, "warn");
    }
  }

  const notes = spec.items.filter((i) => i.kind === "note");
  if (notes.length && !(ex && (ex.secrets > 0 || ex.interiors > 0))) {
    const ii = spec.items.indexOf(notes[0]!);
    ctx.add("open.explore_ref", `items[${ii}].kind`, `Note ${notes[0]!.id} is never placed: notes are hidden by exploration, and open.explore has no secrets or enterable buildings.`,
      `Set open.explore.secrets or .interiors to 1 or more, or give the note another way.`, "warn");
  }

  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    const o = st.objective;
    if (o.type !== "discover") return;
    const path = `quests[${qi}].stages[${si}].objective`;
    if (!spec.open) return; // open.outside_open
    if (o.ref === "collectible") {
      if (!hidesCollectible(spec)) ctx.add("open.explore_discover", `${path}.ref`, `Stage ${si + 1} of ${q.id} asks to find the collectible, but open.explore hides none.`,
        `Set open.explore.collectible to a collectible item and open.explore.secrets to 1 or more, or discover "secret" instead.`);
      return;
    }
    if (o.ref === "secret") {
      if (!hidesSecrets(spec)) ctx.add("open.explore_discover", `${path}.ref`, `Stage ${si + 1} of ${q.id} asks to find hidden things, but open.explore hides none.`,
        `Set open.explore.secrets to 1 or more (stashes in every district), or discover a kind of place instead.`);
      return;
    }
    if (o.ref && !Object.hasOwn(POI_KINDS, o.ref)) {
      ctx.add("open.explore_discover", `${path}.ref`, `Stage ${si + 1} of ${q.id} asks to find a ${o.ref}, which is not a kind of place.`,
        `Use a point of interest kind (${Object.keys(POI_KINDS).slice(0, 6).join(", ")}, ...), "secret", or "" for any new place.`);
      return;
    }
    const places = landmarksOfKind(spec, o.ref).filter((id) => id !== spec.open!.home);
    if (places.length < Math.max(1, o.n)) {
      ctx.add("open.explore_discover", `${path}.n`, `Stage ${si + 1} of ${q.id} asks to find ${Math.max(1, o.n)} ${o.ref || "new place"}${o.n > 1 ? "s" : ""}, but the world has ${places.length}.`,
        places.length ? `Lower n to ${places.length}, or add landmarks of that kind.` : `Add a landmark with poi "${o.ref}", or discover something else.`);
    }
  }));

  spec.rules.forEach((r, ri) => {
    if (r.on !== "entered_building" || !r.ref) return;
    const l = spec.regions.flatMap((x) => x.landmarks).find((x) => x.id === r.ref);
    if (!l) ctx.add("open.explore_ref", `rules[${ri}].ref`, `Rule ${r.id} waits for the player to go into ${r.ref}, which is not a landmark.`,
      `Name a landmark with an interior, or leave ref empty for any building.`);
    else if (!l.interior) ctx.add("open.explore_ref", `rules[${ri}].ref`, `Rule ${r.id} waits for the player to go into ${l.id}, which has no inside.`,
      `Give landmark ${l.id} an interior, or leave ref empty for any building.`);
  });
}

function itemGrants(spec: GameSpec, ability: string): boolean {
  return spec.items.some((i) => i.kind === "ability" && i.ref === ability);
}
