/**
 * Point-of-interest set pieces for open worlds outside the modern city, and the modern city's
 * gaps (docs/feedback/streams/i-art.md, package 2). Drawn two per image like `POIS` in openworld.ts.
 *
 * Each piece names its POI kinds and the biomes it belongs to: `openNeeds` looks a set piece up by
 * roles `poi` + kind in the district's biome first, so the biome list decides which districts get it.
 * Themes map onto existing biomes only (no new vocabulary): medieval = castle + village, frontier =
 * desert (+ farm), wasteland = desert + ruins + volcano, snowbound = snow + mountain, tropical =
 * beach + jungle, far future = space_station + lab + alien, haunted = haunted + swamp + crypt.
 * Medieval pieces stay off `city` on purpose: every `city` district in the audit is a modern old town.
 */

/** [name: description, POI kinds and extra roles, biomes (comma separated), tiles when not 5]. */
export type Piece = [entry: string, roles: string, biomes: string, tiles?: number];

export interface PoiTheme {
  theme: string;
  pieces: Piece[];
}

const MODERN: Piece[] = [
  // Most asked-for modern gaps first (audit: safehouse in city, dock in harbor, station in downtown).
  ["brick row house: a narrow terraced red brick house with steps up to a green front door and a basement stair behind railings", "safehouse,home", "city,downtown"],
  ["warehouse loft: a converted brick warehouse loft with a steel door, tall factory windows and an outside iron stair", "safehouse,home,industrial", "harbor,factory,downtown"],
  ["precinct house: a wide concrete police precinct with blue lamps either side of the steps and a row of square windows", "station,law,police", "downtown,city"],
  ["boat quay: a concrete quay edge with iron bollards, a small motor boat moored and a slipway ramp", "dock,harbor", "harbor"],
  ["body shop: a two-bay repair garage with roll-up doors, stacked tyres and a car lift inside", "garage,shop", "city,downtown,suburbs"],
  ["boatyard shed: a tall corrugated boatyard shed with a boat on a cradle and a winch", "garage,workshop,harbor", "harbor"],
  ["gun shop: a small shop with a shuttered front, barred windows and a round target sign over the door", "armory,shop", "city,downtown,suburbs"],
  ["surplus store: a corrugated metal shed with camouflage netting over the door and olive crates stacked outside", "armory,shop,industrial", "harbor,factory"],
  ["start gantry: a race start gantry of steel scaffolding with a row of round start lights over a chequered painted grid", "race_start,race", "harbor,downtown,factory"],
  ["corner bar: a dark green painted corner bar with a warm lit window and a lamp over the door", "hangout,bar", "city,downtown"],
  ["nightclub: a black-fronted nightclub with a glowing purple neon strip over the door and a short velvet rope", "hangout,club", "downtown,city"],
  ["sidewalk cafe: a small cafe with a striped awning, two round outdoor tables and potted plants", "hangout,shop,food", "city,suburbs,downtown"],
  ["dockside tavern: a weathered harbor tavern in an old boathouse with coiled ropes and lanterns by the door", "hangout,bar,harbor", "harbor"],
  ["corner store: a corner convenience store with big lit windows, crates of fruit outside and a plain awning", "shop,food", "suburbs,city,downtown"],
  ["market stall row: a row of three covered market stalls with coloured canvas tops and crates of produce", "shop,market", "city,harbor", 4],
  ["taxi rank: a covered taxi stand shelter with a bench and a yellow striped kerb bay", "job,taxi", "downtown,city", 4],
  ["courier depot: a small parcel depot with a roll-up door, stacked cardboard boxes and a loading bay", "job,courier", "city,downtown,suburbs,factory"],
  ["dockmaster hut: a small dockmaster's hut with a window hatch, a cargo board and stacked wooden crates", "job,dock,harbor", "harbor"],
  ["office tower entrance: the ground floor of a tall glass office tower with a revolving door under a steel canopy", "tower,office", "downtown"],
  ["radio tower: a red and white lattice radio mast standing on a small concrete hut in a fenced yard", "tower,radio", "downtown,harbor,factory,suburbs"],
  ["apartment block: a three-storey brick apartment block with boarded ground windows and a blank board on a post", "property,residential", "city,downtown"],
  ["warehouse lot: a fenced lot with a small brick warehouse, a loading dock and a blank board on the fence", "property,warehouse,industrial", "harbor,factory"],
  ["suburban house: a pale blue clapboard house with a porch, a picket fence and a small lawn", "home,safehouse,property", "suburbs"],
  ["derelict factory: a burnt-out factory shell with broken windows, a caved roof and a rusted chimney", "ruin,industrial", "factory,harbor"],
  ["mansion gate: tall black iron gates between stone pillars topped with lamps, a grand mansion roof behind", "lair,gate,mansion", "suburbs,downtown"],
  ["penthouse tower door: the gold-trimmed entrance of a sleek black skyscraper under a long canopy", "lair,tower", "downtown"],
  ["bronze statue: a bronze statue of a rider on horseback on a tall stone plinth", "landmark,statue", "city,downtown"],
  ["plaza fountain: a round stone plaza fountain with three tiers of spraying water", "landmark,fountain", "city,downtown,suburbs"],
  ["hospital wing: a white hospital wing with a covered ambulance bay, glass doors and a green cross sign", "clinic,hospital", "downtown,city,suburbs"],
  ["fishing jetty: a short wooden jetty with railings, a bench, a bait bucket and rod holders", "fishing,jetty", "harbor,suburbs,city"],
  ["subway entrance: a city subway entrance with stairs going down under a green iron arch and a lamp", "cave,subway,underground", "downtown,city", 4],
  ["maker garage: a garage workshop with its roll-up door open on a workbench, a tool wall and a welding cart", "workshop", "suburbs,city,factory"],
];

