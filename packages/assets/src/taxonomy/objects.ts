/**
 * World objects for every OBJECT_TYPES entry in three material families.
 * Stateful objects list both states; the first state is also the idle frame.
 */
import type { AnimName, ObjectType } from "@gen/spec";

export type Family = "wood" | "tech" | "crypt";

export const FAMILIES: Record<Family, { label: string; tags: string[]; biomes: string[] }> = {
  wood: { label: "wood and stone", tags: ["wood", "stone", "rustic", "fantasy"], biomes: ["forest", "meadow", "autumn_woods", "jungle", "village", "farm", "cave", "mountain", "castle", "ruins", "temple", "desert", "beach", "snow", "swamp", "sky_islands", "library", "candyland"] },
  tech: { label: "metal and tech", tags: ["metal", "tech", "scifi", "industrial"], biomes: ["factory", "lab", "space_station", "city", "sewer", "alien", "underwater"] },
  crypt: { label: "bone and crypt", tags: ["bone", "crypt", "spooky", "dark"], biomes: ["crypt", "haunted", "dungeon", "volcano", "crystal_cave"] },
};

export interface ObjectDef {
  type: ObjectType;
  /** Two states for stateful objects. */
  states?: [AnimName, AnimName];
  solid?: { w: number; h: number };
  tiles: number;
  light?: string;
  desc: Record<Family, string | [string, string]>;
}

