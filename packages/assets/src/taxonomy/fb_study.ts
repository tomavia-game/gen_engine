/**
 * Feedback round, stream I: the art study round A's games showed missing on the world side
 * (docs/study/2026-12-14, issues #58, #59, #60, #88, #89): a hotel interior, the inside of a clock,
 * a 1930s street, a pushable bookcase, thrown darts and a sickle, a period hero. The roles and
 * biomes are the ones the resolver's rules look for (packages/pipeline/src/assets: THEME_RULES in
 * slots.ts, eraOf in setting.ts, the object-by-name rule in offline.ts).
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 */
import type { CharacterDef } from "./characters";
import { heldSheet } from "./fb_regional";
import type { HeldRow } from "./fb_regional_data";
import type { Job } from "./jobs";
import { modernCharacterJob, propSheet, type Uid } from "./jobs_ow";
import type { Row } from "./openworld";

/** A hotel or manor indoors: drawn from the `library` set by the theme rule, so these carry that biome (and `castle`, which such games name). */
const HOTEL: Row[] = [
  ["hotel reception desk: a long polished dark wood reception desk with a brass desk bell, a green lamp and a rack of room keys behind it", "structure,furniture,hotel,desk,reception"],
  ["hotel wall safe: a heavy square iron safe with a round brass dial and a lever handle standing on four short feet", "structure,hotel,safe,vault"],
  ["hotel fireplace: a carved stone fireplace with a wooden mantel, a small fire burning and a brass fender", "structure,light,hotel,fireplace,hearth"],
  ["grandfather clock: a tall dark wood grandfather clock with a round white face without numerals and a swinging brass pendulum", "tall,hotel,clock"],
  ["luggage cart: a brass hotel luggage cart with a red carpet base loaded with two leather suitcases and a hat box", "small,hotel,luggage,cart"],
  ["lobby armchair: a plump red velvet wing armchair with brass studs and a small round side table", "furniture,hotel,armchair,seat"],
  ["potted palm: a tall potted palm in a blue and white ceramic pot", "bush,hotel,plant,palm"],
  ["guest room door: a white panelled guest room door with a brass handle and a small brass plaque without writing", "structure,hotel,doorway"],  // not role `door`: a door object needs open and closed frames
  ["dining table: a round dining table with a white tablecloth, two plates, a candlestick and two chairs", "furniture,hotel,table,dining"],
  ["hat stand: a wooden hat and coat stand holding an overcoat, a scarf and a bowler hat", "small,hotel,stand,coat"],
];

/** The inside of a clock or a great machine: drawn from the `factory` set by the theme rule. */
const CLOCKWORK: Row[] = [
  ["giant clock face: a huge round clock face seen from behind, a ring of brass with pale glass panels and two great iron hands, without numerals", "structure,landmark,clock,brass,face"],
  ["great pendulum: a tall brass pendulum with a heavy round bob hanging from an iron bracket", "tall,clock,pendulum,brass"],
  ["chime bell frame: a sturdy wooden frame holding three bronze bells of different sizes with rope pulls", "structure,landmark,clock,bell,bells,chime"],
  ["escapement wheel: a huge brass toothed escapement wheel standing upright on an iron axle stand", "tall,clock,gear,wheel,brass"],
  ["coiled mainspring: a great coiled steel mainspring in an open brass drum", "small,clock,spring,brass"],
  ["standing bell: a single bronze bell hanging in a small wooden stand, knee high", "small,clock,bell"],  // found by its name for a pylon called a bell; not role `pylon`, which would make it every pylon
];

/** A street of the 1920s and 1930s (role `period`): what a period city draws in place of vending machines and parking meters. */
const PERIOD_STREET: Row[] = [
  ["gas street lamp: a tall cast-iron gas street lamp with a glowing glass lantern head", "light,period,lamp,street"],
  ["pillar post box: a round cast-iron pillar post box painted dark red, without writing", "small,period,post,box"],
  ["newspaper stand: a small wooden newspaper kiosk with a striped awning and stacks of folded papers without writing", "structure,period,newsstand,kiosk"],
  // (A police call box was drawn and dropped at review: a real object of the period, but it reads as the emblem of an existing television series.)
  ["street clock: a cast-iron street clock on a fluted post with a round white face without numerals", "tall,period,clock,street"],
  ["handcart of crates: a two-wheeled wooden handcart stacked with wooden crates and a sack", "container,period,cart,crates"],
  ["iron bench: a cast-iron park bench with wooden slats", "furniture,period,bench,seat"],
  ["hanging shop sign: a wrought-iron bracket with a hanging wooden shop sign painted with a picture of a boot, without writing", "sign,period,shop"],
  ["milk churns: three tall steel milk churns standing together by a wooden crate of bottles", "container,period,milk,churns"],
];