const MEDIEVAL: Piece[] = [
  ["timber inn: a two-storey timber-framed inn with a hanging blank sign, a lantern by the door and barrels outside", "hangout,inn", "village,castle"],
  ["village smithy: an open-fronted stone smithy with an anvil, a glowing forge and racks of swords and shields", "armory,workshop,smithy", "village,castle"],
  ["market stall: a wooden market stall with a striped canvas roof and baskets of bread and apples", "shop,market", "village,castle", 4],
  ["half-timbered shop: a narrow half-timbered shop with a bay window of pots, cloth bolts and candles", "shop", "castle,village"],
  ["guard barracks: a grey stone guardhouse with a banner over an arched door and spears in a rack", "station,guard", "castle,village"],
  ["healer's hut: a round wattle hut with drying herbs over the door and a mortar on a bench", "clinic,healer", "village,meadow,forest"],
  ["stable: a timber stable with three stall doors, hay bales and a water trough", "garage,stable,mount", "village,castle,farm"],
  ["keep tower: a square stone keep tower with battlements and narrow windows", "tower,keep", "castle"],
  ["wizard tower: a crooked round stone tower with a pointed blue roof and a glowing top window", "tower,landmark,magic", "castle,village"],
  ["castle gatehouse: a great castle gatehouse with twin round towers, a raised portcullis and a drawbridge", "lair,gate", "castle"],
  ["thatched cottage: a thatched stone cottage with a round wooden door, flower boxes and a smoking chimney", "home,safehouse", "village,meadow,farm"],
  ["manor house: a stone manor house behind a walled yard with a wooden gate", "property,manor", "village,castle"],
  ["town well: a stone well with a little shingled roof, a bucket and a rope winch", "landmark,well", "village,castle", 3],
  ["village notice board: a wooden notice board under a small shingled roof with pinned blank parchment slips", "job,board", "village,castle", 3],
  ["jousting list: a jousting list start with a striped pavilion tent and a wooden barrier hung with pennants", "race_start,joust,race", "castle,meadow"],
  ["river wharf: a stone and timber river wharf with a moored rowing boat, a rope winch and a fishing net drying", "dock,fishing,wharf", "village,castle"],
  ["water mill: a timber water mill with a turning wooden wheel beside a stream", "workshop,mill", "village,farm"],
  ["ruined chapel: a roofless ruined stone chapel with a tall arched window and ivy", "ruin,chapel", "village,castle,meadow"],
  ["cellar stair: a barred stone stairway going down into old castle cellars under a mossy arch", "cave,dungeon", "castle,village", 4],
  ["knights' pavilions: a camp of striped knights' pavilion tents with pennants around a fire", "camp", "castle,meadow"],
];

