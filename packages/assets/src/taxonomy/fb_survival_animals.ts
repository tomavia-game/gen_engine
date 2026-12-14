/**
 * Feedback round, stream I: animals (`fb_animals`) and animals with walk frames (`fb_animals_walk`).
 *
 * `fb_animals`: the kinds survival and frontier games asked for and got a wrong animal for (a husky drawn
 * as a parrot, a coyote as a donkey, an otter as a pheasant), and what the new areas need (frontier, snow,
 * tropical, far future, haunted). Same convention as the fleshing-out animals (`animalSheet` in
 * jobs_flesh.ts): kind `creature`, one side view facing right, roles for the creature kinds.
 *
 * Fish are left out on purpose: fish creatures never become entities (sim/src/open/wild/data.ts keeps only
 * land animals; OpenWorld3D preloads no fish art), so a `creature:<fish>` slot is never drawn; a catch
 * shows its item icon.
 *
 * `fb_animals_walk`: the sixteen land animals games use most, redrawn as a three-pose strip (idle, walk,
 * walk; `poses` job type) under new ids (`<old id>_w`) with the original's roles, tags and biomes plus the
 * role `animated`. The 3D layer (render3d/open/flesh/wild.ts) already plays `frames.walk` of a
 * `creature:<id>` slot; the old single views stay for published games.
 */
import { posePrompt } from "../style";
import { ANIMAL_SHEETS, type AnimalDef } from "./flesh";
import type { Entry, Job } from "./jobs";
import { animalSheet } from "./jobs_flesh";
import { SUN, type Uid } from "./jobs_ow";
import { colorsIn, makeTags, slug, title, words } from "./tags";

const a = (name: string, subject: string, kinds: AnimalDef["kinds"], roles: string, biomes: string[], tiles: number): AnimalDef => ({
  name, subject, kinds, roles: roles.split(",").map((r) => r.trim()).filter(Boolean), biomes, tiles,
});

const TOWN = ["city", "downtown", "suburbs", "harbor", "village", "farm"];
const COLD = ["snow", "mountain"];
const FRONTIER = ["desert", "meadow", "farm", "mountain", "ruins"];

