/**
 * Enemies and bosses. Enemy line: id | name | prompt subject | theme | archetypes | body roles.
 * Bodies: humanoid, quadruped, flying, slime, undead, robot, insect, plant,
 * blob, construct, spirit, serpent, aquatic. Biomes are inferred from theme.
 */

export interface EnemyDef {
  id: string;
  name: string;
  subject: string;
  theme: string;
  archetypes: string[];
  roles: string[];
  slice?: boolean;
}

export const THEME_BIOMES: Record<string, string[]> = {
  forest: ["forest", "meadow", "autumn_woods", "farm", "village"],
  cave: ["cave", "crystal_cave", "mountain", "dungeon"],
  undead: ["crypt", "haunted", "dungeon", "ruins"],
  ice: ["snow", "mountain"],
  fire: ["volcano", "desert"],
  desert: ["desert", "ruins", "temple"],
  swamp: ["swamp", "jungle", "sewer"],
  sea: ["beach", "underwater"],
  machine: ["factory", "lab", "space_station", "city", "sewer"],
  alien: ["alien", "space_station"],
  sweet: ["candyland"],
  shadow: ["haunted", "castle", "dungeon", "temple", "library"],
  sky: ["sky_islands", "mountain", "meadow"],
  jungle: ["jungle", "ruins"],
  castle: ["castle", "dungeon", "village", "city"],
};

const SLICE = new Set([
  "enm_moss_slime", "enm_acorn_beetle", "enm_thorn_wolf", "enm_forest_bat", "enm_mushroom_spore", "enm_bramble_archer",
  "enm_cave_spider", "enm_rock_crab", "enm_gem_bat", "enm_mole_bomber", "enm_cave_troll",
  "enm_skeleton_soldier", "enm_dungeon_rat", "enm_armored_jailer", "enm_ghost_flicker",
  "enm_frost_mite", "enm_snow_bat", "enm_icicle_imp", "enm_rime_boar", "enm_frost_wisp",
]);

const parse = (lines: string[]): EnemyDef[] =>
  lines.map((l) => {
    const [id, name, subject, theme, arch, roles] = l.split("|").map((s) => s.trim());
    return { id, name, subject, theme, archetypes: arch.split(",").map((s) => s.trim()), roles: roles.split(",").map((s) => s.trim()), slice: SLICE.has(id) };
  });