const FRONTIER: Piece[] = [
  ["saloon: a two-storey wooden saloon with swinging half doors and a railed balcony", "hangout,saloon", "desert"],
  ["general store: a false-front general store with a shaded porch, barrels and sacks of flour", "shop", "desert,farm"],
  ["sheriff's office: a brick sheriff's office with barred windows and a star-shaped emblem over the door", "station,law,sheriff", "desert"],
  ["gunsmith: a narrow false-front shop with shuttered windows and a round target sign", "armory,shop", "desert"],
  ["livery stable: a big barn-like livery stable with an open door, a farrier's anvil, a corral and hay", "garage,stable,mount,workshop", "desert,farm"],
  ["doctor's office: a white clapboard doctor's office with a lamp and a bench on the porch", "clinic,doctor", "desert,farm"],
  ["timber water tower: a wooden water tank on tall timber legs with a hanging spout", "tower", "desert,farm"],
  ["mine entrance: a timbered mine entrance in a rocky hill with ore cart rails running out", "cave,mine", "desert,mountain"],
  ["ranch house: a low ranch house with a long porch, a rocking chair and a windmill pump behind", "home,safehouse,ranch", "desert,farm"],
  ["adobe house: an adobe house with a small walled yard and a blank board by the gate", "property,adobe", "desert"],
  ["outlaw hideout: a rock-walled shack wedged in a canyon with a lookout ladder", "lair,hideout", "desert,mountain"],
  ["wanted board: a wooden board of pinned posters showing only faces under a little roof", "job,bounty,board", "desert", 3],
  ["stagecoach station: a small stagecoach station with a hitching rail and a water trough", "job,courier", "desert,farm"],
  ["train depot: a small wooden train depot with a platform and a tall water spout", "landmark,depot,rail", "desert,farm"],
  ["wagon camp: covered wagons drawn up in a ring around a campfire", "camp,wagon", "desert,meadow"],
  ["mission ruin: a crumbling adobe mission with a broken bell tower", "ruin,mission", "desert"],
  ["rodeo gate: a rodeo arena gate of wooden fence rails with pennant flags", "race_start,rodeo,race", "desert,farm"],
  ["river landing: a wooden river landing with a flat ferry raft and a fishing pole rest", "dock,fishing,ferry", "desert,farm"],
];

const WILDS: Piece[] = [
  // Mountain districts are the most common open-world district (audit: tower 19, cave 15, ruin 8, workshop 6).
  ["stone beacon tower: a round stone signal tower with a beacon brazier glowing on top", "tower,beacon", "mountain"],
  ["timber lookout: a tall timber lookout tower with a ladder and a roofed platform", "tower,lookout", "forest,autumn_woods,swamp,meadow"],
  ["granite cave mouth: a wide cave mouth in a grey granite cliff with boulders around it", "cave", "mountain,cave"],
  ["crystal cave mouth: a cave mouth ringed with glowing violet crystals", "cave,crystal", "crystal_cave,cave"],
  ["basalt cave mouth: a cave mouth in black basalt rock with a warm orange glow inside", "cave,lava", "volcano"],
  ["ridge fort ruin: a ruined stone fort with a broken wall and a fallen gate on a rocky ridge", "ruin,fort", "mountain"],
  ["mossy arch ruin: a broken mossy stone archway with fallen columns", "ruin", "forest,meadow,autumn_woods"],
  ["jungle temple ruin: a vine-choked stepped stone ruin with a dark doorway", "ruin,temple", "jungle"],
  ["sunken ruin: a sunken stone ruin tilting in the marsh with mossy pillars", "ruin", "swamp"],
  ["miner's tool hut: a miner's tool hut with a grindstone, a workbench and an ore cart", "workshop,mine", "mountain,cave"],
  ["stone forge: an open stone forge with a bellows, an anvil and glowing coals under a shingled roof", "workshop,forge", "forest,mountain,volcano"],
  ["survivor hut: a small hut of logs and bark with a moss roof and a hide door", "home,safehouse,survival", "forest,autumn_woods,meadow,jungle"],
  ["drystone hut: a low drystone hut with a turf roof and a wooden door", "home,safehouse", "mountain,meadow"],
  ["swamp stilt hut: a reed hut on stilts over murky water with a ladder and a lantern", "home,safehouse", "swamp"],
  ["lean-to camp: a lean-to of branches over a bedroll beside a stone fire ring", "camp", "forest,meadow,autumn_woods,mountain", 4],
  ["raider camp: a camp of dark hide tents behind a sharpened stake fence with a smoky fire", "camp,raider", "forest,mountain,swamp"],
  ["hunter's cabin: a small log cabin with pelts drying on a frame and antlers over the door", "home,shop,hunter", "forest,autumn_woods,mountain"],
  ["trader's wagon: a covered trader's wagon with its side open on shelves of goods and a lantern", "shop,trader,wagon", "forest,meadow,mountain,swamp,autumn_woods"],
  ["fletcher's hut: a fletcher's hut with bows and bundles of arrows on racks outside", "armory,shop", "forest,meadow,autumn_woods"],
  ["herbalist's hut: a moss-roofed herbalist's hut with jars on the sill and herbs drying", "clinic,healer", "swamp,forest,autumn_woods,jungle"],
  ["forester's lodge: a forester's lodge with a green door, a watch bell and a pinned notice post", "station,job,ranger", "forest,mountain,autumn_woods"],
  ["travellers' tavern: a roadside tavern of logs with a lantern and a bench by the door", "hangout,inn", "forest,mountain,autumn_woods,meadow,farm"],
  ["old shrine: a small stone shrine with a carved figure and candles under a moss roof", "landmark,shrine", "forest,meadow,mountain,autumn_woods", 4],
  ["lake fishing pier: a rough wooden pier on stilts over a lake with a rod rest and a moored canoe", "fishing,dock,pier", "forest,meadow,swamp,mountain,autumn_woods"],
  ["log stable: an open log stable for mounts with a feed trough, saddles on a rail and a hay pile", "garage,stable,mount", "forest,meadow,mountain"],
  ["abandoned homestead: an abandoned timber homestead with a sagging fence and a blank board by the gate", "property,homestead", "meadow,forest,autumn_woods"],
  ["root gate: a great sealed gate of thorny black roots in a hillside", "lair,gate", "forest,autumn_woods,swamp"],
  ["rune stone door: a carved stone door in a mountainside sealed by a ring of glowing blue patterns", "lair,gate", "mountain,cave"],
  ["crystal gate: a gate of jagged crystal shards sealing a cavern, glowing from within", "lair,gate,crystal", "crystal_cave"],
  ["lava gate: an iron and basalt gate in a cliff with glowing orange seams", "lair,gate,lava", "volcano"],
];

