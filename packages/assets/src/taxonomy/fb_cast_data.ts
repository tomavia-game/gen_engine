/**
 * What to draw for the casts of the new open-world areas (docs/feedback/streams/i-art.md, packages 4 and 5):
 * townsfolk, hostile kinds, bosses, vehicles and mounts. The job builders are in fb_cast.ts.
 *
 * Each area is made of biomes that already exist (no new vocabulary). Every person is a grown
 * adult in plain clothes with no logos, lettering or likeness of a real person; violence only as
 * held weapons and stances, gun wording as the modern cast's. A person's subject names "man" or
 * "woman" before any animal word and never uses the other sex's pronoun, because the resolver
 * reads the species and the sex from the name, description and tags (pipeline figure.ts).
 */

export type Area = "frontier" | "medieval" | "wasteland" | "snow" | "tropical" | "scifi" | "haunted" | "modern" | "rural" | "period";

/**
 * Biomes each area's cast is tagged with. The medieval kingdom also lays `city` districts, but
 * `city` is the old town of modern games too (MODERN_BIOMES), so medieval folk leave it out:
 * a modern old-town pedestrian must not prefer a peasant.
 */
export const AREA_BIOMES: Record<Area, string[]> = {
  frontier: ["desert", "village"],
  medieval: ["castle", "village"],
  wasteland: ["desert", "ruins", "volcano", "factory"],
  snow: ["snow", "mountain"],
  tropical: ["beach", "jungle"],
  scifi: ["space_station", "lab", "alien"],
  haunted: ["haunted", "swamp", "crypt"],
  modern: ["downtown", "suburbs", "harbor", "city"],
  rural: ["farm", "meadow", "village", "suburbs"],
  // A city of the 1920s and 1930s (study round A, issue #89): the modern city's biomes, another era.
  period: ["downtown", "harbor", "city", "suburbs"],
};

/** Plain words for each area, used in tags and descriptions. */
export const AREA_WORDS: Record<Area, string[]> = {
  frontier: ["frontier", "western", "wild west"],
  medieval: ["medieval", "kingdom", "fantasy"],
  wasteland: ["wasteland", "post apocalyptic", "scrap"],
  snow: ["snow", "winter", "cold"],
  tropical: ["tropical", "island", "archipelago"],
  scifi: ["scifi", "future", "colony"],
  haunted: ["haunted", "spooky", "gothic"],
  modern: ["modern", "city", "urban"],
  rural: ["rural", "countryside", "farm"],
  period: ["period", "1930s", "vintage"],
};

/* ------------------------------------------------------------ townsfolk */