export const ENEMIES: EnemyDef[] = parse([
  // forest
  "enm_moss_slime | Moss Slime | a round green slime with moss and a tiny sprout on top | forest | walker,splitter,hopper | slime",
  "enm_acorn_beetle | Acorn Beetle | a beetle with an acorn-cap shell | forest | walker,charger | insect",
  "enm_thorn_wolf | Thorn Wolf | a lean wolf with bramble thorns along its back | forest | chaser,charger | quadruped",
  "enm_forest_bat | Leaf Bat | a small brown bat with leaf-shaped wings | forest | flyer,swarm | flying",
  "enm_mushroom_spore | Spore Shroom | a walking red mushroom that puffs spores | forest | lobber,turret | plant",
  "enm_bramble_archer | Bramble Archer | a goblin archer in a leafy hood with a bow | forest | shooter,sniper | humanoid",
  "enm_angry_stump | Angry Stump | a walking tree stump with an angry face | forest | brute,guard | plant",
  "enm_bee_soldier | Bee Soldier | a striped bee soldier with a tiny spear | forest | flyer,swarm | flying,insect",
  "enm_hedgehog_roller | Spike Hedgehog | a hedgehog that curls into a spiky ball | forest | charger,walker | quadruped",
  "enm_flower_turret | Snap Flower | a rooted carnivorous flower that spits seeds | forest | turret,ambusher | plant",
  "enm_goblin_scout | Goblin Scout | a green goblin with a dagger and a leather cap | forest | chaser,guard | humanoid",
  "enm_beehive_nest | Buzzing Hive | a hanging beehive nest | forest | spawner | construct",
  // cave
  "enm_cave_spider | Cave Spider | a purple cave spider with glowing eyes | cave | ambusher,chaser | insect",
  "enm_rock_crab | Rock Crab | a crab with a boulder for a shell | cave | shielded,walker | quadruped",
  "enm_gem_bat | Gem Bat | a bat with crystal-studded wings | cave | flyer,swarm | flying",
  "enm_mole_bomber | Mole Bomber | a mole in goggles throwing little bombs | cave | lobber | quadruped",
  "enm_cave_troll | Cave Troll | a big grey cave troll with a stone club | cave | brute,guard | humanoid",
  "enm_crystal_turtle | Crystal Turtle | a turtle with a crystal shell | cave | shielded,walker | quadruped",
  "enm_glow_worm | Glow Worm | a fat glowing worm | cave | walker,ambusher | serpent",
  "enm_rock_golem | Pebble Golem | a small golem of stacked rocks | cave | brute,walker | construct",
  "enm_kobold_miner | Kobold Miner | a small lizard kobold with a pickaxe and candle helmet | cave | chaser,guard | humanoid",
  "enm_crystal_shard | Shard Sprite | a floating crystal shard with eyes | cave | orbiter,shooter | flying,construct",
  // undead
  "enm_skeleton_soldier | Skeleton Soldier | a skeleton with a rusty sword and a round shield | undead | shielded,guard,walker | undead,humanoid",
  "enm_dungeon_rat | Plague Rat | a big grey rat with red eyes | undead | chaser,swarm | quadruped",
  "enm_armored_jailer | Armored Jailer | a hulking jailer in iron armour with a key ring and a mace | undead | brute,guard | humanoid",
  "enm_ghost_flicker | Flicker Ghost | a small sheet ghost with a fading tail | undead | teleporter,flyer | spirit,flying",
  "enm_zombie_shambler | Shambler | a green zombie in rags | undead | walker,chaser | undead,humanoid",
  "enm_skull_archer | Skeleton Archer | a skeleton archer with a hooded cloak | undead | shooter,sniper | undead,humanoid",
  "enm_bone_hound | Bone Hound | a skeletal dog | undead | chaser,charger | undead,quadruped",
  "enm_flame_skull | Flame Skull | a floating skull wreathed in green flame | undead | flyer,shooter | undead,flying",
  "enm_mummy | Mummy | a mummy wrapped in bandages | undead | walker,brute | undead,humanoid",
  "enm_necro_acolyte | Necro Acolyte | a hooded acolyte with a skull staff | undead | healer,shooter | humanoid",
  "enm_coffin_mimic | Coffin Mimic | a coffin with teeth that opens to bite | undead | ambusher | construct",
  "enm_bone_pile | Bone Pile | a heap of bones that spits skeleton minions | undead | spawner | undead",
  // ice
  "enm_frost_mite | Frost Mite | a small blue ice beetle | ice | walker | insect",
  "enm_snow_bat | Snow Bat | a white bat with icy wings | ice | flyer | flying",
  "enm_icicle_imp | Icicle Imp | a blue imp throwing icicles | ice | shooter,lobber | humanoid",
  "enm_rime_boar | Rime Boar | a frost-covered boar with tusks | ice | charger | quadruped",
  "enm_frost_wisp | Frost Wisp | a tiny glowing snowflake spirit | ice | swarm,orbiter | spirit,flying",
  "enm_snow_yeti | Little Yeti | a small furry white yeti | ice | brute,chaser | humanoid",
  "enm_ice_slime | Ice Slime | a pale blue slime with an ice cube inside | ice | hopper,splitter | slime",
  "enm_penguin_soldier | Penguin Grunt | an angry penguin with a helmet and an ice spear | ice | guard,walker | animal,humanoid",
  "enm_snowball_golem | Snowball Golem | a living snowman with coal eyes throwing snowballs | ice | lobber,turret | construct",
  "enm_ice_crystal_turret | Frost Crystal | a rooted ice crystal that fires shards | ice | turret | construct",
  // fire
  "enm_magma_slime | Magma Slime | a slime of molten rock | fire | hopper,splitter | slime",
  "enm_fire_imp | Fire Imp | a little red imp with a fireball | fire | shooter,teleporter | humanoid",
  "enm_lava_salamander | Lava Salamander | an orange salamander with glowing spots | fire | chaser,walker | quadruped",
  "enm_ember_bat | Ember Bat | a bat with flaming wings | fire | flyer,swarm | flying",
  "enm_bomb_beetle | Bomb Beetle | a black beetle with a lit fuse on its back | fire | exploder | insect",
  "enm_obsidian_brute | Obsidian Brute | a hulking obsidian golem with lava cracks | fire | brute,shielded | construct",
  "enm_fire_spirit | Will o Flame | a living flame with eyes | fire | orbiter,teleporter | spirit,flying",
  "enm_cinder_turret | Cinder Vent | a rock vent that spits fire | fire | turret | construct",
  // desert
  "enm_sand_scorpion | Sand Scorpion | a yellow scorpion with a big stinger | desert | chaser,ambusher | insect",
  "enm_cactus_walker | Cactus Walker | a walking cactus with an angry face | desert | walker,shooter | plant",
  "enm_dust_devil | Dust Devil | a small whirlwind with eyes | desert | chaser,teleporter | spirit",
  "enm_sand_worm | Sand Worm | a burrowing worm with a big mouth | desert | ambusher | serpent",
  "enm_vulture | Vulture | a bald vulture | desert | flyer | flying",
  "enm_desert_bandit | Desert Bandit | a masked desert bandit with a scimitar | desert | chaser,guard | humanoid",
  "enm_scarab_swarm | Scarab | a blue scarab beetle | desert | swarm | insect",
  "enm_jackal_warrior | Jackal Warrior | a jackal-headed warrior with a khopesh | desert | guard,charger | humanoid",
  // swamp / jungle
  "enm_bog_frog | Bog Frog | a fat bog frog with a long tongue | swamp | hopper,ambusher | animal",
  "enm_mosquito | Giant Mosquito | a giant mosquito | swamp | flyer,swarm | flying,insect",
  "enm_swamp_crocodile | Crocodile Brute | a crocodile on two legs with a club | swamp | brute,charger | humanoid",
  "enm_poison_toad | Poison Toad | a purple poison toad that spits | swamp | lobber,shooter | animal",
  "enm_vine_lurker | Vine Lurker | a vine creature that hides in leaves | swamp | ambusher | plant",
  "enm_swamp_witchling | Bog Witchling | a small swamp witch with a cauldron | swamp | healer,lobber | humanoid",
  "enm_leech | Giant Leech | a slimy giant leech | swamp | chaser | serpent",
  "enm_jungle_monkey | Coconut Monkey | a monkey throwing coconuts | jungle | lobber,flyer | animal",
  "enm_tribal_mask | Mask Warrior | a warrior with a big wooden mask and a spear | jungle | guard,shielded | humanoid",
  "enm_jungle_snake | Jungle Python | a green python | jungle | chaser,ambusher | serpent",
  "enm_parrot_bomber | Parrot Bomber | a colourful parrot dropping bombs | jungle | flyer,lobber | flying",
  // sea
  "enm_crab_soldier | Crab Soldier | a red crab with a little helmet and big claws | sea | shielded,walker | animal",
  "enm_jellyfish | Jellyfish | a glowing pink jellyfish | sea | flyer,swarm | aquatic,flying",
  "enm_pufferfish | Pufferfish | a spiky pufferfish | sea | exploder | aquatic",
  "enm_shark_grunt | Shark Grunt | a shark on two legs with a trident | sea | chaser,guard | humanoid,aquatic",
  "enm_octopus_inker | Octopus Inker | an octopus that squirts ink | sea | shooter,lobber | aquatic",
  "enm_angler_fish | Angler Fish | an anglerfish with a glowing lure | sea | ambusher | aquatic",
  "enm_seagull | Seagull | a mean seagull | sea | flyer | flying",
  "enm_pirate_skeleton | Pirate Skeleton | a skeleton pirate with a cutlass | sea | walker,guard | undead,humanoid",
  "enm_starfish_spinner | Starfish Spinner | a spinning starfish | sea | orbiter,charger | aquatic",
  // machine
  "enm_drone | Drone | a small hovering drone with a red eye | machine | flyer,shooter | robot,flying",
  "enm_clockwork_soldier | Clockwork Soldier | a wind-up clockwork soldier with a rifle | machine | shooter,walker | robot",
  "enm_sentry_turret | Sentry Turret | a sentry gun turret on a tripod | machine | turret,sniper | robot",
  "enm_roller_bot | Roller Bot | a round rolling robot with spikes | machine | charger,chaser | robot",
  "enm_spider_bot | Spider Bot | a spider-legged robot | machine | chaser,ambusher | robot",
  "enm_bomb_bot | Fuse Bot | a squat copper robot on tank treads with a glowing red reactor dome on its back and a blinking antenna | machine | exploder | robot",
  "enm_shield_bot | Shield Bot | a robot with a large riot shield | machine | shielded,guard | robot",
  "enm_repair_bot | Repair Bot | a small floating repair bot with a wrench arm | machine | healer | robot,flying",
  "enm_factory_mech | Heavy Mech | a heavy mech walker | machine | brute | robot",
  "enm_robot_factory | Bot Assembler | a small robot assembler machine | machine | spawner | robot,construct",
  "enm_laser_eye | Laser Eye | a floating eye orb with a laser lens | machine | sniper,orbiter | robot,flying",
  "enm_rat_bot | Rust Rat | a rusty mechanical rat | machine | swarm,chaser | robot",
  // alien
  "enm_alien_blob | Space Blob | a translucent purple alien blob | alien | splitter,hopper | slime",
  "enm_alien_grunt | Alien Grunt | a small green alien soldier with a ray gun | alien | shooter,chaser | humanoid",
  "enm_alien_crawler | Crawler | a many-legged alien crawler | alien | chaser,ambusher | insect",
  "enm_ufo | Mini Saucer | a tiny flying saucer | alien | flyer,lobber | flying,robot",
  "enm_alien_eyestalk | Eyestalk | a rooted plant with an eyeball that fires beams | alien | turret,sniper | plant",
  "enm_alien_brute | Void Brute | a huge alien brute with armour plates | alien | brute | humanoid",
  "enm_alien_hive | Alien Hive Pod | a pulsing alien egg pod | alien | spawner | construct",
  "enm_alien_phaser | Phase Stalker | a slender alien that phases in and out | alien | teleporter | humanoid",
  // sweet
  "enm_gummy_bear | Gummy Brute | a big angry red gummy bear | sweet | brute,walker | blob",
  "enm_jelly_slime | Jelly Slime | a wobbly green jelly slime | sweet | hopper,splitter | slime",
  "enm_candy_corn | Candy Corn Soldier | a candy corn soldier with a toothpick sword | sweet | walker,guard | humanoid",
  "enm_cupcake_mimic | Cupcake Mimic | a cupcake with teeth | sweet | ambusher | blob",
  "enm_lollipop_wizard | Lollipop Wizard | a small wizard with a lollipop staff | sweet | shooter,healer | humanoid",
  "enm_gumdrop_bat | Gumdrop Bat | a bat made of gumdrops | sweet | flyer,swarm | flying",
  "enm_cookie_golem | Cookie Golem | a golem of cookies | sweet | brute,shielded | construct",
  "enm_cherry_bomb | Cherry Bomb | a cherry with a lit fuse stem | sweet | exploder | blob",
  // shadow
  "enm_shadow_imp | Shadow Imp | a dark imp made of shadow with yellow eyes | shadow | teleporter,chaser | spirit",
  "enm_shadow_knight | Shade Knight | a knight of black smoke | shadow | guard,shielded | humanoid",
  "enm_dark_eye | Dark Eye | a floating eyeball with tentacles | shadow | orbiter,shooter | flying",
  "enm_living_book | Living Book | a flying book with teeth | shadow | flyer,swarm | flying,construct",
  "enm_shadow_hound | Shadow Hound | a hound of shadow | shadow | chaser,charger | quadruped",
  "enm_cultist | Cultist | a robed cultist with a candle | shadow | healer,shooter | humanoid",
  "enm_gargoyle | Gargoyle | a stone gargoyle with wings | shadow | ambusher,flyer | flying,construct",
  "enm_haunted_armor | Haunted Armor | an empty suit of armour with a ghostly glow | shadow | guard,brute | construct",
  "enm_shadow_spawner | Dark Portal | a swirling dark portal | shadow | spawner | construct",
  "enm_mirror_wraith | Mirror Wraith | a wraith that blinks between mirrors | shadow | teleporter,sniper | spirit,flying",
  // sky
  "enm_cloud_puff | Cloud Puff | a grumpy little cloud | sky | flyer,lobber | flying",
  "enm_harpy | Harpy | a harpy with feathery wings | sky | flyer | flying",
  "enm_wind_spirit | Wind Spirit | a swirling wind spirit | sky | orbiter,swarm | spirit,flying",
  "enm_sky_pirate | Sky Pirate | a sky pirate with goggles and a crossbow | sky | sniper,shooter | humanoid",
  "enm_thunder_bird | Storm Bird | a blue bird with lightning feathers | sky | flyer,charger | flying",
  // castle
  "enm_castle_guard | Castle Guard | a castle guard in a helmet with a halberd | castle | guard,shielded | humanoid",
  "enm_crossbowman | Crossbowman | a crossbowman in a tabard | castle | sniper,shooter | humanoid",
  "enm_knight_charger | Lance Knight | a knight with a lance | castle | charger | humanoid",
  "enm_battle_mage | Battle Mage | a mage with a spellbook | castle | shooter,healer | humanoid,caster",
  "enm_cannon_turret | Castle Cannon | a castle cannon | castle | turret,lobber | construct",
  "enm_rat_thief | Rat Thief | a rat thief with a bag | castle | chaser,teleporter | animal",
  // extras
  "enm_lantern_moth | Lantern Moth | a fluffy moth with a glowing lantern abdomen | forest | flyer,orbiter | flying,insect",
  "enm_sewer_slime | Sewer Sludge | a grimy green sludge slime with a bottle cap stuck in it | swamp | walker,splitter | slime",
  "enm_sand_golem | Sand Golem | a crumbling golem of packed sand and sandstone | desert | brute,shielded | construct",
  "enm_frost_archer | Frost Archer | a skeletal archer of ice with a crystal bow | ice | sniper,shooter | undead,humanoid",
]);