const SNOW: Piece[] = [
  ["timber lodge: a large snow-roofed timber lodge with a stone chimney and warm lit windows", "hangout,lodge", "snow,mountain"],
  ["ice fishing hut: a small red wooden ice fishing hut on a frozen lake beside a hole and a rod", "fishing", "snow", 4],
  ["fur trading post: a log trading post with furs, skis and snowshoes hanging on the porch", "shop,armory,trading", "snow,mountain"],
  ["ranger station: a green-roofed ranger station with a radio aerial, a snowy porch and a pinned notice board", "station,job,ranger", "snow,mountain"],
  ["ice cave: a cave mouth in a blue ice wall hung with icicles", "cave,ice", "snow,mountain"],
  ["frozen ruin: a frost-covered broken stone tower half buried in snow", "ruin", "snow"],
  ["snowy radio mast: a tall steel radio mast with ice on its struts beside a small snowy hut", "tower,radio", "snow,mountain"],
  ["snowed-in cabin: a small snowed-in log cabin with a smoking chimney and stacked firewood", "home,safehouse", "snow,mountain"],
  ["windbreak camp: snow-covered tents behind a windbreak of stacked snow blocks around a fire", "camp", "snow"],
  ["sled shed: an open shed with two wooden dog sleds and hanging harnesses", "garage,sled", "snow"],
  ["frozen pier: an icy wooden pier with a small boat frozen in place", "dock", "snow"],
  ["ice gate: a towering gate of blue ice with frost spikes and a pale glow", "lair,gate,ice", "snow,mountain"],
  ["first aid hut: a small first aid hut with a green cross sign and a stretcher by the door", "clinic", "snow,mountain"],
  ["ski start hut: a ski race start hut with a striped swing gate and pennants", "race_start,race,ski", "snow,mountain"],
  ["empty chalet: a big empty chalet with shuttered windows and a deep snowy roof", "property,chalet", "snow,mountain"],
  ["woodstove workshop: a snowy workshop shed with a woodstove pipe, a sawhorse and a workbench", "workshop", "snow,mountain"],
];