/** Single things games named and nothing drew. */
const NAMED: Row[] = [
  ["heavy bookcase: a sturdy square wooden bookcase as wide as it is tall, packed with old books, standing on small iron rollers", "object,push_block,bookcase,books,wood"],
  ["stone circle: a small ring of seven weathered standing stones, one carved with a crescent moon", "structure,landmark,stone,circle,standing"],
];

const THROWN: HeldRow[] = [
  ["throwing dart: one large steel throwing dart with a thick brass barrel, its sharp point at the top and red feather flights at the bottom", "ranged,thrown,dart,darts"],
  ["throwing sickle: a short curved farm sickle with a worn wooden handle", "ranged,thrown,sickle,blade,harvest"],
  ["shepherd crook: a long wooden shepherd's crook with a curled hook at the top", "melee,crook,staff,shepherd"],
  ["boat hook: a long wooden pole with a brass hook and spike at the tip", "melee,ranged,thrown,hook,boat,pole"],
  ["throwing spear: a short light throwing spear with a leaf-shaped iron head and a leather grip", "ranged,thrown,spear,javelin"],
];

/** id | name | subject | themes | roles: adult-proportioned like the modern cast. */
const PERIOD_CAST: [CharacterDef, boolean][] = [
  [{ id: "chr_fb_period_wheelman", name: "Period Wheelman", subject: "an adult man getaway driver of the 1930s in a grey flat cap, a brown waistcoat over rolled shirt sleeves, leather driving gloves and a short wooden club", themes: ["period", "1930s", "noir", "driver", "city"], roles: ["humanoid", "hero", "period", "melee"] }, false],
  [{ id: "chr_fb_period_reporter", name: "Period Reporter", subject: "an adult woman newspaper reporter of the 1930s in a belted tan trench coat and a dark green beret, a satchel at her hip and a rolled umbrella held like a baton", themes: ["period", "1930s", "noir", "reporter", "city"], roles: ["humanoid", "hero", "period", "melee"] }, false],
  [{ id: "chr_fb_yard_watchman", name: "Yard Watchman", subject: "an old adult man night watchman of the 1930s in a long dark coat and a peaked cap, carrying a lit oil lantern and a ring of keys", themes: ["period", "1930s", "noir", "watchman", "guard", "harbor"], roles: ["humanoid", "npc", "civilian", "period"] }, true],
];

export function fbStudyJobs(uid: Uid): Job[] {
  const jobs: Job[] = [];
  const sheet = (id: string, rows: Row[], cols: number, nrows: number, what: string, roles: string[], biomes: string[], tiles: (r: Row) => number, tagWords: string[]) =>
    jobs.push(propSheet(uid, id, "fb_study_props", rows, cols, nrows, "1536x1024", what, { roles, biomes, tiles, tagWords }, "Each stands on the ground, drawn complete. No lettering, no numbers, no logos."));
  const tall = (r: Row) => (/tall|structure/.test(r[1]) ? 2.4 : 1.3);
  sheet("fb_study_hotel_1", HOTEL.slice(0, 6), 3, 2, "pieces of a grand old hotel lobby", ["hotel", "interior"], ["library", "castle"], tall, ["hotel", "interior", "lobby", "manor"]);
  sheet("fb_study_hotel_2", HOTEL.slice(6), 2, 2, "pieces of a grand old hotel", ["hotel", "interior"], ["library", "castle"], tall, ["hotel", "interior", "manor"]);
  sheet("fb_study_clockwork", CLOCKWORK, 3, 2, "parts of the inside of a giant clock", ["clockwork"], ["factory", "castle"], (r) => (/landmark/.test(r[1]) ? 4 : /tall/.test(r[1]) ? 3 : 1.3), ["clockwork", "clock", "brass", "machine"]);
  sheet("fb_study_period_street_1", PERIOD_STREET.slice(0, 4), 2, 2, "street furniture of the 1930s", ["period"], ["city", "downtown", "harbor"], tall, ["period", "1930s", "street", "vintage"]);
  sheet("fb_study_period_street_2", PERIOD_STREET.slice(4), 2, 2, "street furniture of the 1930s", ["period"], ["city", "downtown", "harbor"], tall, ["period", "1930s", "street", "vintage"]);
  sheet("fb_study_named", NAMED, 2, 1, "game set pieces", [], ["library", "castle", "farm", "meadow"], (r) => (/push_block/.test(r[1]) ? 1 : 3), ["named", "object"]);
  jobs.push({ ...heldSheet(uid, "fb_study_thrown", THROWN, true, "thrown and held tools, each the object alone"), group: "fb_study_weapons" });
  for (const [c, npc] of PERIOD_CAST) {
    const job = modernCharacterJob({ ...c, id: uid(c.id) }, npc);
    jobs.push({ ...job, id: `fb_study_${c.id.replace("chr_fb_", "")}`, group: "fb_study_cast" });
  }
  return jobs;
}
