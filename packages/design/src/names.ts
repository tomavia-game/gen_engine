/**
 * Names of existing games, franchises, characters and places that must never
 * appear in generated game text (titles, names, dialogue, item descriptions).
 *
 * Matching rules
 * - Case-insensitive, accent-insensitive, on whole words: punctuation and
 *   hyphens count as spaces, so "Pac-Man", "pac man" and "PAC MAN!" all match
 *   "Pac-Man", and a possessive ("Mario's") still matches.
 * - Names that are ordinary English words on their own (Portal, Journey, Halo,
 *   Link, Sonic, Doom) are left out, and only their distinctive paired forms are
 *   listed ("Portal 2", "Sonic the Hedgehog", "Doom Eternal").
 * - Multiword titles that are also ordinary phrases ("Dead Cells", "Risk of
 *   Rain") are in CASE_SENSITIVE_NAMES and only match when written in title
 *   case, which is how a title appears and how an ordinary phrase usually does
 *   not. The most ordinary of them ("Harvest Moon") are also in
 *   COMMON_PHRASE_NAMES: they match only as a name of their own, never inside
 *   a longer name ("Harvest Moon Stag"), and are replaced by a plain stand-in.
 *
 * A false positive costs a rename in repair; a miss puts someone else's name in
 * a published game. When unsure about a distinctive name, include it.
 */