/** Six animals per sheet, in sheet order. */
export const FB_ANIMAL_SHEETS: { id: string; what: string; animals: AnimalDef[] }[] = [
  {
    id: "fb_animals_dogs", what: "working dogs, wild dogs and cats",
    animals: [
      a("husky", "a grey and white husky dog with pale blue eyes, a thick ruff and a curled tail", ["pet", "steed"], "mammal,dog,husky,canine,sled,cold,companion", [...COLD, "forest"], 0.9),
      a("sled dog", "a big strong charcoal and cream sled dog with a long body, a thick neck ruff and a curled tail", ["steed", "pet"], "mammal,dog,husky,canine,sled,working,cold", [...COLD, "forest"], 1.1),
      a("puppy", "a small tan puppy with floppy brown ears and a short wagging tail", ["pet"], "mammal,dog,puppy,canine,young,companion,small", [...TOWN, "beach", "meadow"], 0.55),
      a("coyote", "a lean grey and tan coyote with big pointed ears and a bushy black-tipped tail", ["prey", "pet"], "mammal,coyote,canine,wild,desert,frontier", FRONTIER, 0.75),
      a("arctic fox", "a small white arctic fox with a thick coat and a bushy tail", ["pet", "prey"], "mammal,fox,arctic,canine,cold,small", COLD, 0.6),
      a("black cat", "a sleek black cat with bright green eyes and a tall curved tail", ["pet"], "mammal,cat,feline,black,companion,night,spooky", ["haunted", "swamp", "village", "city", "suburbs", "farm"], 0.6),
    ],
  },
  {
    id: "fb_animals_cold_shore", what: "animals of cold lands, rivers and shores",
    animals: [
      a("musk ox", "a shaggy dark brown musk ox with long hair and wide curved horns", ["herd", "prey"], "mammal,ox,muskox,horns,cold,shaggy", COLD, 1.4),
      a("seal", "a plump grey spotted harbour seal lying on its belly with its head raised", ["prey", "pet"], "mammal,seal,coast,cold,sea", ["beach", "harbor", "snow", "underwater"], 0.6),
      a("walrus", "a big brown walrus with long white tusks and whiskers, resting on its belly", ["herd", "prey"], "mammal,walrus,tusks,coast,cold", ["snow", "beach", "harbor"], 1.0),
      a("lynx", "a grey-gold lynx with tufted ears, big paws and a short tail", ["prey", "pet"], "mammal,lynx,cat,feline,wild,cold", [...COLD, "forest"], 0.75),
      a("river otter", "a sleek glossy brown river otter with a whiskered face and a long tail, standing on all fours", ["pet", "prey"], "mammal,otter,river,swimmer", ["forest", "swamp", "meadow", "harbor", "beach", "snow"], 0.55),
      a("bighorn ram", "a grey-brown bighorn ram with big curled horns", ["prey", "herd"], "mammal,ram,sheep,horns,mountain", [...COLD, "desert"], 1.0),
    ],
  },
  {
    id: "fb_animals_frontier", what: "animals of the dry frontier",
    animals: [
      a("bison", "a huge shaggy brown bison with a big hump and short black horns", ["herd", "prey"], "mammal,bison,buffalo,horns,frontier", ["meadow", "desert", "farm", "snow"], 1.5),
      a("rattlesnake", "a coiled sandy brown rattlesnake with a diamond pattern and a raised rattle", ["prey"], "reptile,snake,rattlesnake,desert,small", ["desert", "ruins", "temple", "mountain"], 0.4),
      a("armadillo", "a small grey-brown armadillo with a banded shell", ["prey", "pet"], "mammal,armadillo,shell,desert,small", ["desert", "ruins", "farm"], 0.4),
      a("iguana", "a green iguana with a spiny crest and a long striped tail", ["prey", "pet"], "reptile,iguana,lizard,tropical", ["jungle", "beach", "desert", "temple"], 0.45),
      a("jackrabbit", "a sandy tan jackrabbit with very long black-tipped ears and long legs", ["prey", "pet"], "mammal,hare,jackrabbit,rabbit,desert,small", FRONTIER, 0.55),
      a("wild mustang", "a dappled grey wild mustang with a tangled black mane and a bare back", ["steed", "herd"], "mammal,horse,mustang,riding,wild,frontier", [...FRONTIER, "forest"], 1.9),
    ],
  },
  {
    id: "fb_animals_birds", what: "wild birds",
    animals: [
      a("toucan", "a black toucan with a huge orange and yellow beak, perched upright", ["pet", "prey"], "bird,toucan,tropical", ["jungle", "beach", "temple"], 0.5),
      a("flamingo", "a pink flamingo standing on its long legs", ["prey", "herd"], "bird,flamingo,tropical,wader", ["beach", "swamp", "jungle"], 1.0),
      a("crow", "a glossy black crow standing with its head cocked", ["prey", "pet"], "bird,crow,raven,black,night,spooky,small", ["haunted", "farm", "forest", "city", "village", "autumn_woods"], 0.4),
      a("vulture", "a bald-headed brown vulture with folded wings, perched upright", ["prey"], "bird,vulture,scavenger,desert", ["desert", "ruins", "volcano", "mountain"], 0.8),
      a("heron", "a tall grey heron standing on long legs with a dagger beak", ["prey"], "bird,heron,wader,river", ["swamp", "meadow", "harbor", "beach"], 1.0),
      a("ptarmigan", "a plump cream-white snow grouse with soft feathers, feathered feet and a small red eyebrow, standing", ["prey", "herd"], "bird,ptarmigan,grouse,fowl,cold,small", [...COLD, "forest", "meadow"], 0.45),
    ],
  },
  {
    id: "fb_animals_far_haunted", what: "far-future and haunted animals",
    animals: [
      a("shaggy alien beast", "a big gentle shaggy blue alien herd beast with four stubby legs and two long curling horns", ["herd", "steed", "prey"], "alien,scifi,grazer,shaggy", ["alien", "space_station", "snow"], 1.6),
      a("alien runner", "a tall two-legged alien runner bird with orange feathers, a long neck and a bare back", ["steed", "prey"], "alien,scifi,bird,runner,riding", ["alien", "desert", "space_station"], 1.8),
      a("pet drone", "a small round hovering pet drone of white panels with one friendly glowing blue eye and two little rotors", ["pet"], "scifi,robot,drone,machine,flying,glowing", ["space_station", "lab", "downtown", "alien", "factory"], 0.5),
      a("ghost hound", "a translucent ghostly hound with a softly glowing blue outline and a wispy tail", ["pet", "prey"], "fantasy,ghost,dog,hound,spirit,glowing,spooky", ["haunted", "crypt"], 0.8),
      a("ghost horse", "a translucent blue-white ghostly horse with a wispy mane, glowing eyes and a bare back", ["steed"], "fantasy,ghost,horse,spirit,riding,glowing,spooky", ["haunted", "crypt", "castle"], 1.9),
      a("glow moth", "a big soft white moth with pale green glowing spots on its wings, resting with wings open", ["prey", "pet"], "insect,moth,night,glowing,spooky", ["haunted", "forest", "swamp", "jungle"], 0.45),
    ],
  },
  {
    id: "fb_animals_farm_wild", what: "farm and riverside animals",
    animals: [
      a("ox", "a big brown ox with wide curved horns and a bare back", ["herd", "steed"], "mammal,ox,cattle,horns,farm,working", ["farm", "village", "meadow", "desert"], 1.5),
      a("goose", "a white farm goose with an orange beak, standing", ["herd", "prey"], "bird,goose,farm,eggs", ["farm", "village", "meadow", "swamp"], 0.6),
      a("rooster", "a proud strutting rooster with golden neck feathers and dark green sickle feathers", ["herd"], "bird,rooster,chicken,farm,small", ["farm", "village", "suburbs", "meadow"], 0.55),
      a("toad", "a warty brown and olive toad sitting", ["prey", "pet"], "toad,amphibian,swamp,spooky,small", ["swamp", "haunted", "forest", "meadow"], 0.35),
      a("beaver", "a brown beaver with a flat paddle tail and big front teeth", ["prey", "pet"], "mammal,beaver,river,rodent", ["forest", "swamp", "meadow", "snow"], 0.5),
      a("badger", "a grey badger with a black and white striped face", ["prey", "pet"], "mammal,badger,burrow", ["forest", "meadow", "farm", "autumn_woods"], 0.5),
    ],
  },
];