/** id | name | subject | extra theme words. Roles: humanoid, npc, civilian, the area word, and `modern` for present-day folk. */
export const FOLK: Record<Area, string[]> = {
  frontier: [
    "saloon_keeper | Saloon Keeper | a stout adult woman saloon keeper with rosy cheeks, a long green dress with a white apron and her hair pinned in a bun | saloon,shop,merchant",
    "cattle_hand | Cattle Hand | a lean young adult man cattle hand with sun-browned skin, a battered tan cowboy hat, a red neckerchief, a denim shirt and leather chaps | ranch,cowboy",
    "prospector | Old Prospector | an old bearded man prospector with a dusty grey hat, patched brown trousers held up by braces and a pickaxe over one shoulder | miner,gold",
    "homesteader | Homesteader | a tall adult woman homesteader with dark brown skin, a faded blue calico dress, a wide straw bonnet and a basket of bread | farm,settler",
    "cantina_regular | Cantina Regular | an older woman with long grey braids, a faded red and turquoise striped poncho and a wide straw hat | cantina,desert",
    "general_trader | General Store Trader | a cheerful adult man trader with a thick moustache, a wide brown hat, a canvas apron and a wooden crate carried in both arms | shop,merchant,trader",
  ],
  medieval: [
    "peasant | Peasant | a stocky adult man peasant with a weathered face, a rough brown wool tunic, a rope belt, cloth leggings and a wooden hay fork | farm,village",
    "market_woman | Market Woman | a plump adult woman market seller with a green dress, a white linen head scarf and a wicker basket of red apples | market,merchant",
    "town_crier | Town Crier | a tall adult man town crier in a red and gold tabard and a feathered cap ringing a brass hand bell | town,herald",
    "washerwoman | Washerwoman | an older woman washerwoman with rolled sleeves, a patched grey dress, a linen cap and a wooden tub of laundry on one hip | village,laundry",
    "pilgrim | Pilgrim | a thin adult man pilgrim in a hooded brown robe with a wooden staff and a cloth satchel | travel,road",
    "stable_hand | Stable Hand | a young adult woman stable hand with light brown skin, freckles, a short brown jerkin, tall boots and a bucket of oats | stable,horse",
  ],
  wasteland: [
    "scrap_trader | Scrap Trader | a wiry adult man scrap trader with goggles pushed up on a dusty head wrap, a patched long coat hung with tin cups and gears, and a heavy backpack | trader,merchant,scrap",
    "water_seller | Water Seller | an adult woman water seller with deep brown skin, a sand-coloured hooded scarf, a cloth mask around the neck and two water cans on a shoulder yoke | trader,water",
    "settler_mechanic | Settler Mechanic | a stocky adult woman mechanic in oil-stained orange coveralls with welding goggles on the forehead and a big wrench | mechanic,garage",
    "wanderer | Wanderer | a lean adult man wanderer in a long tattered grey duster coat with a scarf over the mouth and a bedroll on the back | drifter,traveller",
    "tarp_hermit | Tarp Hermit | an elderly man with a long white beard, a patchwork poncho of faded tarps and a walking stick made from a bent pipe | hermit,elder",
    "young_settler | Young Settler | a young adult woman settler with short red hair, a padded vest of black rubber patches, fingerless gloves and a crate of tins | settler,camp",
  ],
  snow: [
    "trapper | Trapper | a wiry adult man trapper with a fur trapper hat, a thick brown coat, snowshoes strapped to the back and rabbit pelts hanging from the belt | hunter,woods",
    "parka_villager | Parka Villager | an adult woman in a grey wool parka with a white fur-lined hood, patched mittens and a brown satchel | village,winter",
    "ice_fisher | Ice Fisher | an old man ice fisher with a grey beard, a knitted cap, a thick blue sweater, a short fishing rod and a tin bucket | fishing,lake",
    "climber | Climber | a young adult woman climber in a blue parka with a fur hood, a rope coil over one shoulder and an ice axe at the belt | mountain,climbing",
    "woodcutter | Woodcutter | a broad adult woman woodcutter with dark skin, a red plaid wool coat, a fur hat and an axe resting on one shoulder | woods,logging",
    "lodge_cook | Lodge Cook | a round cheerful man with a red wool hat and a fur-trimmed vest over a white cook apron holding a steaming mug | inn,food,merchant",
  ],
  tropical: [
    "net_mender | Net Mender | an older woman with brown skin, a bright orange head wrap, a flowered wrap skirt and a fishing net over one arm | fishing,harbor",
    "boat_builder | Boat Builder | a muscular adult man boat builder with dark skin, a sleeveless white shirt, rolled linen trousers, bare feet and a wooden mallet | harbor,craft",
    "fruit_vendor | Fruit Vendor | a cheerful adult woman fruit vendor with a wide woven sun hat, a yellow sundress and a basket of mangoes and bananas | market,merchant,food",
    "island_elder | Island Elder | an elderly man with a short white beard, a straw hat, a loose blue flowered shirt and a carved walking stick | elder,village",
    "pearl_diver | Pearl Diver | a young adult woman pearl diver with tied-back black hair, a teal short-sleeved swim shirt and shorts, goggles on the forehead and a net bag of shells | diving,sea",
    "dock_porter | Dock Porter | a lanky adult man porter with a red bandana, a striped vest and a sack of coconuts over one shoulder | harbor,worker",
  ],
  scifi: [
    "colony_tech | Colony Technician | an adult woman technician with dark skin in a white and teal jumpsuit with a tool belt and a glowing tablet | colony,tech,engineer",
    "hydro_farmer | Hydroponics Farmer | an adult man farmer in a green jumpsuit and a clear visor cap holding a tray of glowing seedlings | colony,farm,greenhouse",
    "cargo_worker | Cargo Worker | a broad adult man cargo worker in grey overalls with a bulky orange lifting harness on the back and arms | colony,cargo,worker",
    "station_medic | Station Medic | an adult woman medic in a pale blue medical coat with a silver visor and a small glowing medical case | colony,medical,clinic",
    "offduty_pilot | Off-Duty Pilot | a slim adult man pilot in a navy flight jacket with silver trim and slicked hair, holding a helmet under one arm | colony,pilot,space",
    "elder_colonist | Elder Colonist | an elderly woman colonist with silver hair in a bun, a long cream coat with copper buttons and a walking cane with a small light | colony,elder",
  ],
  haunted: [
    "lamplighter | Lamplighter | a young adult woman lamplighter in a burnt-orange coat with a long hooked lamp pole and a lit lantern | night,lantern,town",
    "herbalist | Herbalist | an older woman herbalist with a hooded moss-green shawl, a basket of dried herbs and a string of garlic | herbs,merchant,village",
    "bog_fisher | Bog Fisher | a gaunt adult man with pale skin, a wide-brimmed oilskin hat, tall rubber boots and a wicker eel trap | swamp,fishing",
    "inn_host | Inn Host | a heavy adult man innkeeper with a bald head, bushy grey sideburns, a stained grey apron and a lantern | inn,merchant,tavern",
    "mourner | Mourner | an adult woman in a long black mourning dress and a veiled hat holding a bouquet of dried flowers | graveyard,church",
    "ferryman | Ferryman | a tall thin old man ferryman in a long dark coat with a punt pole and a small hanging lantern | river,swamp,boat",
  ],
  modern: [
    "rain_commuter | Rain Commuter | an adult man commuter in a dark grey hooded raincoat holding an open black umbrella and a briefcase | rain,office,commuter",
    "night_commuter | Night Commuter | an adult woman commuter with a messy bun in a beige raincoat with a folded umbrella and a shoulder bag | rain,night,commuter",
    "club_goer | Club Goer | a slim adult woman club goer in a shiny silver jacket, a neon pink scarf and bright white sneakers | nightlife,club,night",
    "night_clubber | Night Clubber | an adult man with brown skin in a glittery purple jacket, dark jeans and neon green sneakers | nightlife,club,night",
    "dock_hand | Dock Hand | a broad adult man dock hand in a yellow rain slicker and a navy wool cap carrying a coil of rope | harbor,docks,worker",
    "drifter | Drifter | a lean adult man drifter with stubble, a long grey coat, a knit cap and a worn backpack | street,traveller",
  ],
  rural: [
    "farmhand | Farmhand | a sunburnt adult man farmhand with a straw hat, a faded blue work shirt, canvas trousers and dusty boots carrying a pitchfork | farm,worker",
    "ranch_hand | Ranch Hand | a cheerful young adult woman ranch hand with a straw hat, patched denim overalls and work gloves carrying a hay bale | farm,ranch",
  ],
  // Study round A (#89, #55): a 1930s harbour town had only present-day people to draw from.
  period: [
    "flat_cap_docker | Dockside Worker | a broad adult man dock worker of the 1930s in a grey flat cap, a collarless shirt with rolled sleeves, braces and heavy boots, a coil of rope over one shoulder | dock,harbor,worker,noir",
    "cloche_shopper | Woman in a Cloche Hat | an adult woman of the 1930s in a plum cloche hat and a long belted grey coat with a fur collar, carrying a small handbag | city,shopper,noir",
    "fedora_clerk | Clerk in a Fedora | a thin adult man of the 1930s in a brown fedora, a long tan overcoat and round glasses, a folded newspaper under one arm | city,office,noir",
    "news_seller | Newspaper Seller | a stout adult man newspaper seller of the 1930s in a tweed cap and a canvas apron with a bundle of papers under one arm | city,merchant,street,noir",
    "lounge_singer | Lounge Singer | an adult woman lounge singer of the 1930s with dark skin, finger-waved black hair and a long emerald evening dress with long gloves | club,music,noir",
    "cannery_worker | Cannery Worker | an adult woman cannery worker of the 1930s in a red headscarf, a long rubber apron and boots, carrying a wooden crate of fish | harbor,worker,fish,noir",
  ],
};