export const OBJECTS: ObjectDef[] = [
  { type: "chest", states: ["closed", "open"], tiles: 1, solid: { w: 0.9, h: 0.8 }, desc: {
    wood: ["a closed wooden treasure chest with iron bands and a lock", "the same wooden chest wide open showing gold coins inside"],
    tech: ["a closed metal supply crate chest with a glowing lock panel", "the same metal crate open with its lid up and a glowing item inside"],
    crypt: ["a closed dark bone-trimmed chest with a skull lock", "the same bone chest open with green light and coins inside"] } },
  { type: "door", states: ["closed", "open"], tiles: 2, solid: { w: 0.9, h: 1 }, desc: {
    wood: ["a closed arched wooden door in a stone frame", "the same arched door frame with the wooden door swung open showing darkness"],
    tech: ["a closed sliding metal blast door in a frame with a red light", "the same frame with the metal door slid open and a green light"],
    crypt: ["a closed heavy crypt door of dark stone with a skull carving", "the same crypt frame with the stone door open showing a dark passage"] } },
  { type: "switch", states: ["off", "on"], tiles: 1, desc: {
    wood: ["a wooden lever on a stone base tilted left", "the same lever tilted right with a small glowing gem lit"],
    tech: ["a wall-mounted metal switch box with a red light and lever down", "the same switch box with lever up and a green light"],
    crypt: ["a bone lever in a skull socket tilted left", "the same bone lever tilted right with green eye glow"] } },
  { type: "pressure_plate", states: ["off", "on"], tiles: 1, desc: {
    wood: ["a raised square stone pressure plate with a carved circle", "the same stone plate pressed down flush with a glowing circle"],
    tech: ["a raised round metal pressure pad with a dark ring", "the same pad pressed down with a glowing cyan ring"],
    crypt: ["a raised bone-tiled pressure plate", "the same plate pressed down with a green glow"] } },
  { type: "checkpoint", states: ["off", "on"], tiles: 2, light: "#ffd070", desc: {
    wood: ["an unlit stone checkpoint shrine with a dark crystal", "the same shrine with a glowing golden crystal and light rays"],
    tech: ["an inactive metal checkpoint beacon with a dark bulb", "the same beacon active with a glowing cyan bulb"],
    crypt: ["an unlit gravestone checkpoint with an empty candle", "the same gravestone with a lit blue spirit flame"] } },
  { type: "torch", states: ["off", "on"], tiles: 1.5, light: "#ffa040", desc: {
    wood: ["an unlit wooden torch on an iron stand", "the same torch burning with a bright flame"],
    tech: ["an unlit metal floor lamp", "the same lamp lit with a bright glow"],
    crypt: ["an unlit skull brazier", "the same skull brazier burning with green flame"] } },
  { type: "campfire", states: ["off", "on"], tiles: 1, light: "#ff9030", desc: {
    wood: ["an unlit campfire of logs in a ring of stones", "the same campfire burning with a cosy flame"],
    tech: ["a cold portable heater", "the same heater glowing orange"],
    crypt: ["a cold bone fire pit", "the same pit burning with blue flame"] } },
  { type: "portal", states: ["off", "on"], tiles: 2.5, light: "#a080ff", desc: {
    wood: ["an empty stone ring portal with runes", "the same stone ring filled with a swirling purple portal"],
    tech: ["an inactive metal teleporter gate ring", "the same gate ring with a swirling cyan energy field"],
    crypt: ["an empty bone archway", "the same bone archway filled with swirling green mist"] } },
  { type: "flame_jet", states: ["off", "on"], tiles: 1, desc: {
    wood: ["a stone floor nozzle with a dark vent", "the same stone nozzle shooting a tall column of fire"],
    tech: ["a metal flamethrower vent", "the same vent blasting a blue-orange flame column"],
    crypt: ["a skull mouth vent", "the same skull vent breathing a column of green fire"] } },
  { type: "laser_gate", states: ["off", "on"], tiles: 2, desc: {
    wood: ["two carved stone posts with dark crystals", "the same posts with a glowing magic beam between them"],
    tech: ["two metal emitter posts switched off", "the same posts with a red laser beam between them"],
    crypt: ["two bone pillars with dark eye sockets", "the same pillars with a green ghostly beam between them"] } },
  { type: "pylon", states: ["on", "off"], tiles: 2, light: "#80d0ff", desc: {
    wood: ["a stone obelisk pylon with a glowing blue crystal", "the same obelisk cracked with a dark crystal"],
    tech: ["a metal energy pylon with glowing coils", "the same pylon broken and smoking"],
    crypt: ["a bone totem pylon with a glowing skull", "the same totem cracked and dark"] } },
  { type: "bounce_pad", states: ["off", "on"], tiles: 1, desc: {
    wood: ["a mushroom bounce pad with a squashed cap", "the same mushroom with its cap springing up"],
    tech: ["a metal spring pad compressed", "the same spring pad extended"],
    crypt: ["a drum of stretched hide on bones", "the same drum with its skin bulging up"] } },
  { type: "push_block", tiles: 1, solid: { w: 1, h: 1 }, desc: { wood: "a heavy square stone push block with a carved arrow", tech: "a heavy metal cargo block with hazard stripes", crypt: "a heavy stone block with a skull carving" } },
  { type: "breakable", tiles: 1, solid: { w: 0.9, h: 0.9 }, desc: { wood: "a breakable clay pot", tech: "a breakable glass canister", crypt: "a breakable burial urn" } },
  { type: "sign", tiles: 1.2, desc: { wood: "a wooden signboard on a post", tech: "a small screen sign on a post", crypt: "a cracked tombstone sign" } },
  { type: "pickup", tiles: 0.8, desc: { wood: "a little sack with a sparkle", tech: "a glowing supply capsule", crypt: "a small bone box with a glint" } },
  { type: "altar", tiles: 1.5, solid: { w: 0.9, h: 0.6 }, desc: { wood: "a carved stone altar with an empty socket", tech: "a metal pedestal with an empty slot", crypt: "a bone altar with candles" } },
  { type: "spikes", tiles: 0.6, desc: { wood: "a row of sharp wooden stakes", tech: "a row of steel floor spikes", crypt: "a row of bone spikes" } },
  { type: "saw", tiles: 1.2, desc: { wood: "a round steel saw blade", tech: "a spinning circular saw blade with teeth", crypt: "a round bone saw blade" } },
  { type: "crusher", tiles: 2, solid: { w: 1, h: 1 }, desc: { wood: "a heavy stone crusher block with spikes on the bottom", tech: "a heavy hydraulic piston crusher", crypt: "a heavy carved skull crusher block" } },
  { type: "moving_platform", tiles: 0.6, solid: { w: 1, h: 0.5 }, desc: { wood: "a floating wooden plank platform", tech: "a hovering metal platform with thrusters", crypt: "a floating stone slab with chains" } },
  { type: "falling_platform", tiles: 0.6, solid: { w: 1, h: 0.5 }, desc: { wood: "a cracked crumbling stone platform", tech: "a flimsy grating platform", crypt: "a cracked bone platform" } },
  { type: "ladder", tiles: 2, desc: { wood: "a wooden ladder", tech: "a metal ladder", crypt: "a ladder of bones and rope" } },
];