export const PROTECTED_NAMES: readonly string[] = [
  // Plumber and friends
  "Mario", "Luigi", "Princess Peach", "Bowser", "Bowser Jr", "Yoshi", "Wario", "Waluigi", "Koopa", "Koopa Troopa",
  "Goomba", "Mushroom Kingdom", "Donkey Kong", "Diddy Kong", "Donkey Kong Country", "Rosalina", "Princess Daisy",
  "Captain Toad", "Lakitu", "Kamek", "Chain Chomp", "Bob-omb", "Super Mario", "Mario Kart", "Mario Party",
  "Paper Mario",
  // Hero of time and his kingdom
  "Zelda", "Legend of Zelda", "Hyrule", "Hylian", "Ganon", "Ganondorf", "Triforce", "Master Sword", "Epona", "Midna",
  "Navi", "Majora", "Majora's Mask", "Ocarina of Time", "Breath of the Wild", "Tears of the Kingdom", "Skyward Sword",
  "Link's Awakening", "A Link to the Past", "Korok", "Goron", "Sheikah", "Gerudo", "Koholint",
  // Pocket monsters
  "Pokemon", "Pokeball", "Poke Ball", "Pikachu", "Raichu", "Charizard", "Charmander", "Bulbasaur", "Squirtle", "Jigglypuff",
  "Mewtwo", "Eevee", "Snorlax", "Gengar", "Lucario", "Psyduck", "Meowth", "Togepi", "Magikarp", "Gyarados", "Dragonite",
  "Lugia", "Rayquaza", "Greninja", "Ash Ketchum", "Team Rocket", "Professor Oak", "Johto", "Hoenn", "Sinnoh",
  // Blue hedgehog
  "Sonic the Hedgehog", "Robotnik", "Dr Eggman", "Eggman", "Chaos Emeralds", "Green Hill Zone", "Miles Prower",
  // Pink puffball
  "Kirby", "King Dedede", "Meta Knight", "Waddle Dee",
  // Bounty hunter, vampire hunters
  "Metroid", "Samus", "Samus Aran", "Mother Brain", "Zebes", "Castlevania", "Alucard", "Simon Belmont", "Richter Belmont",
  "Symphony of the Night",
  // Blue bomber, retro arcade
  "Mega Man", "Megaman", "Rockman", "Dr Wily", "Proto Man", "Pac-Man", "Ms Pac-Man", "Galaga", "Galaxian", "Space Invaders",
  "Tetris", "Frogger", "Q*bert", "Dig Dug", "Donkey Kong Jr", "Bomberman", "Ninja Gaiden", "Street Fighter",
  "Hadouken", "Chun-Li", "Mortal Kombat", "Tekken", "Smash Bros", "Super Smash Bros", "Fox McCloud", "F-Zero",
  "Kid Icarus", "Pikmin", "Olimar", "Splatoon", "Xenoblade", "EarthBound",
  "Excitebike", "Contra III",
  // Other platformer mascots
  "Rayman", "Spyro", "Spyro the Dragon", "Crash Bandicoot", "Banjo-Kazooie", "Kazooie", "Jak and Daxter", "Ratchet and Clank",
  "Sly Cooper", "Gex", "Earthworm Jim", "Psychonauts",
  // Celebrated indies
  "Celeste", "Badeline", "Hollow Knight", "Hallownest", "Silksong", "Quirrel", "Zote",
  "Ori and the Blind Forest", "Ori and the Will of the Wisps", "Shovel Knight", "Cuphead", "Mugman", "King Dice",
  "Super Meat Boy", "Meat Boy", "Bandage Girl", "Downwell", "Spelunky", "Terraria", "Starbound", "Stardew Valley",
  "Stardew", "Pelican Town", "Undertale", "Deltarune", "Toriel", "Flowey", "Asgore", "Hades II",
  "Hyper Light Drifter", "Minit", "Hotline Miami", "Katana Zero", "Enter the Gungeon",
  "Gungeon", "Gungeoneer", "Nuclear Throne", "Binding of Isaac", "Vampire Survivors", "Brotato", "Slay the Spire",
  "Baba Is You", "Oxenfree", "Firewatch", "Obra Dinn", "Mark of the Ninja", "Titan Souls",
  "Furi", "Axiom Verge", "Guacamelee", "Bloodstained", "Owlboy", "Cave Story", "Salt and Sanctuary", "Blasphemous",
  "Geometry Wars", "20 Minutes Till Dawn", "Shadow of the Colossus", "Untitled Goose Game", "Cult of the Lamb",
  "Portal 2", "Aperture Science", "GLaDOS",
  // Role-playing epics
  "Final Fantasy", "Chocobo", "Moogle", "Cloud Strife", "Sephiroth", "Tifa", "Aerith", "Squall Leonhart", "Cactuar",
  "Chrono Trigger", "Chrono Cross", "Persona 5", "Shin Megami Tensei",
  "Skyrim", "Tamriel", "Dovahkiin", "Vault Boy", "Vault-Tec", "Nuka-Cola", "Witcher",
  "Geralt", "Geralt of Rivia", "Mass Effect", "Commander Shepard", "Baldur's Gate", "Planescape",
  "Divinity Original Sin", "Diablo",
  "Disco Elysium", "Mother 3",
  // Souls and kin
  "Dark Souls", "Demon's Souls", "Elden Ring", "Bloodborne", "Sekiro", "Lordran", "Lothric", "Yharnam", "Solaire",
  "Artorias", "Malenia", "Radahn", "FromSoftware", "Estus", "Estus Flask",
  // Shooters and action blockbusters
  "Master Chief", "Halo Infinite", "Cortana", "Doom Eternal", "Doomguy", "Doom Slayer", "Half-Life 2",
  "Gordon Freeman", "Alyx Vance", "Counter-Strike", "Battlefield 1942", "Overwatch 2",
  "Fortnite", "Apex Legends", "Valorant", "Team Fortress", "Bioshock",
  "Wolfenstein", "Duke Nukem", "Serious Sam", "Titanfall", "Destiny 2", "Marcus Fenix",
  "Metal Gear", "Metal Gear Solid", "Solid Snake", "Liquid Snake", "Resident Evil", "Umbrella Corporation",
  "Pyramid Head", "Tomb Raider", "Lara Croft", "Nathan Drake", "Kratos", "Assassin's Creed", "Ezio Auditore",
  "Grand Theft Auto", "GTA", "Red Dead Redemption", "Arthur Morgan", "Max Payne", "Devil May Cry", "Bayonetta",
  "Splinter Cell", "Hitman Agent 47", "Agent 47", "Prince of Persia", "Ghost of Tsushima", "Horizon Zero Dawn",
  "Aloy", "Death Stranding", "Spider-Man", "Batman Arkham", "Street Fighter II",
  // Strategy, sims, online worlds
  "World of Warcraft", "Warcraft", "Azeroth", "Arthas", "Illidan", "StarCraft", "Zerg", "Protoss", "League of Legends",
  "Teemo", "Dota", "Dota 2", "Age of Empires", "Civilization VI", "Sid Meier", "SimCity", "The Sims", "Sims 4",
  "Minecraft", "Enderman", "Ender Dragon", "Roblox", "Animal Crossing", "Tom Nook", "Timmy and Tommy", "KK Slider",
  "Rune Factory", "Rocket League",
  "Plants vs Zombies", "Subway Surfers", "Clash of Clans", "Clash Royale", "Genshin Impact",
  "Honkai", "Five Nights at Freddy's", "Freddy Fazbear", "Bendy and the Ink Machine",
  "Poppy Playtime", "Huggy Wuggy", "Sackboy", "LittleBigPlanet", "Astro Bot", "Viewtiful Joe", "Okami",
  "Katamari", "Katamari Damacy", "Worms Armageddon", "Rayman Legends", "Splatterhouse",
  // Big media franchises often asked for alongside games
  "Star Wars", "Jedi", "Sith Lord", "Darth Vader", "Luke Skywalker", "Yoda", "Mandalorian", "Wookiee", "Chewbacca",
  "Lightsaber", "Harry Potter", "Hogwarts", "Hermione", "Voldemort", "Dumbledore", "Quidditch", "Muggle",
  "Captain America", "Thanos", "Spiderman", "Batman", "Superman", "Wonder Woman", "Gotham City",
  "Lord of the Rings", "Mordor", "Gandalf", "Frodo", "Bilbo Baggins", "Sauron", "Hobbit", "Gollum",
  "Star Trek", "Starfleet", "Godzilla", "King Ghidorah", "Optimus Prime", "Megatron", "Shrek", "SpongeBob", "Squidward",
  "Mickey Mouse", "Minnie Mouse", "Donald Duck", "Disney", "Pixar", "Buzz Lightyear", "Hello Kitty", "Barbie",
  "Lego", "Peppa Pig", "Paw Patrol", "Ghibli", "Totoro", "Naruto", "Goku", "Dragon Ball", "Sailor Moon", "Pac-Land",
  "Hunger Games", "Katniss", "Scooby-Doo", "Teenage Mutant Ninja Turtles", "Ninja Turtles", "Power Rangers",
  // Late additions
  "Inscryption", "Spiritfarer",
  // Open-world games and their places (docs/OPENWORLD.md)
  "Saints Row", "Valheim", "Watch Dogs", "Subnautica", "Vice City", "Los Santos", "Tommy Vercetti", "Niko Bellic",
  "Steelport",
];