const TROPICAL: Piece[] = [
  ["beach bar: a thatched beach bar with bamboo stools and hanging lanterns", "hangout,bar", "beach"],
  ["bamboo hut: a bamboo hut with a palm-leaf roof and a hammock on the porch", "home,safehouse", "beach,jungle"],
  ["stilt house: a wooden house on stilts over shallow water with a ladder and a blank board", "property,home", "beach"],
  ["bait shop: a tiny wooden bait shop with nets, buoys and a cool box by the door", "shop,fishing", "beach"],
  ["wooden jetty: a long wooden jetty on posts with a moored rowing boat", "dock,fishing", "beach"],
  ["shipwreck: a broken wooden ship hull lying on its side in the sand", "ruin,shipwreck", "beach"],
  ["bamboo lookout: a bamboo lookout tower with a palm-thatch top and a rope ladder", "tower,lookout", "beach,jungle"],
  ["carved posts: a group of tall carved wooden posts with painted faces and torches", "landmark", "beach,jungle", 4],
  ["boat shed: an open boat shed with a canoe on trestles and paddles on the wall", "garage,workshop,boat", "beach"],
  ["sea cave: a sea cave in a rocky cliff with a rowing boat at its mouth", "cave", "beach"],
  ["palisade fort: a log palisade fort with a cannon on the wall and a plain black flag", "lair,fort", "beach,jungle"],
  ["field hospital tent: a white canvas field hospital tent with a green cross sign", "clinic", "beach,jungle"],
  ["hammock camp: a camp of hammocks under a tarp around a small fire", "camp", "jungle,beach", 4],
  ["coast guard hut: a coast guard hut with a red roof, a life ring and a signal mast", "station,job,coastguard", "beach"],
  ["surf race flags: a beach race start of two flag poles on the sand with a rope of floats", "race_start,race", "beach", 4],
  ["spear and net hut: a weathered hut with spears, nets and harpoons on racks outside", "armory,shop", "beach,jungle"],
];

const SCIFI: Piece[] = [
  ["habitat dome: a white habitat dome with an airlock door and round windows", "home,safehouse,habitat", "space_station,alien"],
  ["prefab module: an empty prefab habitat module on a pad with its door sealed", "property,module", "space_station,alien"],
  ["landing pad: a round landing pad with glowing edge lights and a small shuttle", "dock,landing", "space_station,alien"],
  ["security post: a squat armoured security post with a blue light bar and shutters", "station,security", "space_station,lab"],
  ["med bay: a white modular med bay with a glowing green cross and a sliding door", "clinic,medical", "space_station,lab"],
  ["hangar: a big hangar with a curved roof and an open bay door, a hover vehicle inside", "garage,hangar", "space_station,alien"],
  ["relay tower: a slender antenna tower with blinking lights and dishes", "tower,relay", "space_station,alien,lab"],
  ["alien ruin: curved spires of smooth teal stone carved with glowing patterns", "ruin,alien", "alien"],
  ["reactor door: a massive round reactor door with hazard stripes and a pulsing glow", "lair,gate,reactor", "lab,space_station"],
  ["canteen module: a modular canteen with a lit serving hatch and stools", "hangout,food", "space_station,lab"],
  ["trade kiosk: a small vending kiosk with a glowing display and stacked crates", "shop,kiosk", "space_station,alien", 4],
  ["armoury module: a grey module with locker doors and a shield emblem", "armory", "space_station,lab"],
  ["glowing fissure: a cave entrance in purple alien rock with a glowing fissure", "cave", "alien"],
  ["fabricator bay: a workshop module with robotic arms over a workbench", "workshop,fabricator", "lab,space_station"],
  ["mission terminal: a terminal kiosk with a glowing screen showing only map shapes", "job,terminal", "space_station,lab,alien", 3],
  ["survey camp: an inflatable survey tent with a parked drone and a lamp mast", "camp", "alien"],
  ["hover race gate: a hover race start gate of two glowing rings on pylons", "race_start,race", "space_station,alien"],
  ["orbit monument: a giant ringed planet sculpture floating over a round plinth", "landmark,monument", "space_station,alien"],
];

