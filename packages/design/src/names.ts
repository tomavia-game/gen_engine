export const PROTECTED_NAMES: readonly string[] = [
  "Mario", "Luigi", "Princess Peach", "Bowser", "Bowser Jr", "Yoshi", "Wario", "Waluigi", "Koopa", "Koopa Troopa",
  "Goomba", "Mushroom Kingdom", "Donkey Kong", "Diddy Kong", "Donkey Kong Country", "Rosalina", "Princess Daisy",
  "Captain Toad", "Lakitu", "Kamek", "Chain Chomp", "Bob-omb", "Super Mario", "Mario Kart", "Mario Party",
  "Paper Mario",
  "Zelda", "Legend of Zelda", "Hyrule", "Hylian", "Ganon", "Ganondorf", "Triforce", "Master Sword", "Epona", "Midna",
  "Navi", "Majora", "Majora's Mask", "Ocarina of Time", "Breath of the Wild", "Tears of the Kingdom", "Skyward Sword",
  "Link's Awakening", "A Link to the Past", "Korok", "Goron", "Sheikah", "Gerudo", "Koholint",
  "Pokemon", "Pokeball", "Poke Ball", "Pikachu", "Raichu", "Charizard", "Charmander", "Bulbasaur", "Squirtle", "Jigglypuff",
  "Mewtwo", "Eevee", "Snorlax", "Gengar", "Lucario", "Psyduck", "Meowth", "Togepi", "Magikarp", "Gyarados", "Dragonite",
  "Lugia", "Rayquaza", "Greninja", "Ash Ketchum", "Team Rocket", "Professor Oak", "Johto", "Hoenn", "Sinnoh",
  "Sonic the Hedgehog", "Robotnik", "Dr Eggman", "Eggman", "Chaos Emeralds", "Green Hill Zone", "Miles Prower",
  "Kirby", "King Dedede", "Meta Knight", "Waddle Dee",
  "Metroid", "Samus", "Samus Aran", "Mother Brain", "Zebes", "Castlevania", "Alucard", "Simon Belmont", "Richter Belmont",
  "Symphony of the Night",
  "Mega Man", "Megaman", "Rockman", "Dr Wily", "Proto Man", "Pac-Man", "Ms Pac-Man", "Galaga", "Galaxian", "Space Invaders",
  "Tetris", "Frogger", "Q*bert", "Dig Dug", "Donkey Kong Jr", "Bomberman", "Ninja Gaiden", "Street Fighter",
  "Hadouken", "Chun-Li", "Mortal Kombat", "Tekken", "Smash Bros", "Super Smash Bros", "Fox McCloud", "F-Zero",
  "Kid Icarus", "Pikmin", "Olimar", "Splatoon", "Xenoblade", "EarthBound",
  "Excitebike", "Contra III",
  "Rayman", "Spyro", "Spyro the Dragon", "Crash Bandicoot", "Banjo-Kazooie", "Kazooie", "Jak and Daxter", "Ratchet and Clank",
  "Sly Cooper", "Gex", "Earthworm Jim", "Psychonauts",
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
  "Final Fantasy", "Chocobo", "Moogle", "Cloud Strife", "Sephiroth", "Tifa", "Aerith", "Squall Leonhart", "Cactuar",
  "Chrono Trigger", "Chrono Cross", "Persona 5", "Shin Megami Tensei",
  "Skyrim", "Tamriel", "Dovahkiin", "Vault Boy", "Vault-Tec", "Nuka-Cola", "Witcher",
  "Geralt", "Geralt of Rivia", "Mass Effect", "Commander Shepard", "Baldur's Gate", "Planescape",
  "Divinity Original Sin", "Diablo",
  "Disco Elysium", "Mother 3",
  "Dark Souls", "Demon's Souls", "Elden Ring", "Bloodborne", "Sekiro", "Lordran", "Lothric", "Yharnam", "Solaire",
  "Artorias", "Malenia", "Radahn", "FromSoftware", "Estus", "Estus Flask",
  "Master Chief", "Halo Infinite", "Cortana", "Doom Eternal", "Doomguy", "Doom Slayer", "Half-Life 2",
  "Gordon Freeman", "Alyx Vance", "Counter-Strike", "Battlefield 1942", "Overwatch 2",
  "Fortnite", "Apex Legends", "Valorant", "Team Fortress", "Bioshock",
  "Wolfenstein", "Duke Nukem", "Serious Sam", "Titanfall", "Destiny 2", "Marcus Fenix",
  "Metal Gear", "Metal Gear Solid", "Solid Snake", "Liquid Snake", "Resident Evil", "Umbrella Corporation",
  "Pyramid Head", "Tomb Raider", "Lara Croft", "Nathan Drake", "Kratos", "Assassin's Creed", "Ezio Auditore",
  "Grand Theft Auto", "GTA", "Red Dead Redemption", "Arthur Morgan", "Max Payne", "Devil May Cry", "Bayonetta",
  "Splinter Cell", "Hitman Agent 47", "Agent 47", "Prince of Persia", "Ghost of Tsushima", "Horizon Zero Dawn",
  "Aloy", "Death Stranding", "Spider-Man", "Batman Arkham", "Street Fighter II",
  "World of Warcraft", "Warcraft", "Azeroth", "Arthas", "Illidan", "StarCraft", "Zerg", "Protoss", "League of Legends",
  "Teemo", "Dota", "Dota 2", "Age of Empires", "Civilization VI", "Sid Meier", "SimCity", "The Sims", "Sims 4",
  "Minecraft", "Enderman", "Ender Dragon", "Roblox", "Animal Crossing", "Tom Nook", "Timmy and Tommy", "KK Slider",
  "Rune Factory", "Rocket League",
  "Plants vs Zombies", "Subway Surfers", "Clash of Clans", "Clash Royale", "Genshin Impact",
  "Honkai", "Five Nights at Freddy's", "Freddy Fazbear", "Bendy and the Ink Machine",
  "Poppy Playtime", "Huggy Wuggy", "Sackboy", "LittleBigPlanet", "Astro Bot", "Viewtiful Joe", "Okami",
  "Katamari", "Katamari Damacy", "Worms Armageddon", "Rayman Legends", "Splatterhouse",
  "Star Wars", "Jedi", "Sith Lord", "Darth Vader", "Luke Skywalker", "Yoda", "Mandalorian", "Wookiee", "Chewbacca",
  "Lightsaber", "Harry Potter", "Hogwarts", "Hermione", "Voldemort", "Dumbledore", "Quidditch", "Muggle",
  "Captain America", "Thanos", "Spiderman", "Batman", "Superman", "Wonder Woman", "Gotham City",
  "Lord of the Rings", "Mordor", "Gandalf", "Frodo", "Bilbo Baggins", "Sauron", "Hobbit", "Gollum",
  "Star Trek", "Starfleet", "Godzilla", "King Ghidorah", "Optimus Prime", "Megatron", "Shrek", "SpongeBob", "Squidward",
  "Mickey Mouse", "Minnie Mouse", "Donald Duck", "Disney", "Pixar", "Buzz Lightyear", "Hello Kitty", "Barbie",
  "Lego", "Peppa Pig", "Paw Patrol", "Ghibli", "Totoro", "Naruto", "Goku", "Dragon Ball", "Sailor Moon", "Pac-Land",
  "Hunger Games", "Katniss", "Scooby-Doo", "Teenage Mutant Ninja Turtles", "Ninja Turtles", "Power Rangers",
  "Inscryption", "Spiritfarer",
  "Saints Row", "Valheim", "Watch Dogs", "Subnautica", "Vice City", "Los Santos", "Tommy Vercetti", "Niko Bellic",
  "Steelport",
];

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

const stripMarks = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
const words = (s: string) => ` ${stripMarks(s).replace(/&/g, " and ").replace(/[^A-Za-z0-9]+/g, " ").trim()} `;

interface Matcher {
  name: string;
  needle: string;
  caseSensitive: boolean;
}

const MATCHERS: readonly Matcher[] = [
  ...PROTECTED_NAMES.map((name) => ({ name, needle: words(name).toLowerCase(), caseSensitive: false })),
  ...CASE_SENSITIVE_NAMES.map((name) => ({ name, needle: words(name), caseSensitive: true })),
];

export function findProtectedNames(text: string): string[] {
  if (!text) return [];
  const exact = words(text);
  const lower = exact.toLowerCase();
  const found: string[] = [];
  for (const m of MATCHERS) {
    const hay = m.caseSensitive ? exact : lower;
    if (hay.includes(m.needle) && !found.includes(m.name)) found.push(m.name);
  }
  return found;
}

export const isNameClean = (text: string): boolean => findProtectedNames(text).length === 0;