/**
 * Titles that are also ordinary phrases. Matched only in title case, so
 * "Dead Cells" is caught but "dead cells under the microscope" is not.
 */
export const CASE_SENSITIVE_NAMES: readonly string[] = [
  "Dead Cells", "Risk of Rain", "Darkest Dungeon", "Night in the Woods", "A Short Hike", "The Last of Us", "Among Us",
  "One Piece", "Silent Hill", "Doctor Who", "Half-Life", "Little Nightmares", "Rain World", "Hyper Light",
  "Monument Valley", "A Hat in Time", "Angry Birds", "Avengers", "Black Mesa", "Call of Duty", "Candy Crush",
  "Chained Echoes", "Cut the Rope", "Death's Door", "Double Dragon", "Dragon Age", "Dragon Quest", "Dragon Warrior",
  "Dream Land", "Duck Hunt", "Elder Scrolls", "Fall Guys", "Fire Emblem", "Gears of War", "God of War", "Harvest Moon",
  "Ice Climbers", "Into the Breach", "Iron Man", "Kingdom Hearts", "Lands Between", "Metal Slug", "Middle-earth",
  "Monster Hunter", "Outer Wilds", "Path of Exile", "Pillars of Eternity", "Punch-Out", "Sea of Stars", "Star Fox",
  "Story of Seasons", "Streets of Rage", "Temple Run",
  "Sleeping Dogs", "Don't Starve", "Crazy Taxi", "Just Cause", "Far Cry", "Liberty City", "No Man's Sky",
];

/**
 * Titles in CASE_SENSITIVE_NAMES that are ordinary English phrases ("the
 * harvest moon" is the full moon of autumn), each with a plain stand-in. They
 * are protected only where they stand as a name of their own: "a game like
 * Harvest Moon", a region called "Harvest Moon". Inside a longer name ("Harvest
 * Moon Stag", "Great Harvest Moon Fair") they are the phrase, not the title, and
 * are left alone. When one must be replaced, the renamer uses the stand-in, not
 * invented syllables.
 */
export const COMMON_PHRASE_NAMES: Readonly<Record<string, string>> = {
  "Harvest Moon": "Autumn Moon",
  "Monument Valley": "Pillar Valley",
  "Dream Land": "Dreamfield",
  "Lands Between": "Middle Lands",
  "Sea of Stars": "Sea of Lights",
  "Rain World": "Wet World",
  "Sleeping Dogs": "Dozing Hounds",
  "Just Cause": "Fair Cause",
  "Far Cry": "Long Shout",
  "Temple Run": "Temple Dash",
  "Duck Hunt": "Duck Shoot",
  "Story of Seasons": "Tale of Seasons",
  "Night in the Woods": "Night in the Forest",
  "Into the Breach": "Through the Gap",
  "Death's Door": "Death's Gate",
};

/**
 * Deliberately not matched: ordinary words that are also famous names, and
 * genre terms derived from titles (the engine's own vocabulary says
 * "Metroidvania-lite"). Kept here so future editors know they were considered.
 * Distinctive paired forms are in the lists above where they matter.
 */