/* ------------------------------------------------------------ hostile kinds */

/**
 * id | name | subject | archetypes | roles [| biomes, when not the area's]. People carry `humanoid`, beasts `quadruped` or
 * `animal`, machines `robot`; flyers carry `flying` (and get the flyer pose set).
 */
export const FOES: Record<Area, string[]> = {
  frontier: [
    "outlaw_gunslinger | Outlaw Gunslinger | an adult outlaw in a black hat, a tan vest and a red scarf over the mouth aiming a revolver | shooter | humanoid,outlaw,bandit,criminal,gun,western",
    "bandit_sharpshooter | Bandit Sharpshooter | an adult bandit sharpshooter in a grey poncho and a flat brown hat holding a long rifle | sniper,shooter | humanoid,outlaw,bandit,criminal,gun,western",
    "bandit_brawler | Bandit Brawler | a big burly adult bandit with a thick black beard, a torn leather vest and rolled sleeves swinging a wooden club | brute,chaser | humanoid,outlaw,bandit,criminal,western",
    "coyote | Coyote | a lean tawny desert coyote with big pointed ears and a bushy black-tipped tail | chaser,swarm | quadruped,animal,canine,desert",
    "rattlesnake | Giant Rattlesnake | a big tan and brown diamond-backed rattlesnake coiled to strike with its rattle raised | ambusher,charger | serpent,animal,desert",
  ],
  medieval: [
    "rogue_guard | Rogue Guard | an adult rogue guard in a dented steel helmet and a stained red tabard behind a round wooden shield holding a spear | shielded,guard | humanoid,guard,soldier,knight",
    "highway_robber | Highway Robber | an adult highway robber in a dark green hood and a brown leather jerkin swinging a short wooden club | chaser,charger | humanoid,bandit,outlaw,criminal",
    "poacher_archer | Poacher Archer | an adult poacher in a mossy green hooded cloak drawing a longbow | sniper,shooter | humanoid,bandit,archer,bow",
    "chainmail_brute | Chainmail Brute | a huge adult mercenary in heavy chainmail and a bucket helmet swinging a spiked mace | brute,charger | humanoid,soldier,mercenary,armoured",
    "war_hound | War Hound | a big brindle war hound in a spiked leather collar and a padded red cloth coat | chaser,charger | quadruped,animal,canine,dog",
  ],
  wasteland: [
    "scrap_gunner | Scrap Gunner | an adult wasteland raider with a short mohawk, spiked shoulder pads and a scrap-metal chest plate holding a rusty rifle | shooter | humanoid,raider,bandit,gun,scrap",
    "masked_bruiser | Masked Bruiser | a huge adult wasteland brute in a welding mask and a black rubber apron swinging a sledgehammer | brute,charger | humanoid,raider,bandit,scrap",
    "car_door_shield | Scavenger Shield | an adult scavenger in goggles and a hood behind a big shield made from a dented car door | shielded,guard | humanoid,raider,scavenger,scrap",
    "rust_drone | Rust Drone | a rusty grey round scrap drone with one red lens, short stubby rotors and dangling wires | flyer,shooter | robot,flying,machine,scrap",
    "mutant_hound | Mutant Hound | a hairless grey mutant hound with patchy blotched skin, a spiked scrap collar and glowing green eyes | chaser,charger | quadruped,animal,canine,mutant",
  ],
  snow: [
    "snow_wolf | Snow Wolf | a large white snow wolf with frost-crusted fur, pale blue eyes and icicles in its thick ruff | chaser,charger | quadruped,animal,wolf,canine,ice",
    "ice_ogre | Ice Ogre | a hulking blue-grey ice ogre with slabs of blue ice armour on rocky shoulders and a frozen log club | brute,guard | humanoid,giant,ice,troll",
    "mountain_bandit | Mountain Bandit | an adult mountain bandit in a white fur cloak and a grey fur hood swinging an iron hatchet | chaser,charger | humanoid,bandit,outlaw,criminal",
    "bandit_bowman | Bandit Bowman | an adult bandit in a grey fur coat and a scarf mask holding a short bow | shooter,sniper | humanoid,bandit,archer,bow",
    "frozen_sailor | Frozen Sailor | a frozen sailor with frosted blue-white skin, an icy navy coat and a frost-covered beard dragging a heavy anchor chain | walker,guard | undead,humanoid,ice,frozen",
  ],
  tropical: [
    "pirate_cutlass | Pirate Swordsman | an adult pirate in a red bandana, a striped shirt and a torn blue sash swinging a curved cutlass | chaser,charger | humanoid,pirate,bandit,sea",
    "pirate_gunner | Pirate Gunner | an adult pirate in a black tricorn hat and a long dark red coat aiming a flintlock pistol | shooter | humanoid,pirate,bandit,gun,sea",
    "pirate_bosun | Pirate Bosun | a huge bald pirate bosun with bare muscled arms and a leather vest swinging a giant iron anchor | brute | humanoid,pirate,bandit,sea",
    "barnacle_crab | Barnacle Crab | a big crab with a barnacled grey-green shell, mossy raised claws and stalk eyes | shielded,walker | animal,crab,shellfish,sea",
    "jungle_panther | Jungle Panther | a sleek black jungle panther with yellow eyes crouched low to pounce | ambusher,charger | quadruped,animal,cat,jungle",
  ],
  scifi: [
    "security_trooper | Security Trooper | an adult colony security trooper in teal and grey padded armour and an orange visor helmet holding a blaster rifle | shooter,guard | humanoid,security,soldier,gun,armoured",
    "shield_trooper | Shield Trooper | an adult colony security trooper in grey armour behind a tall glowing blue energy shield holding a stun baton | shielded,guard | humanoid,security,soldier,armoured",
    "security_drone | Security Drone | a boxy orange security drone with a glowing cyan lens, a bright searchlight and two small side thrusters | flyer,sniper | robot,flying,machine,security",
    "spitter_lizard | Spitter Lizard | a six-legged purple alien lizard with a frilled neck and a glowing green throat sac | lobber,shooter | alien,animal,lizard,creature",
    "loader_robot | Rogue Loader | a hulking yellow cargo loader robot with big clamp arms and black and yellow hazard stripes | brute,charger | robot,machine,giant,construct",
  ],
  haunted: [
    "scarecrow | Scarecrow | a tall ragged scarecrow with a burlap sack face with stitched eyes, a straw-stuffed coat and a rusty sickle | chaser,ambusher | construct,humanoid,straw,farm",
    "bog_thing | Bog Thing | a hunched bog creature of dripping black mud and reeds with glowing yellow eyes | brute,walker | swamp,creature,mud,plant",
    "lantern_cultist | Lantern Cultist | an adult cultist in a hooded dark red robe holding a lantern that burns with green fire | lobber,healer | humanoid,cultist,caster",
    "red_eyed_raven | Red-Eyed Raven | a big black raven with ragged feathers and glowing red eyes | flyer,swarm | flying,bird,raven,night",
    "ghoul | Ghoul | a pale bony ghoul with long claws, grave dirt and torn burial rags, crouched low | ambusher,chaser | undead,humanoid,ghoul,grave",
  ],
  modern: [
    "bodyguard | Bodyguard | a tall adult bodyguard in a charcoal suit, dark glasses and an earpiece holding a steel baton | guard,brute | humanoid,gang,criminal,security,suit",
    "street_thug | Street Thug | a young adult street thug in a red bomber jacket and a black face mask swinging a wooden bat | chaser,charger | humanoid,gang,criminal,street",
    "heavy_thug | Heavy Thug | a huge bald adult thug in a black tank top with tattooed arms and brass knuckles | brute,chaser | humanoid,gang,criminal,street",
  ],
  rural: [
    "grey_wolf | Grey Wolf | a big grey timber wolf with a thick ruff, bared teeth and amber eyes | chaser,charger,swarm | quadruped,animal,wolf,canine,forest | forest,meadow,mountain,farm,autumn_woods,village",
    "black_bear | Black Bear | a big black bear rearing up on its hind legs with long claws and a pale brown snout | brute,charger | quadruped,animal,bear,forest | forest,mountain,autumn_woods,farm,meadow",
  ],
  // Study round A (#55): "1930s patrolman" was a kobold miner and a pinstriped gunman a modern officer.
  period: [
    "beat_patrolman | Beat Patrolman | an adult man police patrolman of the 1930s in a dark blue double-breasted tunic with brass buttons and a peaked cap, holding a wooden truncheon | guard,chaser | humanoid,police,law,officer,noir",
    "plainclothes_detective | Plainclothes Detective | an adult man police detective of the 1930s in a rumpled tan trench coat and a grey fedora aiming a revolver | shooter | humanoid,police,law,detective,gun,noir",
    "pinstripe_gunman | Pinstripe Gunman | an adult man gangster of the 1930s in a dark pinstripe suit, a black fedora and a red tie aiming a revolver | shooter | humanoid,gang,gangster,criminal,gun,noir",
    "gang_bruiser | Gang Bruiser | a huge adult man gangster bruiser of the 1930s in a waistcoat with rolled shirt sleeves and a flat cap, brass knuckles on both fists | brute,charger | humanoid,gang,gangster,criminal,noir",
    "bootleg_runner | Bootleg Runner | a wiry adult man bootlegger of the 1930s in a newsboy cap, braces and a scarf, with a glass bottle raised to throw | lobber | humanoid,gang,gangster,criminal,smuggler,noir",
  ],
};