const WASTELAND: Piece[] = [
  ["scrap fort: walls of car doors, metal sheets and tyres around a lookout tower", "home,property,fort", "desert,ruins"],
  ["bunker hatch: a round steel bunker hatch in a concrete pad ringed with sandbags", "safehouse,bunker", "desert,ruins"],
  ["fuel depot: rusty fuel tanks with a hand pump and stacked barrels", "garage,fuel", "desert,ruins,factory"],
  ["scrap trader: a stall built from a shipping container with goods hung on chains", "shop,trader", "desert,ruins"],
  ["bus camp: a rusted wrecked bus with tarps stretched out from its side and a fire barrel", "camp", "desert,ruins"],
  ["patched radio tower: a leaning patched radio tower with a small wind turbine", "tower,radio", "desert,ruins,volcano"],
  ["crater ruin: broken concrete slabs and bent rebar around a shallow crater", "ruin,crater", "ruins,volcano,desert"],
  ["warlord's gate: a gate of welded spiked plates between two tyre towers with fire barrels", "lair,gate", "desert,ruins,volcano"],
  ["patched clinic tent: a patched canvas tent with a green cross painted on a sheet of metal", "clinic", "desert,ruins"],
  ["container cache: a sandbagged shipping container with stacked wooden crates", "armory", "desert,ruins"],
  ["sandbag watch post: a watch post of sandbags and scrap with a searchlight", "station,watch", "desert,ruins"],
  ["dome cantina: a cantina in a dome of corrugated sheet with string lights", "hangout,bar", "desert,ruins"],
  ["bounty post: a post of welded scrap with pinned photos showing only faces", "job,bounty", "desert,ruins", 3],
  ["welding workshop: a scrap welding workshop with a homemade crane and sparks", "workshop", "desert,ruins,factory"],
  ["sinkhole tunnel: a sinkhole opening into an old tunnel with a rope ladder", "cave,tunnel", "ruins,desert"],
  ["barge landing: a rusted barge tied up as a landing on a murky river with a fishing rod rest", "dock,fishing,barge", "ruins,factory"],
  ["buried statue head: a giant cracked stone statue head half buried in sand", "landmark,statue", "desert,ruins"],
  ["barrel race start: a scrap race start of two burning barrels and a tattered flag line", "race_start,race", "desert,ruins", 4],
];

const HAUNTED: Piece[] = [
  ["crooked house: a tall leaning wooden house with crooked shutters and one lit window", "home,safehouse", "haunted"],
  ["boarded manor: a boarded-up manor house with a dead garden and a blank board on the gate", "property,manor", "haunted"],
  ["stone chapel: a small stone chapel with a pointed bell tower and a broken fence", "landmark,chapel", "haunted,crypt"],
  ["mausoleum: a big stone mausoleum with a sealed iron door and a pale green glow", "lair,gate,tomb", "haunted,crypt"],
  ["lantern tree: a huge dead twisted tree with lanterns hanging from its branches and crows", "landmark,tree", "haunted,swamp"],
  ["graveyard gate: wrought iron cemetery gates between stone pillars with gravestones behind", "ruin,graveyard", "haunted,crypt"],
  ["witch hut: a hut on crooked stilts with a cauldron and herbs by the door", "shop,witch", "swamp,haunted"],
  ["fog lantern jetty: a rotting jetty with lanterns on posts and a flat punt boat", "dock,fishing", "swamp,haunted"],
  ["creaky inn: a creaky tavern with a sagging roof and lanterns by the door", "hangout,inn", "haunted"],
  ["crypt stairs: stone stairs going down into a crypt under a carved arch", "cave,crypt", "crypt,haunted", 4],
  ["ruined bell tower: a ruined stone bell tower with bats around the top", "tower,ruin", "haunted"],
  ["hunter's shed: a monster hunter's shed with bows, lanterns and silver stakes on racks", "armory,workshop", "haunted,swamp"],
  ["apothecary: an apothecary with green bottles in the window", "clinic,shop", "haunted,swamp"],
  ["watch house: a watch house with a big lantern, a bell and a pinned notice post", "station,job,watch", "haunted,swamp"],
  ["carriage house: a carriage house with a black coach and tall doors", "garage,coach", "haunted"],
  ["tattered camp: a camp of tattered tents inside a ring of lanterns", "camp", "haunted,swamp"],
];

export const FB_POI_THEMES: PoiTheme[] = [
  { theme: "modern", pieces: MODERN },
  { theme: "medieval", pieces: MEDIEVAL },
  { theme: "frontier", pieces: FRONTIER },
  { theme: "wilds", pieces: WILDS },
  { theme: "snow", pieces: SNOW },
  { theme: "tropical", pieces: TROPICAL },
  { theme: "scifi", pieces: SCIFI },
  { theme: "wasteland", pieces: WASTELAND },
  { theme: "haunted", pieces: HAUNTED },
];