export const EXCLUDED_COMMON_WORDS: readonly string[] = [
  "Metroidvania", "Soulslike", "Roguelike", "Roguelite",
  "Link", "Sonic", "Tails", "Knuckles", "Shadow", "Toad", "Peach", "Daisy", "Boo", "Isaac", "Halo", "Doom", "Control",
  "Prey", "Contra", "Pong", "Asteroids", "Centipede", "Creeper", "Steve", "Nether", "Rapture", "Mother", "Ness",
  "Frisk", "Sans", "Papyrus", "Hornet", "Madeline", "Ori", "Zero", "Snake", "Big Boss", "Raiden", "Pit", "Tracer",
  "Scorpion", "Sub-Zero", "Minion", "Slime", "Ridley", "Dracula", "Zora", "Tingle", "Sheik", "Monaco", "Uncharted",
  "Thrall", "Transformers", "Ellie", "Joel", "Cloud", "Ryu", "Falco", "Banjo", "Quote", "Amaterasu", "Arkham",
  "Borderlands", "Claptrap", "Conker", "Croc", "Dredge", "Glover", "Golden Axe", "Goofy", "Gris", "Hearthstone",
  "Inkling", "Kanto", "Lemmings", "Marvel", "Melinoe", "Paimon", "Quake", "Sam Fisher", "Torchlight", "Tristram",
  "Wheatley", "Zagreus", "Bastion", "Braid", "Destiny", "Fallout", "Fez", "Supergiant", "Hades", "Inside", "Journey",
  "Limbo", "Overwatch", "Portal", "Transistor", "Tunic",
];

/* ---------------------------------------------------------------- matching */

const stripMarks = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
/** Words only: accents stripped, everything that is not a letter or digit becomes a single space. */
const words = (s: string) => ` ${stripMarks(s).replace(/&/g, " and ").replace(/[^A-Za-z0-9]+/g, " ").trim()} `;

interface Matcher {
  name: string;
  needle: string;
  caseSensitive: boolean;
}

const MATCHERS: readonly Matcher[] = [
  ...PROTECTED_NAMES.map((name) => ({ name, needle: words(name).toLowerCase(), caseSensitive: false })),
  ...CASE_SENSITIVE_NAMES.filter((name) => !(name in COMMON_PHRASE_NAMES)).map((name) => ({ name, needle: words(name), caseSensitive: true })),
];

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A common-phrase title in running text, in title case, with any separators between its words. */
const phraseRegex = (name: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(escape).join("[^\\p{L}\\p{N}]*")}(?![\\p{L}\\p{N}])`, "gu");
const COMMON_MATCHERS = Object.keys(COMMON_PHRASE_NAMES).map((name) => ({ name, re: phraseRegex(name) }));
/** Words that start a sentence or a name without making it longer: "The Harvest Moon" is still the name. */
const LEADS = new Set(["The", "A", "An", "Play", "Like", "In", "From", "Of"]);

/**
 * Whether the match of a common-phrase title at `index` (length `len`) stands
 * as a name of its own: not joined by a plain space to a capitalised word
 * after it ("Harvest Moon Stag") or before it ("Great Harvest Moon").
 */
export function standsAlone(text: string, index: number, len: number): boolean {
  const after = /^ ([A-Z][\p{L}'’]*)/u.exec(text.slice(index + len));
  if (after) return false;
  const before = /([\p{L}'’]+) $/u.exec(text.slice(0, index));
  if (before && /^[A-Z]/.test(before[1]!) && !LEADS.has(before[1]!)) {
    // A capital after a sentence end is just the start of the sentence: "Run. Harvest Moon is near".
    const prev = text.slice(0, index - before[0].length).trimEnd();
    if (prev && !/[.!?:;"“]$/.test(prev)) return false;
  }
  return true;
}

/** Common-phrase titles that stand as a name of their own somewhere in the text. */
function commonHits(text: string): string[] {
  const out: string[] = [];
  for (const m of COMMON_MATCHERS) {
    for (const hit of text.matchAll(m.re)) if (standsAlone(text, hit.index!, hit[0].length)) { out.push(m.name); break; }
  }
  return out;
}

/**
 * Protected names found in a text, in list order, without duplicates. When a
 * longer name contains a shorter one ("Metal Gear Solid" and "Metal Gear"),
 * both are reported.
 */
export function findProtectedNames(text: string): string[] {
  if (!text) return [];
  const exact = words(text);
  const lower = exact.toLowerCase();
  const found: string[] = [];
  for (const m of MATCHERS) {
    const hay = m.caseSensitive ? exact : lower;
    if (hay.includes(m.needle) && !found.includes(m.name)) found.push(m.name);
  }
  for (const n of commonHits(stripMarks(text))) if (!found.includes(n)) found.push(n);
  return found;
}

/** True if the text contains no protected name. */
export const isNameClean = (text: string): boolean => findProtectedNames(text).length === 0;