/* ------------------------------------------------------------ bosses */

/** id | name | subject | area | patterns | roles. Beasts carry `giant`; people do not (pipeline slots.ts prefers `giant` only for big bosses). */
export const BOSSES: string[] = [
  "bandit_king | Bandit King | a hulking adult man bandit chief with a grey beard, a long red duster coat, crossed belts and a revolver in each hand | frontier | aimed_burst,fan,charge | humanoid,outlaw,bandit,gun,western",
  "thunder_buffalo | Thunder Buffalo | a giant shaggy brown buffalo with huge curled horns and crackling blue sparks in its mane | frontier | charge,slam,enrage | animal,quadruped,giant,beast",
  "usurper_king | Usurper King | a tall adult man usurper king in a dark red fur-trimmed robe over chainmail with a spiked iron crown and a great flail | medieval | sweep_melee,slam,summon | humanoid,royal,king,knight",
  "castle_griffin | Castle Griffin | a giant griffin with an eagle head, golden brown feathers, a lion body and broad wings | medieval | charge,leap,fan | flying,giant,beast,bird",
  "scrap_queen | Scrap Queen | a tall adult woman raider queen in a horned scrap-metal helmet and a long coat of riveted rusty plates holding a harpoon launcher | wasteland | aimed_burst,bomb_lob,summon | humanoid,raider,queen,scrap",
  "junk_colossus | Junk Colossus | a giant walking robot welded from car parts and oil drums with a crane arm and one glowing red eye | wasteland | slam,laser_sweep,charge | robot,construct,giant,scrap",
  "wolf_matriarch | Pale Wolf Matriarch | a giant white wolf with a thick frosted mane, glowing ice-blue eyes and icicles along its back | snow | leap,charge,summon | animal,quadruped,giant,wolf,ice",
  "frost_bandit_chief | Frost Bandit Chief | a broad adult man bandit chief in a bear-fur cloak and an iron helmet holding a great axe | snow | slam,sweep_melee,summon | humanoid,bandit,outlaw,chief",
  "pirate_queen | Pirate Queen | a tall older woman pirate captain with a grey braid, a long red captain coat and a feathered tricorn hat holding a cutlass | tropical | dash_combo,sweep_melee,summon | humanoid,pirate,captain,sea",
  "bell_crab | Bell Crab | a giant crab wearing a rusted ship's bell as its shell, with a crown of shells and huge barnacled claws | tropical | slam,spikes,shield_phase | animal,crab,giant,sea",
  "overseer | Station Overseer | an adult man overseer in a long white and gold coat inside a hovering glass control pod with two robotic arms | scifi | laser_sweep,summon,shield_phase | humanoid,robot,corporate,flying",
  "spine_crawler | Spine Crawler | a giant six-legged alien beast with a purple armoured back of crystal spines and glowing green eyes | scifi | charge,spikes,leap | alien,giant,beast,creature",
  "scarecrow_king | Scarecrow King | a towering scarecrow with a carved pumpkin head with glowing orange eyes, a tattered black coat and a long scythe | haunted | sweep_melee,summon,teleport_strike | construct,giant,straw,farm",
  "bog_behemoth | Bog Behemoth | a giant hulking mound of black mud and reeds with lily pads, dripping roots and two glowing yellow eyes | haunted | slam,bomb_lob,summon | swamp,giant,plant,creature",
  "white_suit_boss | White Suit Boss | a heavy older man crime boss in a white three-piece suit, a black hat and gold rings with a silver-topped cane | modern | aimed_burst,summon,fan | humanoid,gang,criminal,suit",
  "police_captain | Police Captain | a tall adult man police captain with greying hair, a long black coat over a white dress shirt and a peaked cap holding a pistol | modern | summon,aimed_burst,charge | humanoid,law,police,gun",
  "woman_outlaw | Woman Outlaw | a tall adult woman outlaw in a long black coat, a crimson scarf and a flat black hat aiming a revolver | modern | aimed_burst,dash_combo,fan | humanoid,outlaw,criminal,gun,frontier",
  "arms_broker | Arms Broker | a tall gaunt older man arms broker with slick grey hair, a long charcoal coat and silver cufflinks carrying a metal briefcase | modern | bomb_lob,aimed_burst,summon | humanoid,gang,criminal,dealer",
  "harbour_chief | Harbour Chief | a tall adult woman harbour authority chief in a long grey coat with brass buttons and a peaked cap holding a heavy signal lantern | modern | summon,wall,aimed_burst | humanoid,law,harbor,official",
  "detective_boss | Crooked Detective | a tall smiling adult man detective in a rumpled tan trench coat and a brown hat holding a pistol | modern | aimed_burst,dash_combo,teleport_strike | humanoid,law,detective,gun",
];

