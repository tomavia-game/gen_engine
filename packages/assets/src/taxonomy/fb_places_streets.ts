/**
 * Street texture sets for settlements outside the four modern biomes, and facades with depth for
 * the tall city blocks (docs/feedback/streams/i-art.md, package 3). Same contract as `STREET_TEX`
 * and `FACADES` in openworld.ts: roads, sidewalks and roofs are seamless top views, facades are one
 * storey tall per tile and tile left to right, markings are thin strips.
 *
 * A biome-own road ranks first in `openNeeds`, so a road is only added where the shared natural
 * roads (dirt, cobbles, gravel, boardwalk) look wrong for a settlement in that biome; village,
 * castle, farm, haunted, mountain and jungle keep the shared ones.
 */

export interface StreetSet {
  biome: string;
  road?: string;
  marking?: string;
  sidewalk: string;
  roof: string;
  /** Two facades: [name, subject, style roles]. */
  facades: [string, string, string][];
}

export const FB_STREETS: StreetSet[] = [
  {
    biome: "factory",
    road: "pale grey poured concrete road slabs with tar-filled joints, oil spots and faint tyre marks",
    marking: "a single row of evenly spaced short faded yellow painted road dashes",
    sidewalk: "rough grey concrete kerb slabs with rusty steel edging and drain grates",
    roof: "dark grey corrugated steel factory roof with sawtooth ridges and rust streaks in rows",
    facades: [
      ["factory brick", "a sooty red brick factory wall: one storey with one tall arched multi-pane steel window and a blue engineering brick plinth along the bottom", "factory,brick,industrial"],
      ["plant concrete", "a stained concrete plant wall: one storey with a band of small square vents, a run of pipes and a concrete ledge along the bottom", "concrete,pipes,industrial"],
    ],
  },
  {
    biome: "village",
    sidewalk: "a narrow edge of packed earth with flat stepping stones and short grass tufts",
    roof: "golden straw thatch roof with even combed bundles",
    facades: [
      ["village stone", "a rough fieldstone cottage wall: one storey with one small deep-set window with wooden shutters and a stone sill along the bottom", "stone,cottage,rustic"],
      ["village wattle", "a whitewashed wattle and daub wall with dark timber posts: one storey with one small window with a flower box", "wattle,cottage,medieval"],
    ],
  },
  {
    biome: "castle",
    sidewalk: "large worn grey flagstones with mossy joints",
    roof: "dark blue-grey slate roof tiles in overlapping rows",
    facades: [
      ["castle ashlar", "a pale dressed stone castle wall: one storey with one narrow arched window and a stone string course along the bottom", "stone,castle,medieval"],
      ["castle townhouse", "a tall stone townhouse wall: one storey with two leaded windows under small pointed arches and a carved stone ledge along the bottom", "stone,townhouse,medieval"],
    ],
  },
  {
    biome: "desert",
    road: "a pale packed sandy street with wagon wheel ruts and faint hoof prints",
    sidewalk: "weathered grey wooden boardwalk planks laid crosswise with nail heads",
    roof: "sun-bleached wooden roof shingles in uneven rows",
    facades: [
      ["frontier clapboard", "a sun-faded wooden false-front wall of horizontal boards: one storey with one tall window and a plank ledge along the bottom", "wood,frontier,western"],
      ["adobe", "a warm ochre adobe wall: one storey with one small deep window with a wooden lintel and protruding round roof beam ends at the top", "adobe,frontier,desert"],
    ],
  },
  {
    biome: "snow",
    road: "a packed white snow road with two sled runner tracks and grey slush in the ruts",
    sidewalk: "a narrow path of dark wooden planks dusted with snow and edged with packed snow",
    roof: "a thick even blanket of snow on a roof with faint ridges of shingles showing through",
    facades: [
      ["snow log", "a dark log cabin wall of round stacked logs: one storey with one small warm-lit window with a snowy sill", "logs,cabin,snow"],
      ["snow chalet", "a painted red wooden chalet wall with white window frames: one storey with one window with carved shutters and a stone plinth along the bottom", "wood,chalet,snow"],
    ],
  },
  {
    biome: "beach",
    road: "a lane of pale sand mixed with crushed white shells and a few pebbles",
    sidewalk: "sun-bleached driftwood boardwalk planks with sand in the gaps",
    roof: "a dry palm frond thatch roof in even overlapping layers",
    facades: [
      ["beach bamboo", "a wall of upright bamboo poles lashed together: one storey with one open window with a rolled reed blind", "bamboo,tropical,hut"],
      ["beach pastel", "a pastel turquoise painted wooden plank wall: one storey with one white-shuttered window and a raised white plank ledge along the bottom", "wood,pastel,tropical"],
    ],
  },
  {
    biome: "space_station",
    road: "dark grey metal deck plates with fine anti-slip dimples and bolted seams",
    marking: "a single row of evenly spaced short glowing cyan light strips",
    sidewalk: "light grey metal floor grating panels with small rivets",
    roof: "white composite hull panels with thin seams and small vent grilles",
    facades: [
      ["station hull", "a white and grey spaceship hull wall: one storey of curved panels with one round porthole window and a thin glowing blue trim line along the bottom", "hull,scifi,metal"],
      ["station module", "a grey modular habitat wall: one storey with one wide rectangular viewport, small vents and a yellow and black hazard stripe along the bottom", "module,scifi,metal"],
    ],
  },
  {
    biome: "haunted",
    sidewalk: "cracked dark grey flagstones with moss and fallen dead leaves in the joints",
    roof: "dark warped wooden shingles with moss patches in uneven rows",
    facades: [
      ["haunted clapboard", "a peeling dark grey clapboard wall: one storey with one tall narrow window with a crooked shutter and a sagging board along the bottom", "wood,gothic,spooky"],
      ["haunted stone", "a soot-dark stone wall with ivy: one storey with one pointed arched window glowing faint green and a stone ledge along the bottom", "stone,gothic,spooky"],
    ],
  },
  {
    biome: "farm",
    sidewalk: "a grassy verge with a narrow strip of packed dirt and short clover",
    roof: "weathered red-painted barn roof boards with darker battens in rows",
    facades: [
      ["farm barn", "a red barn board wall with white trim: one storey with one square hayloft-style window and a white trim board along the bottom", "barn,farm,wood"],
      ["farm cottage", "a cream painted farmhouse wall: one storey with two small white windows with green shutters and a stone plinth along the bottom", "farmhouse,farm,rustic"],
    ],
  },
  {
    biome: "mountain",
    sidewalk: "a narrow edge of flat grey slate stepping stones with gravel between",
    roof: "heavy grey stone slab roof tiles in overlapping rows",
    facades: [
      ["mountain stone", "a rough grey stone mountain hut wall: one storey with one small deep-set window with a wooden frame and a stone ledge along the bottom", "stone,mountain,rustic"],
      ["mountain timber", "a dark timber chalet wall of wide vertical boards over a stone base: one storey with one window with carved shutters", "timber,mountain,chalet"],
    ],
  },
  {
    biome: "jungle",
    sidewalk: "a raised path edge of split bamboo poles laid crosswise on dark earth",
    roof: "a broad green palm leaf thatch roof in layered rows",
    facades: [
      ["jungle stilt", "a wall of dark rough planks and woven reed panels: one storey with one open window with a rolled leaf blind", "planks,tropical,hut"],
      ["jungle stone", "an old mossy carved stone wall: one storey with one square window opening and a carved stone band along the bottom", "stone,temple,tropical"],
    ],
  },
  {
    biome: "lab",
    road: "smooth pale grey composite road panels with thin seams",
    marking: "a single row of evenly spaced short white painted dashes with thin blue edges",
    sidewalk: "clean white square floor tiles with thin grey joints",
    roof: "a flat white roof with small grey vent boxes and thin solar panel strips in rows",
    facades: [
      ["lab panel", "a clean white lab building wall of square composite panels: one storey with one wide frosted window and a thin teal trim line along the bottom", "panels,lab,scifi"],
      ["lab glass", "a lab wall of tall blue-tinted glass between white fins: one storey with a steel ledge along the bottom", "glass,lab,modern"],
    ],
  },
];