export interface BossDef {
  id: string;
  name: string;
  subject: string;
  theme: string;
  patterns: string[];
  roles: string[];
  slice?: boolean;
}

const BOSS_SLICE = new Set(["bos_elder_treant", "bos_cave_wyrm", "bos_rime_warden", "bos_jailer_king", "bos_goblin_chief"]);

export const BOSSES: BossDef[] = [
  "bos_elder_treant | Elder Treant | a huge ancient tree giant with glowing eyes and root legs | forest | slam,summon,spikes | plant,giant",
  "bos_cave_wyrm | Cave Wyrm | a giant rocky serpent wyrm with crystal spines | cave | charge,rain,spikes | serpent,giant",
  "bos_rime_warden | Rime Warden | a towering ice golem knight with a frozen crown and a great sword | ice | sweep_melee,fan,charge | construct,humanoid",
  "bos_jailer_king | Jailer King | a gigantic armoured jailer with chains and a huge key flail | castle | slam,sweep_melee,summon | humanoid,giant",
  "bos_goblin_chief | Goblin Chief | a fat goblin chief with a bone crown riding a war boar | forest | charge,summon,bomb_lob | humanoid,mounted",
  "bos_lich | Lich Lord | a skeletal lich in purple robes with a staff | undead | ring,summon,teleport_strike | undead,caster",
  "bos_pharaoh | Mummy Pharaoh | a huge mummy pharaoh with a golden mask | desert | rain,summon,laser_sweep | undead,humanoid",
  "bos_lava_titan | Lava Titan | a giant titan of molten rock | fire | slam,rain,bomb_lob | construct,giant",
  "bos_kraken | Kraken | a giant red kraken with tentacles | sea | spikes,wall,ring | aquatic,giant",
  "bos_swamp_hag | Swamp Hag | a giant swamp hag with a cauldron | swamp | bomb_lob,summon,spiral | humanoid,caster",
  "bos_mech_titan | Mech Titan | a giant war mech with cannons | machine | laser_sweep,aimed_burst,charge | robot,giant",
  "bos_alien_queen | Hive Queen | a huge alien insect queen | alien | summon,spiral,leap | insect,giant",
  "bos_candy_king | Candy King | a giant gummy king with a lollipop scepter | sweet | slam,fan,summon | blob,royal",
  "bos_shadow_lord | Shadow Lord | a towering shadow lord with a crown of horns and glowing eyes | shadow | teleport_strike,wall,spiral | spirit,humanoid",
  "bos_dragon | Red Dragon | a red dragon with big wings | fire | fan,charge,rain | flying,giant",
  "bos_frost_dragon | Frost Dragon | a pale blue frost dragon | ice | fan,wall,leap | flying,giant",
  "bos_storm_roc | Storm Roc | a giant storm bird with lightning | sky | dash_combo,rain,laser_sweep | flying,giant",
  "bos_crystal_golem | Crystal Colossus | a huge crystal golem | cave | ring,shield_phase,slam | construct,giant",
  "bos_scarab_king | Scarab King | a giant golden scarab beetle | desert | charge,summon,spikes | insect,giant",
  "bos_jungle_ape | Jungle Ape | a giant silverback ape with ritual paint | jungle | leap,slam,enrage | animal,giant",
  "bos_haunted_mansion | Haunted Wardrobe | a giant haunted wardrobe with a face and flying furniture | undead | ring,summon,wall | construct",
  "bos_clockwork_dragon | Clockwork Dragon | a brass clockwork dragon | machine | fan,laser_sweep,charge | robot,flying",
  "bos_mushroom_king | Mushroom King | a giant mushroom king with spore clouds | forest | bomb_lob,summon,ring | plant,royal",
  "bos_pirate_captain | Ghost Captain | a ghost pirate captain with a huge anchor | sea | sweep_melee,teleport_strike,wall | undead,humanoid",
  "bos_dark_knight | Fallen Knight | a huge fallen knight in black armour | castle | dash_combo,sweep_melee,enrage | humanoid",
  "bos_sand_wyrm | Sand Wyrm | a giant sand worm with a spiked maw | desert | leap,spikes,charge | serpent,giant",
  "bos_ai_core | Rogue AI Core | a floating AI core with rotating rings | machine | spiral,laser_sweep,shield_phase | robot,flying",
  "bos_void_eye | Void Eye | a giant floating eye with tentacles | alien | laser_sweep,ring,summon | flying,giant",
  "bos_witch_queen | Witch Queen | a tall witch queen with a crow staff | shadow | spiral,teleport_strike,summon | humanoid,caster",
  "bos_yeti_king | Yeti King | a giant yeti king with an ice crown | ice | slam,leap,rain | humanoid,giant",
  "bos_gear_spider | Gear Spider | a giant mechanical spider | machine | spikes,aimed_burst,charge | robot,insect",
  "bos_coral_serpent | Coral Serpent | a giant sea serpent covered in coral | sea | spiral,charge,wall | serpent,aquatic",
].map((l) => {
  const [id, name, subject, theme, pat, roles] = l.split("|").map((s) => s.trim());
  return { id, name, subject, theme, patterns: pat.split(","), roles: roles.split(","), slice: BOSS_SLICE.has(id) };
});