/* ------------------------------------------------------------ walk frames */

/**
 * The sixteen land animals that resolved most often in the stored games (packages/pipeline/smoke-results
 * plus the fixtures, resolved offline against the library of 2026-12-14): deer 9, pony 9, white goat 7,
 * mountain goat 7, hen 5, fox 4, snow hare 4, rabbit 4, moon stag 3, then duck, horse, sheep, wolf pup,
 * camel, crab 2 each and the dog. Fish (trout 8, salmon 5, reef fish 3) are never drawn as animals.
 */
const WALKERS = [
  "red deer", "pony", "white goat", "mountain goat", "hen", "red fox", "snow hare", "brown rabbit",
  "moon stag", "duck", "brown horse", "sheep", "wolf pup", "camel", "crab", "dog",
] as const;

const ANIMALS = new Map(ANIMAL_SHEETS.flatMap((s) => s.animals).map((x) => [x.name, x]));

/** The walk cycle of an animal in three cells: a calm stand and two opposite steps. */
function walkPoses(x: AnimalDef): string[] {
  if (x.roles.includes("crab")) return ["standing still", "scuttling sideways, legs in a first position", "scuttling sideways, legs in the opposite position"];
  if (x.roles.includes("bird")) return ["standing calmly", "walking, the near foot stepping forward", "walking, the far foot stepping forward"];
  if (x.roles.includes("rabbit") || x.roles.includes("hare")) return ["sitting calmly", "hopping, stretched out with hind legs pushing off", "hopping, landing with legs tucked under"];
  return ["standing calmly", "walking, near front leg and far hind leg stepping forward", "walking, far front leg and near hind leg stepping forward"];
}

/** Same tags, roles and biomes as `animalEntry` gives the original, plus `animated`; a new id. */
function walkEntry(uid: Uid, x: AnimalDef): Entry {
  return {
    id: uid(`crt_${slug(x.name)}_w`), kind: "creature", name: title(x.name),
    desc: `Animal (${x.kinds.join(", ")}): ${x.subject}, side view facing right, with two walk frames.`,
    tags: makeTags([[...words(x.name)], ["animal", "creature"], x.kinds, x.roles, colorsIn(x.subject), words(x.subject).slice(0, 5), ["animated", "walking"]]),
    biomes: x.biomes, roles: [...new Set(["animal", "creature", ...x.kinds, ...x.roles, "animated"])], tiles: x.tiles, facing: "right",
    ...(x.roles.includes("glowing") ? { light: { r: 1.5, color: "#b0d8ff" } } : {}),
  };
}

function walkJob(uid: Uid, x: AnimalDef): Job {
  const low = x.roles.includes("crab") || x.tiles <= 0.5;
  return {
    id: `fb_walk_${slug(x.name)}`, group: "fb_animals_walk", slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 1,
    prompt: posePrompt({
      subject: `${x.subject}, a gentle storybook-friendly animal, whole body from nose to tail and head to ${x.roles.includes("bird") ? "feet" : "paws or hooves"}, no rider, no harness, no ground, no lettering`,
      cols: 3, rows: 1, poses: walkPoses(x), scale: "natural animal proportions, drawn at the same size in every cell, filling most of its cell",
    }),
    anims: ["idle", "walk", "walk"],
    // Height of the idle pose in the atlas: about the size the single views have (up to 384 px on the long side).
    height: low ? 200 : 300,
    entries: [walkEntry(uid, x)],
  };
}

export function fbAnimalJobs(uid: Uid): Job[] {
  const sheets = FB_ANIMAL_SHEETS.map((s) => ({ ...animalSheet(uid, s), group: "fb_animals" }));
  const walks = WALKERS.map((n) => {
    const x = ANIMALS.get(n);
    if (!x) throw new Error(`fb_animals_walk: no animal named ${n}`);
    return walkJob(uid, x);
  });
  return [...sheets, ...walks];
}