/** Tall-building facades with depth (not flat bands): [name, subject, style roles, biomes]. */
export const FB_DEEP_FACADES: [string, string, string, string[]][] = [
  ["deep window tower", "a pale stone office tower wall: one storey of two tall windows set deep in thick stone reveals with painted shadow inside each reveal, a projecting ledge with a shadow under it along the bottom", "office,stone,tower,depth", ["downtown"]],
  ["balcony tower", "a modern apartment tower wall: one storey with two glass doors behind projecting concrete balconies with glass railings, each balcony casting a soft shadow below", "apartments,balcony,tower,depth", ["downtown"]],
  ["cornice tower", "an old brown stone high-rise wall: one storey with two arched windows between fluted pilasters and a heavy carved cornice with a deep shadow along the top", "stone,cornice,tower,depth", ["downtown", "city"]],
  ["fin tower", "a dark glass skyscraper wall: one storey of glass behind deep vertical steel fins that throw soft shadows, with a thin shadowed ledge along the bottom", "glass,fins,tower,depth", ["downtown"]],
  // The old town and the suburbs had only facades from before the seam repair was fixed (a faint second row of windows).
  ["old town plaster", "an old town house wall: one storey of warm cream plaster with one tall sash window with a stone sill and painted green shutters", "plaster,townhouse,old", ["city"]],
  ["old town brick", "an old town terrace wall: one storey of soft red brick with one tall window under a flat stone lintel", "brick,terrace,old", ["city"]],
  ["suburb siding", "a suburban house wall: one storey of pale blue horizontal siding with one white-framed window", "siding,house,wood", ["suburbs"]],
  ["suburb stucco", "a suburban house wall: one storey of cream stucco with one wide window with a brown frame", "stucco,house", ["suburbs"]],
  ["downtown office", "a modern office block wall: one storey of pale concrete panels with one wide tinted window", "office,concrete,modern", ["downtown"]],
  ["harbor brick warehouse", "an old dark brick harbor warehouse wall: one storey with one tall arched loading door set deep in the wall, an iron hoist beam above and a stone sill along the bottom", "warehouse,brick,depth", ["harbor"]],
  ["harbor timber shed", "a tarred black timber fish shed wall: one storey of overlapping boards with one shuttered window under a projecting little canopy with a shadow below", "timber,shed,depth", ["harbor", "beach"]],
];