/* ------------------------------------------------------------ vehicles and mounts */

/** id | name | prompt subject | VEHICLE_KINDS role | theme words. Generic shapes only: no make, badge or lettering. */
export const RIDES: string[] = [
  "rust_pickup | Rust Pickup | worn old pickup truck with faded rust-orange paint, dented panels, a cracked windscreen, an open bed with a spare tyre and big dusty wheels | car | rural,frontier,wasteland,truck,civilian,worn",
  "fuel_tanker | Fuel Tanker | fuel tanker truck with a yellow cab and a long round polished steel tank with a side ladder and hoses, no lettering | heavy | modern,rural,truck,tanker,cargo",
  "tow_truck | Tow Truck | tow truck with a white and red cab, an orange roof light bar and a crane boom with a hook and chain at the back | heavy | modern,city,truck,utility,tow",
  "tractor | Farm Tractor | farm tractor with green paint, huge ridged rear wheels, small front wheels, an open seat under a little canopy and a tall exhaust stack | heavy | rural,farm,tractor,civilian",
  "motor_launch | Motor Launch | open wooden motor launch boat with a grey hull, rope fenders along the sides, a small windscreen and an outboard motor | boat | modern,harbor,water,launch",
  "patched_skiff | Patched Skiff | small yellow wooden skiff with a short mast, one patched cream sail and a fishing net in the bottom | boat | rustic,water,fishing,tropical,small",
  "plank_raft | Plank Raft | flat raft of lashed logs and planks with a rope rail, a small lantern on a post and a long steering oar | boat | rustic,water,raft,survival,tropical",
  "reed_punt | Reed Punt | narrow flat-bottomed punt boat made of bundled green reeds with a long wooden pole lying in it | boat | haunted,swamp,rustic,water",
  "outrigger | Outrigger Canoe | long carved wooden outrigger canoe with a side float on two poles and a small woven palm-leaf sail | boat | tropical,island,water,canoe",
  "trawler | Fishing Trawler | fishing trawler boat with a red hull, a white wheelhouse, a tall net boom and orange floats | boat | modern,harbor,fishing,water",
  "hay_cart | Hay Cart | two-wheel wooden cart piled with golden hay, with big spoked wooden wheels, pulled by one small brown donkey in harness, no driver | cart | rural,farm,medieval,frontier,cargo",
  "rickshaw | Rickshaw | hand-pulled rickshaw with two tall thin wheels, a red cushioned seat under a folding black hood and two long pulling poles at the front, no puller | cart | city,tropical,civilian,taxi",
  "stagecoach | Stagecoach | enclosed wooden stagecoach with a dark red body, yellow wheels and luggage on the roof, pulled by two brown horses in harness, no driver | cart | frontier,western,passenger,horse",
  "shaggy_pony | Shaggy Pony | small stocky black pony with a long shaggy mane, a torn red saddle blanket and a worn leather saddle, no rider | mount | frontier,rural,medieval,wasteland,horse,pony",
  "war_horse | Black War Horse | tall powerful black war horse with a flowing mane, feathered hooves and a black leather saddle with silver studs, no rider | mount | medieval,frontier,horse,fantasy",
  "knight_horse | Armoured Horse | white horse in steel barding plates over a blue and white chequered cloth caparison with a saddle, no rider | mount | medieval,horse,knight,armoured,fantasy",
  "riding_camel | Riding Camel | one-humped riding camel with a striped red and orange blanket, a saddle and tassels on the bridle, no rider | mount | frontier,wasteland,desert,camel",
  "pack_mule | Pack Mule | grey-brown pack mule with long ears carrying saddlebags, a bedroll and a cooking pot, no rider | mount | frontier,rural,medieval,mule,cargo",
  "dog_sled | Dog Sled | wooden dog sled with a blue canvas cargo bag, pulled by a team of four grey and white sled dogs in harness, no driver | cart | snow,sled,dogs,cargo",
  "snowmobile | Snowmobile | snowmobile with a bright red body, a small windscreen, two front skis and a rubber track at the back, no rider | bike | snow,modern,fast,winter",
  "dune_buggy | Dune Buggy | low sand-yellow dune buggy with an open roll cage, big knobbly tyres, a spare wheel and patched scrap panels | fast_car | wasteland,desert,offroad,fast",
  "war_rig | War Rig | heavy armoured wasteland truck with rusty welded plates, a spiked front ram, barred windows and huge tyres | heavy | wasteland,armoured,truck,raider",
  "scrap_bike | Scrap Bike | rough scrap motorbike welded from rusty parts with a big round headlight, knobbly tyres and a tattered seat, no rider | bike | wasteland,offroad,raider",
  "hover_truck | Hover Truck | boxy hover cargo truck with no wheels, white and orange panels, an open cargo bed and four glowing cyan thruster pads underneath | hover | scifi,future,cargo,colony",
  "colony_crawler | Colony Crawler | big six-wheeled colony crawler rover with a white pressurised cab with round windows, orange side panels, a dish antenna and a work light | heavy | scifi,colony,space,rover",
  "riding_bird | Riding Bird | giant flightless riding bird with long strong legs, fluffy tan and white feathers, a short hooked beak, a saddle and reins, no rider | mount | fantasy,tropical,bird,exotic",
  // Study round A (#58, #87, #89): sky-goats drawn as horses, a sail skimmer as a hover-bike, a 1930s town with present-day cars.
  "riding_goat | Riding Goat | large white mountain goat with long curved horns, a shaggy coat, a small leather saddle and a woven blue saddle blanket, no rider | mount | fantasy,animal,goat,sky,mountain",
  "brown_riding_goat | Brown Riding Goat | large brown and cream riding goat with ridged horns, a rope bridle and a patched red saddle, no rider | mount | fantasy,animal,goat,mountain,rural",
  "sail_skimmer | Sail Skimmer | small hovering skiff with no wheels, a wooden boat hull, one tall cream triangular sail and two glowing blue lift pads underneath | hover | fantasy,sky,sail,skiff,boat",
  "racing_hover_bike | Racing Hover Bike | long low racing hover bike with no wheels, a red and white fairing, a small windscreen and one glowing orange thruster at the back, no rider | hover | scifi,future,fast,racing,bike",
  "vintage_sedan | Vintage Sedan | 1930s four-door saloon car with a long bonnet, round separate headlamps, running boards, a spare wheel on the back and dark green paint | car | period,vintage,civilian,noir",
  "vintage_coupe | Vintage Coupe | 1930s two-door coupe with a long bonnet, swooping mudguards, round headlamps, whitewall tyres and deep red paint | fast_car | period,vintage,fast,noir",
  "vintage_police_sedan | Vintage Police Sedan | 1930s police saloon car painted black with white doors, round headlamps, running boards and one round red lamp on the roof | car | period,vintage,police,law,siren,noir",
  "vintage_delivery_truck | Vintage Delivery Truck | 1930s flatbed delivery lorry with a boxy dark blue cab, round headlamps, wooden stake sides and a load of wooden barrels | heavy | period,vintage,truck,cargo,noir",
  "vintage_taxi | Vintage Taxi | 1930s taxi cab with a tall boxy body, running boards, round headlamps, yellow paint with a black roof and a small roof lamp | car | period,vintage,taxi,civilian,noir",
  "vintage_motorcycle | Vintage Motorcycle | 1930s motorcycle with a teardrop black fuel tank, a sprung leather saddle, a big round headlamp and leather saddlebags, no rider | bike | period,vintage,noir",
  "cabin_launch | Cabin Launch | 1930s wooden harbour launch with a varnished brown hull, a small white cabin with round portholes and a brass lamp on the bow | boat | period,vintage,harbor,water,launch,noir",
  // Round B of the study: a street-racing game, a highway patrol, a station's security, a port city's ferry.
  "rally_car | Rally Car | compact rally car with wide wheel arches, a roof scoop, a rear wing, mud flaps and a white body with one blue stripe, no lettering | fast_car | modern,racing,fast,rally",
  "hot_rod | Hot Rod | open-engine hot rod with a chopped black body painted with orange flames, big rear wheels and chrome exhaust pipes | fast_car | modern,racing,fast,retro",
  "street_racer | Street Racer | low tuned street racing coupe with a wide body kit, a tall rear wing, a bonnet vent and bright lime green paint, no lettering | fast_car | modern,racing,fast,tuned",
  "supercar | Supercar | low wedge-shaped sports car of an invented make with plain round headlights, a plain strip tail light, a smooth flat rear deck, one oval side intake and bright yellow paint | fast_car | modern,racing,fast,exotic",
  "highway_patrol_car | Highway Patrol Car | low fast police pursuit coupe painted black and white with a slim red and blue light bar on the roof and a push bumper, no lettering | fast_car | modern,police,law,siren,pursuit",
  "security_hover_cruiser | Security Hover Cruiser | armoured hover patrol car with no wheels, a dark navy and white body, a red and blue light bar and glowing cyan lift pads underneath, no lettering | hover | scifi,future,police,law,siren",
  "harbour_ferry | Harbour Ferry | small flat car ferry boat with a white wheelhouse at one side, a red hull, a ramp at the bow and a single funnel | boat | modern,harbor,water,ferry",
  // Round B's job records (2026-12-14): kinds several games asked for and the library drew as something else.
  "riding_reindeer | Riding Reindeer | grey-brown reindeer with wide branching antlers, a white chest and a simple red woven saddle blanket, no rider | mount | snow,deer,reindeer,mountain",
  "cargo_barge | Cargo Barge | long flat rusty cargo barge with a small wheelhouse at the stern, stacked wooden crates on its deck and rope fenders | boat | modern,harbor,water,barge,cargo",
  "vintage_coupe | Vintage Coupe | 1930s two-door coupe with a long bonnet, round separate headlamps, running boards, a sloping back and rust-brown paint | car | period,vintage,civilian,noir",
  // #146: a ring station's cab, cargo hauler and patrol car were the modern city's (wheeled kinds had no future art).
  "pod_cab | Pod Cab | rounded futuristic wheeled taxi pod with a bubble canopy, yellow panels, a glowing fare light on the roof and small covered wheels, no lettering | car | scifi,future,taxi,civilian",
  "cargo_pod_hauler | Cargo Pod Hauler | boxy futuristic wheeled cargo hauler with a grey cab, a flat bed of sealed white containers and amber warning lights, no lettering | heavy | scifi,future,cargo",
  "patrol_pod_cruiser | Patrol Pod Cruiser | sleek futuristic wheeled patrol car with a white and navy body, a blue light bar on the roof and visor-tinted glass, no lettering | fast_car | scifi,future,police,law,siren",
];
