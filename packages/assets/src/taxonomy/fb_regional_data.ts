/**
 * What regional games asked for and the library lacked (stream I, package 6): the rows that
 * `fb_regional.ts` turns into jobs. The cluster table that chose them is at the top of that file.
 *
 * Every row is one line split on `|`. Theme fields take THEME_BIOMES keys or biome ids (both give
 * biomes through `biomesForThemes`); other words in them are search words only. Matching is done on
 * the name (weighted highest), the tags and the description, so each row's name and extra words are
 * the words games used in their look tags. Names start with the species or person word, because
 * `figure.ts` reads a named character's or boss's species and sex from the head of its name.
 */

/** Bosses: id | name | subject | themes and search words | body roles | attack patterns. */
export const FB_BOSSES = [
  "ghost_postmaster | Ghost Postmaster | a tall drowned ghost postman in a tattered grey postal coat and peaked cap, glowing pale eyes, a swirl of floating sealed letters around him | shadow,ruins,crypt,castle,beach,mountain,postman,mail,letters,envelope,courier | spirit,undead,humanoid,flying,giant | fan,summon,teleport_strike",
  "letter_swarm | Letter Swarm | a huge swirling storm of unopened envelopes and torn paper letters with a single glowing eye at its heart | library,shadow,ruins,envelope,mail,paper | spirit,swarm,flying,giant | spiral,summon,rain",
  "fog_wraith | Fog Wraith | a tall drifting spirit of grey sea fog shaped like a robed woman, pale lantern-glow eyes, misty hair, rusted keys hanging at the belt | sea,undead,ruins,castle,fog,mist,ghost,keeper,lantern | spirit,undead,flying,giant | ring,teleport_strike,wall",
  "mist_serpent | Mist Serpent | a huge coiled serpent made of grey mist and pale scales, glowing white eyes, a long tail trailing fog | sea,sky,ruins,crystal_cave,mist,fog | serpent,spirit,flying,giant | spiral,charge,wall",
  "living_flame | Living Flame | a towering wall of living flame with an orange and white core, glowing yellow eyes and burning book pages swirling around it | fire,library,ruins,castle,flame,blaze,burning,pages,ember | spirit,elemental,flying,giant | spikes,charge,laser_sweep",
  "sun_spirit | Sun Spirit | a floating golden sun spirit crowned with a blazing disc halo, a fiery orange mane, flowing flame robes and a glowing white face | sky,desert,temple,meadow,sun,blazing,radiant,golden | spirit,elemental,flying,giant | fan,ring,rain",
  "tree_spirit | Hollow Tree Spirit | a giant gnarled tree spirit with a face in its dark bark, hollow glowing green eyes, thick root arms and mossy branch antlers | forest,haunted,swamp,autumn_woods,tree,root,bark,gnarled | plant,spirit,giant | slam,summon,spikes",
  "blossom_knight | Blossom Knight | a slender woman knight in green bark armour wrapped in vines, a pink blossom helmet and a petal skirt, wielding a long thorned blade | forest,meadow,castle,vine,thorn,petal,flower,sword | humanoid,plant | sweep_melee,dash_combo,spikes",
  "ice_queen | Ice Queen | a tall pale queen in a blue crystal gown and a white fur cloak, with a jagged ice crown and a frost sceptre | ice,castle,frost,snow,crystal,royal | humanoid,caster,giant | sweep_melee,fan,spikes",
  "frost_giant | Frost Giant | a towering ice giant in armour of frozen blue plates, glowing white eyes and huge frozen hammer fists | ice,cave,crystal_cave,guardian,golem,frozen | construct,humanoid,giant | slam,sweep_melee,charge",
  "clockwork_knight | Clockwork Knight | a towering brass clockwork knight with a round clock face in its chest, a pendulum blade arm and glowing amber gears | machine,castle,clock,gears,brass,automaton | robot,construct,giant | sweep_melee,dash_combo,charge",
  "boiler_engine | Boiler Engine | a giant brass boiler and water pump machine with thick bent pipes, piston arms, a round red valve cap and a glowing gauge eye, spraying steam and water | machine,sewer,factory,pump,pipe,copper,steam,valve,clockwork | robot,construct,giant | slam,rain,charge",
  "diving_automaton | Diving Automaton | a giant diving-suit automaton with a green-brass riveted hull, a round glass helmet glowing teal and dripping hoses | sea,machine,underwater,diving,suit,helmet,brass | robot,construct,giant | charge,slam,aimed_burst",
  "crab_king | Crab King | a giant red-brown crab with a crown of shells, huge barnacled claws and a rusted ship's bell for a shell | sea,beach,ruins,crab,claws,barnacle,shell | animal,aquatic,giant | charge,slam,sweep_melee",
  "giant_squid | Giant Squid | a giant purple squid with a huge round head, glowing yellow slit eyes and thick suckered tentacles | sea,underwater,cave,squid,tentacles,ink | aquatic,giant | sweep_melee,fan,spikes",
  "owl_king | Owl King | a huge crowned owl king with tattered grey feathers, a long dark cloak of fog and glowing amber eyes | sky,haunted,forest,snow,ruins,owl,feathers,crown,wings | animal,flying,giant | fan,charge,sweep_melee",
  "weevil_queen | Weevil Queen | a giant brown weevil beetle queen with a long curved snout, a leaf-green crown and a glossy armoured back | forest,meadow,farm,jungle,beetle,bug,grub,locust,insect | insect,flying,giant | summon,charge,spikes",
  "mimic_chest | Mimic Chest | a huge greedy treasure chest mimic with a wide toothy lid, a long purple tongue, red gem eyes and gold coins spilling out | castle,dungeon,ruins,treasure,chest,coins,gold | construct,giant | slam,summon,bomb_lob",
  "jelly_cube_king | Jelly Cube King | a giant grumpy purple jelly cube monster with a tiny gold crown, a wide jagged grin, glowing yellow eyes and thick block fists | shadow,cave,candyland,cube,block,square,jelly | blob,construct,royal,giant | slam,leap,summon",
  "goblin_auditor | Goblin Auditor | a towering goblin auditor in a red ledger robe and a tall black hat, holding a giant stamp mallet and a glowing quill pen | castle,library,city,village,ledger,clerk,stamp,quill | humanoid,caster,giant | slam,charge,summon",
  "lizard_treasurer | Lizard Treasurer | a tall green lizard treasurer in a black suit with a monocle, a heavy ledger book, a ring of keys and a long tail | castle,library,city,kobold,steward,ledger,monocle | humanoid,giant | sweep_melee,aimed_burst,summon",
  "season_spirit | Season Spirit | a giant floating masked spirit in a robe of petals, flames, leaves and snow, ringed by four season masks | sky,temple,meadow,season,masks,wheel | spirit,flying,giant | ring,charge,wall",
  // Round B of the study (docs/feedback/streams/i-art.md): bosses its fifteen games name and the library could not draw.
  "harvest_stag | Harvest Moon Stag | a giant pale silver stag, a male deer with a long gentle deer muzzle and no fangs, slender legs with hooves and a short deer tail, with wide glowing golden antlers hung with sheaves of wheat, standing in side view | farm,autumn_woods,haunted,meadow,stag,deer,moon,harvest,antlers | animal,quadruped,beast,giant | charge,ring,summon",
  "brass_owl | Brass Clockwork Owl | a huge mechanical owl of riveted brass plates with round glass lens eyes, gear-edged wings and a wind-up key in its back | factory,castle,library,clockwork,brass,owl,mechanical,gear,bird | construct,robot,flying,giant | fan,dash_combo,rain",
  "ink_warden | Ink Warden | a tall hooded spirit made of flowing black ink with a pale blank paper mask and long dripping sleeves, holding a huge feather quill | library,ruins,underwater,shadow,ink,warden,archivist,spirit,quill | spirit,flying,giant | fan,wall,teleport_strike",
  "dough_golem | Dough Golem | a huge lumpy golem of pale rising bread dough dusted with flour, with raisin eyes and two wooden rolling pins for fists | village,castle,candyland,kitchen,dough,bread,golem,food,baker | construct,blob,giant | slam,leap,summon",
  "kettle_hydra | Kettle Hydra | a three-headed hydra whose heads are whistling copper kettles on long jointed steaming spout necks, rising from one big black iron stove pot | village,castle,factory,kitchen,kettle,hydra,steam,copper | construct,beast,giant | aimed_burst,sweep_melee,rain",
  "grand_souffle | Grand Souffle | a towering golden baked pudding monster puffing up out of a white fluted dish, with a swirl of cream for a crown, two cherry eyes and curls of steam | village,castle,candyland,kitchen,souffle,dessert,cake,pudding,food | blob,construct,giant | ring,slam,enrage",
  "paper_dragon | Paper Dragon | a long folded origami dragon of red and gold paper with sharp creased wings and a tail of paper chains | library,castle,temple,paper,origami,dragon,folded | construct,flying,giant | spiral,fan,dash_combo",
  "infected_brute | Bloated Brute | a towering adult man in torn grey dock overalls with pale grey-green skin, blank white eyes and one huge swollen arm, lumbering | city,harbor,downtown,zombie,infected,undead,outbreak,brute | humanoid,undead,giant | charge,slam,summon",
  "iron_sheriff | Iron Sheriff | a tall adult man frontier sheriff with a grey handlebar moustache, a long black coat, a silver star badge and a long rifle | desert,village,sheriff,lawman,western,frontier,posse | humanoid,giant | aimed_burst,charge,summon",
];

/** Enemies: id | name | subject | themes and search words | archetypes | body roles. */
export const FB_ENEMIES = [
  "mud_toad | Mud Toad | a plump warty olive toad with yellow eyes, a pale belly and wet mud-caked skin | swamp,forest,cave,crystal_cave,farm,frog,toad,warty | hopper,lobber,chaser | animal",
  "lava_toad | Lava Toad | a grumpy orange magma toad with a black crusted back and a glowing red belly | fire,cave,magma,lava,frog | lobber,hopper,shooter | animal",
  "ink_blob | Ink Blob | a slow puddle of glossy black spilled ink with two white eyes and wobbly dripping edges | library,shadow,sewer,ink,puddle,drip | walker,shooter,swarm,splitter | slime,blob",
  "inkpot | Inkpot Creature | a tipped round glass inkpot on stubby feet with a cork hat, black ink sloshing from its open neck | library,castle,ink,inkwell,bottle,glass,pot | lobber,spawner,turret,hopper | construct",
  "envelope_moth | Envelope Moth | a little moth folded from a cream paper envelope with stamp-patterned wings | library,village,paper,letter,mail,envelope | swarm,flyer | flying,construct",
  "dusty_moth | Dusty Moth | a fluffy grey-brown moth with dusty papery wings, soft feathery antennae and tiny dark eyes | library,forest,cave,crypt,moth,dusty,powder | flyer,swarm,shooter | flying,insect",
  "aphid | Aphid | a tiny round bright green aphid bug with big dot eyes and thin legs | forest,meadow,farm,candyland,bug,aphid,tiny | swarm,chaser | insect,flying",
  "horned_beetle | Horned Beetle | a huge dark blue armoured beetle with a big curved horn and thick shell plates | forest,cave,jungle,crystal_cave,beetle,shell,horn,armored | brute,charger,shielded,chaser | insect",
  "stink_bug | Stink Bug | a puffy olive-green shield bug with a bloated body and yellow stink clouds | forest,meadow,farm,swamp,bug,stink,shield | exploder,lobber | insect",
  "windup_beetle | Wind-Up Beetle | a rusty clockwork beetle with a brass shell, orange rust patches and a tiny wind-up key on its back | machine,library,castle,clockwork,gear,key,rusty | walker,chaser,swarm | robot,insect",
  "wasp | Wasp | a yellow and black striped wasp with clear wings and a dripping stinger | forest,meadow,farm,candyland,sting,hornet,bee | shooter,flyer,swarm | flying,insect",
  "barnacle_crab | Barnacle Crab | a big grey crab with a barnacled shell, mossy raised claws and stalk eyes | sea,beach,cave,crab,claws,shell | shielded,guard,charger,hopper,lobber | animal,aquatic",
  "giant_clam | Giant Clam | a giant ridged grey clam shell with barnacles, opening to show a white pearl | sea,underwater,beach,clam,pearl,shell,coral | turret,ambusher,spawner | aquatic,construct",
  "leaky_pipe | Leaky Pipe | a rusty copper pipe stub bolted to a stone wall, green patina, spraying heavy blue water drops | machine,sewer,library,castle,pipe,brass,drain,water,leak | turret,lobber | construct",
  "lamp_spitter | Lamp Spitter | a cracked brass oil lamp on a wall bracket with a glowing orange glass mouth spitting embers | castle,library,haunted,dungeon,lamp,lantern,brass,ember | turret,shooter,lobber | construct",
  "boiler_bot | Boiler Bot | a squat rusty boiler robot with a steaming copper kettle tank, riveted plates and a short mortar arm | machine,sewer,factory,boiler,kettle,steam,copper,turret | lobber,shooter,turret | robot",
  "steam_giant | Steam Giant | a huge hunched iron boiler giant with venting pipes, piston fists and glowing orange vents | machine,factory,steam,boiler,press,iron | brute,charger | robot,construct",
  "root_snapper | Root Snapper | a twisted brown tree root with small snapping jaws and curled finger-like tips, half hidden in dirt | forest,swamp,haunted,root,bramble,vine,thorn | ambusher,chaser | plant",
  "bark_sentry | Bark Sentry | a tall bark-armoured sentry with twisted root limbs, a glowing green core and a wooden club | forest,haunted,swamp,bark,root,tree | guard,shielded,brute | plant,humanoid",
  "rotten_stump | Rotten Stump | a rotten hollow tree stump on root legs with glowing knot eyes, splinter teeth and dripping amber sap | forest,haunted,swamp,stump,tree,root,bark | charger,ambusher,lobber | plant",
  "seed_pod | Seed Pod | a large pulsing seed pod plant with a dark purple husk, an open maw, tangled roots and glowing green veins | forest,jungle,swamp,pod,sap,seed | spawner,lobber,turret | plant",
  "stone_statue | Stone Statue | a veiled grey stone statue in a hooded robe with mossy cracks and faintly glowing eyes | castle,ruins,temple,crypt,library,statue,stone,gargoyle | shielded,guard,ambusher | construct",
  "ember_knight | Ember Knight | a stocky knight in charred black armour with a glowing orange visor, a flame plume and an ember sword | fire,castle,ash,armour,knight | guard,shielded,chaser | humanoid",
  "candle_wisp | Candle Wisp | a floating melted candle stub with a pale flame, dripping wax and small glowing eyes | haunted,library,castle,crypt,candle,wax,flame,ghost | turret,shooter,healer,flyer,spawner | spirit,flying",
  "ice_troll | Ice Troll | a hulking blue-grey ice troll with icicle spikes on its back, rocky shoulders and chunks of ice in its fists | ice,cave,troll,ogre,snow,frost | brute,lobber,chaser | humanoid",
  "frost_ram | Frost Ram | a stocky white ram with big curled icy horns, frosty wool and steaming breath | ice,mountain,ram,goat,horns,wool | charger,brute | animal,quadruped",
  "moray_eel | Moray Eel | a long slick grey eel with needle teeth, ragged fins and pale glowing eyes | sea,underwater,swamp,sewer,eel,fish | ambusher,chaser,charger | aquatic,serpent",
  "kobold_clerk | Kobold Clerk | a small red-brown kobold clerk in a green eyeshade and ink apron, flinging rubber stamps and paper clips | library,castle,cave,kobold,clerk,stamp,paper | shooter,lobber | humanoid",
  "winged_imp | Winged Imp | a tiny grinning imp with pointed ears, bat wings and crackling sparks in its hands | fire,shadow,imp,spark | shooter,flyer,lobber,healer | flying,humanoid",
  "strongbox_mimic | Strongbox Mimic | an iron-banded strongbox on stubby legs with a padlock face, toothy lid and glowing keyhole eyes | castle,dungeon,library,chest,lockbox,mimic,coins,money,bag | ambusher,shielded,guard,spawner,brute | construct",
  "shell_snail | Shell Snail | a huge brown snail with a thick swirly spiral shell and sleepy eyes on stalks | forest,swamp,cave,snail,slug,shell,spiral | brute,walker,shielded,lobber | animal",
  "snowball_critter | Snowball Critter | a lumpy white snowball creature with coal eyes, stubby arms and pale blue shadows | ice,village,snow,snowman | walker,chaser,lobber,ambusher | construct",
  "harbor_gull | Harbor Gull | a ragged grey seagull with a crooked wing, a white belly, a yellow beak and hungry eyes | sea,beach,gull,bird | flyer,swarm | flying,animal",
  "burrow_mound | Burrow Mound | a brown dirt mound with a dark hole on top, pebbles and tiny ants crawling out | forest,meadow,farm,desert,dirt,mud,nest,anthill | spawner | construct",
  "drowned_sailor | Drowned Sailor | a soggy blue-green sailor ghost in a torn striped shirt with dripping seaweed and a faint glow | sea,undead,haunted,ghost,drowned,frozen | chaser,lobber,guard | spirit,undead",
  "baby_dragon | Baby Dragon | a small red baby dragon with an orange belly, tiny wings and a glowing mouth | fire,cave,dragon,drake | lobber,exploder,flyer | flying",
  "flame_wisp | Flame Wisp | a small floating blue flame spirit with a glowing cyan core, a tiny face and a wispy trail | haunted,ice,shadow,flame,wisp,orb,light | flyer,healer,orbiter | spirit,flying",
  "ghost_mail_carrier | Ghost Mail Carrier | a hunched grey ghost mail carrier in a soggy blue cap holding a big mail sack in front, dripping ink | shadow,library,haunted,ruins,postman,letters,mailbag | shielded,guard,lobber,shooter | spirit,flying",
  // Study round A (#55, #58): crows and owlets were purple stone gargoyles, a golem of bookcases a cave troll.
  "black_crow | Black Crow | a scruffy black crow with a sharp grey beak, ragged wing feathers and one glinting yellow eye | farm,autumn_woods,haunted,meadow,forest,crow,raven,bird,harvest | flyer,swarm,chaser | animal,bird,flying",
  "clockwork_owlet | Clockwork Owlet | a small brass clockwork owlet with round glass eyes, riveted wing plates and a wind-up key in its back | factory,castle,library,clockwork,brass,owl,owlet,gear | flyer,swarm,orbiter | construct,robot,bird,flying",
  "bookcase_golem | Bookcase Golem | a lumbering golem built of stacked wooden bookcases with spilling books for shoulders and two glowing blue eyes between the shelves | library,ruins,castle,bookcase,books,golem,wood | brute,guard,walker | construct,giant",
  "straw_crow_scarecrow | Wicked Scarecrow | a ragged hostile scarecrow with a torn sack face, glowing orange eyes, a black hat and long twig fingers | farm,autumn_woods,haunted,scarecrow,straw,harvest | walker,ambusher,guard | construct,humanoid",
  // Round B of the study: the hostile kinds its games name.
  "field_rat | Field Rat | a scruffy brown field rat with a pink tail, sharp front teeth and a stolen ear of corn | farm,autumn_woods,meadow,village,rat,rodent,harvest,vermin | chaser,swarm,walker | animal",
  "paper_crane | Paper Crane | a folded white origami crane with sharp creased wings and a red ink dot for an eye | library,castle,temple,paper,origami,crane,bird,folded | flyer,swarm,chaser | construct,bird,flying",
  "snipping_scissors | Snipping Scissors | a pair of big steel tailor scissors with black loop handles that walks on its two blade points, snapping open and shut | library,castle,village,paper,scissors,blades,trap | chaser,ambusher,walker | construct",
  "spiny_urchin | Spiny Urchin | a round purple sea urchin with long sharp black spines and two small eyes peering out | beach,underwater,cave,sea,urchin,spines,tide | walker,guard,turret | animal",
  "desert_jackal | Desert Jackal | a lean sandy-grey jackal, a wild animal on all four legs with no clothes and no weapon, with big pointed ears, a black-tipped tail and bared teeth | desert,ruins,mountain,jackal,canine,night,dunes | chaser,charger,ambusher | animal,quadruped",
  "thistle_hopper | Thistle Hopper | a small round creature made of a purple thistle flower head with spiky green leaves for legs and two bright eyes | meadow,mountain,sky_islands,forest,thistle,plant,hopper,spiky | hopper,chaser,swarm | plant",
  "infected_walker | Infected Walker | a shambling tall adult man with stubble and a heavy jaw in a torn rain jacket, with plain even pale grey-green skin, blank white eyes and arms reaching forward, no wounds, no blotches and nothing red | city,harbor,downtown,suburbs,zombie,infected,undead,outbreak | walker,chaser,swarm | humanoid,undead",
  "infected_runner | Infected Runner | a gaunt tall adult woman in a clean pale torn nightgown with plain even pale grey-green skin, blank white eyes and matted hair, empty hands, sprinting bent forward, no stains, no wounds and nothing red | city,harbor,downtown,suburbs,zombie,infected,undead,outbreak | chaser,charger,ambusher | humanoid,undead",
  "looter_brawler | Looter Brawler | a broad-shouldered adult man looter with a heavy brow and stubble in a hooded raincoat with a scarf over his mouth and a backpack, swinging a wooden plank | city,harbor,downtown,suburbs,looter,scavenger,thug,outbreak | walker,chaser,guard | humanoid,criminal",
  "posse_deputy | Posse Deputy | an adult man frontier deputy in a brown hat, a tan vest with a tin star and a red neckerchief, holding a revolver low at his side, raising it at full arm's length to attack | desert,village,mountain,deputy,lawman,sheriff,posse,western | shooter,chaser | humanoid,law,gun,western",
  "riot_squad_officer | Riot Squad Officer | an adult man police officer of the 1930s in a long dark blue greatcoat and a domed steel helmet, holding a round wooden shield and a truncheon | city,harbor,downtown,police,riot,period,noir,officer | shielded,guard,brute | humanoid,police,law,officer,noir,period",
];

/** Named characters: id | name | subject | themes and search words | roles. Heroes are marked by `hero` in the roles. */
export const FB_FOLK = [
  "npc_badger_postmistress | Badger Postmistress | an old grey badger postmistress with round spectacles, a green postal apron, a brass bell at the belt and a stack of sealed letters | village,library,forest,crystal_cave,badger,mail,post,elder | animal,elder",
  "npc_badger_shopkeeper | Badger Shopkeeper | a round grey badger shopkeeper with a striped snout, a patched green apron and a lantern on a pole | village,meadow,cave,badger,baker,tea,peddler | animal,merchant",
  "npc_hedgehog_shopkeeper | Hedgehog Shopkeeper | a round brown hedgehog shopkeeper in a striped green apron and a tiny knitted scarf, holding a basket of tea tins | village,meadow,forest,hedgehog,quills,market | animal,merchant",
  "npc_goblin_clerk | Goblin Clerk | an old stooped grey-green goblin clerk with tiny round spectacles, a tall ink-stained hat and rolled ledgers under the arm | village,library,castle,goblin,ledger,clerk,ink | humanoid,elder,scholar",
  "npc_goblin_merchant | Goblin Merchant | a round cheerful goblin merchant in a bright orange striped apron with a coin necklace and an oversized coin pouch | village,meadow,cave,goblin,market,stall,trader | humanoid,merchant",
  "npc_moth_peddler | Moth Peddler | a small fuzzy cream moth peddler with big feathery antennae, dusty wings, a patched satchel and a tiny glowing lantern | library,village,crystal_cave,forest,moth,lantern,wings | animal,merchant",
  "npc_sparrow_courier | Sparrow Courier | a small brown sparrow with an orange chest, bright round eyes, a tiny red scarf and a little blue satchel | village,meadow,forest,beach,bird,robin,parrot,courier | animal,merchant",
  "npc_seagull | Seagull | a sleek white seagull with an orange beak, a crooked wing and a tiny blue scarf | beach,village,underwater,gull,bird,harbour | animal",
  "npc_mouse_clerk | Mouse Clerk | an old grey mouse with round spectacles, ink-stained paws, a green cardigan, a small apron and a brass bell | library,village,mouse,ink,librarian | animal,elder,merchant",
  "npc_rabbit_shopkeeper | Rabbit Shopkeeper | a plump cream rabbit with floppy ears, a green apron and a blue knitted scarf, holding a wicker basket | village,meadow,snow,rabbit,hare,bunny,baker | animal,merchant",
  "npc_old_fisher | Old Fisher | an old man fisher with a knitted cap, a grey beard, a long fishing rod and a bucket of fish | beach,village,snow,fisherman,fishing,rod,hermit | humanoid,elder,merchant",
  "npc_hermit_woman | Hermit Woman | an old woman hermit with silver braided hair, a green hooded robe, a wooden staff and a herb pouch | forest,mountain,village,temple,hermit,pilgrim,keeper,mentor | humanoid,elder",
  "npc_parka_climber | Parka Climber | a young climber in a blue parka with a fur hood, a rope coil over the shoulder and an ice axe | snow,mountain,parka,expedition,climber | humanoid",
  "npc_expedition_woman | Expedition Woman | a tired woman explorer with a grey braid, a blue expedition parka, round goggles on her forehead and a notebook | snow,mountain,parka,goggles,explorer | humanoid,merchant",
  "npc_fur_trapper | Fur Trapper | a wiry man trapper with a fur hat, a long beard, a patched coat and rabbit pelts on his belt | forest,snow,mountain,trapper,hunter,pelts | humanoid,merchant",
  "npc_village_girl | Village Girl | a teen girl with brown braids, a yellow vest, tall rubber boots and an oversized pack | village,farm,beach,girl,teen | humanoid,child",
  "npc_raincoat_boy | Raincoat Boy | a small boy in an oversized yellow raincoat, wool mittens and rubber boots | village,beach,snow,boy,kid,child | humanoid,child",
  "npc_ghost_child | Ghost Child | a tiny white ghost child in an oversized nightgown with a small brass bell on a ribbon and a faint glow | haunted,crypt,village,ghost,child | spirit,child",
  "npc_racer_woman | Racer Woman | a wiry woman racer with goggles on her cap, riding gloves, an orange poncho and a quick grin | desert,city,mountain,racer,driver,goggles | humanoid",
  "npc_clockwork_clerk | Clockwork Clerk | a tall narrow rusted brass automaton with a round dial eye, paper scroll ribbons and barnacled brass hands | library,factory,beach,city,automaton,robot,repair,bot,ledger,map | robot,merchant",
  "npc_scholar_dragon | Scholar Dragon | a huge red dragon with gold-flecked scales and tiny spectacles on its snout, curled on a heap of gold coins | volcano,castle,cave,mountain,dragon,gold,hoard | dragon",
  "npc_soot_imp | Soot Imp | a small dark purple imp with soot smears, a tiny torn cape and a snuffer stick | shadow,haunted,cave,imp,goblin | humanoid",
  "npc_kobold_steward | Kobold Steward | a slim red-scaled kobold lizard in a crimson steward coat with a brass jaw plate, gold pince-nez and a heavy key ring | castle,library,kobold,lizard,steward | humanoid",
  "npc_crab_merchant | Crab Merchant | an orange crab merchant with a brass monocle and a coin purse in one claw | beach,village,underwater,crab,hermit,shell | animal,merchant",
  "npc_old_ranger | Old Ranger | an elderly ranger with a hooded forest-green cloak, a long white braid, a longbow and a weathered face | forest,mountain,ranger,archer,hunter | humanoid,elder,ranged",
  "npc_ghost_grandmother | Ghost Grandmother | a plump ghost grandmother with a soft lilac glow, a knitted shawl and giant knitting needles | haunted,village,ghost,granny | spirit,elder",
  "chr_goblin_bookkeeper | Goblin Bookkeeper | a small green goblin clerk with round spectacles, an ink-stained brown waistcoat, a quill pen behind the ear and a heavy ledger book | village,library,castle,goblin,ledger,clerk,quill | hero,humanoid,melee",
  "chr_origami_bird | Origami Bird | a small origami bird folded from cream map paper with faded ink lines, singed orange wing tips and a bright amber eye | library,sky,paper,origami,bird | hero,animal,flying",
  // Study round A (#55, #57, #58): a scarecrow hero drawn as a farm girl, a librarian as a courier, an inspector as an aviator, a sky-goat as a king.
  "chr_scarecrow_guardian | Scarecrow Guardian | a friendly scarecrow with a stitched burlap sack face, a floppy brown hat, a patched blue coat stuffed with straw and a wooden pitchfork | farm,autumn_woods,haunted,meadow,scarecrow,straw,harvest,pumpkin | hero,construct,melee",
  "chr_archive_librarian | Archive Librarian | a young woman librarian with a dark bun, round glasses, a long moss-green cardigan, a satchel of books and a brass lantern staff | library,ruins,underwater,librarian,scholar,books,archive | hero,humanoid,caster",
  "npc_inspector | Police Inspector | a stern middle-aged man police inspector in a long grey overcoat and a bowler hat with a neat moustache and a small notebook | city,castle,village,inspector,detective,police,mystery,hotel | humanoid,guard",
  "npc_hotel_porter | Hotel Porter | a tall thin man hotel porter in a red uniform jacket with gold buttons and a round pillbox cap, carrying a ring of keys | city,castle,village,hotel,porter,bellhop,servant | humanoid",
  "npc_talking_goat | Talking Goat | a shaggy white goat with curled horns, a wise bearded face and a blue woven scarf, standing on four legs | mountain,sky_islands,meadow,farm,goat,herd,sky | animal,quadruped",
  // Round B of the study: heroes and townsfolk its games name.
  "chr_hermit_crab_knight | Hermit Crab Knight | a small red-brown hermit crab knight, a real crab with two eye stalks, two big pincer claws and six thin jointed legs, carrying a blue spiral sea shell on its back and a tiny steel helmet, holding a thin sword in one pincer | beach,underwater,cave,sea,crab,hermit,knight,shell,tide | hero,animal,melee",
  "chr_line_cook | Tiny Line Cook | a short cheerful adult woman cook with a lined face in a white jacket and a tall white hat with a red neckerchief, holding a big steel ladle and a pot lid as a shield | village,castle,candyland,kitchen,cook,chef,ladle,food | hero,humanoid,melee",
  "chr_origami_fox | Origami Fox | a small fox folded from bright orange paper with white creased cheeks, a sharp folded tail and black ink-dot eyes | library,castle,temple,paper,origami,fox,folded | hero,animal,melee",
  "chr_clockwork_mouse | Clockwork Mouse | a small brass clockwork mouse with round rivets, big copper ears, a spring tail and a wind-up key in its back | factory,castle,library,clockwork,brass,mouse,mechanical,gear | hero,robot,animal,melee",
  "npc_starfish_villager | Starfish Villager | a cheerful orange starfish villager with a tiny blue scarf standing on two of its arms | beach,underwater,cave,sea,starfish,tide,villager | animal",
  "npc_shrimp_shopkeeper | Shrimp Shopkeeper | a pink shrimp shopkeeper standing alone with long whiskers, round spectacles and a kelp-green apron, a small shell basket in one hand | beach,underwater,cave,sea,shrimp,prawn,tide,shop | animal,merchant",
  "npc_scribe | Young Scribe | a thin tall adult man scribe with cropped fair hair and a short beard in a long grey robe with ink-stained fingers, a leather book satchel and a quill behind one ear | library,ruins,castle,village,scribe,scholar,monk,archive | humanoid",
  "npc_scribe_woman | Scribe Woman | a tall middle-aged adult woman scribe with a long dark braid in a blue-grey robe and a brown apron, holding a rolled scroll and an ink pot | library,ruins,castle,village,scribe,scholar,archive | humanoid",
];

/**
 * Held weapons: `name: description` and roles. Thrown things are drawn upright on their own
 * (vertical layout, pivot at the grip below them); fists point right (horizontal layout).
 */
export type HeldRow = [entry: string, roles: string];

export const FB_THROWN: HeldRow[] = [
  ["throwing coin: a spinning gold coin with a bright glint", "ranged,thrown,coin"],
  ["throwing gear: a spinning brass cog with sharp teeth and a golden glint", "ranged,thrown,gear,cog"],
  ["fuse bomb: a round black iron bomb with a short lit fuse and orange sparks", "ranged,thrown,bomb,thrown_bomb"],
  ["fire pot: a round clay pot with a burning rag fuse and glowing orange cracks", "ranged,thrown,bomb,thrown_bomb,fire"],
  ["powder keg: a small round wooden barrel with iron bands and a lit rope fuse", "ranged,thrown,bomb,thrown_bomb,keg"],
  ["acorn: a big brown acorn with a golden cap, ready to throw", "ranged,thrown,acorn,nut,seed"],
];

export const FB_SLINGS: HeldRow[] = [
  ["forked slingshot: a wooden Y-shaped slingshot with a brown leather band and pouch", "ranged,sling,slingshot,pebble"],
  ["hunting sling: a worn leather sling with a round grey stone in its pouch, straps hanging", "ranged,sling,stone"],
  ["throwing stones: a small handful of round grey river stones", "ranged,thrown,stone,pebble,rock"],
  ["throwing disc: a flat steel throwing disc with a sharp glowing rim", "ranged,thrown,disc,puck"],
  ["seed bomb: a round brown seed pod bomb with green sprouts and a lit green fuse", "ranged,thrown,bomb,thrown_bomb,seed,poison"],
  ["bee pair: two chubby yellow and black striped bees with tiny wings, circling", "magic,ranged,bee,bees,orbit,swarm"],
];

export const FB_CHARMS: HeldRow[] = [
  ["spark orb: a small glowing orange ember fireball with a golden spark trail", "magic,ranged,spark,fire,orb,ember"],
  ["sun orb: a glowing golden sun orb with warm rays", "magic,ranged,sun,orb,fire"],
  ["water wand: a slim blue glass wand with a jet of water spraying from its tip", "magic,ranged,melee,water,wand,splash"],
  ["ward charm: a small knotted straw charm with a brass bell and a pale blue glow", "magic,ranged,charm,bell"],
  ["iron harpoon: a heavy black iron harpoon with a barbed head and a coiled rope", "ranged,thrown,harpoon,spear"],
  ["lasso: a coiled tan rope lasso with a wide loop", "ranged,thrown,rope,lasso"],
];

export const FB_FISTS: HeldRow[] = [
  ["gloved fist: a clenched fist in a brown leather glove, knuckles forward", "melee,fist,fists,punch,unarmed"],
  ["wrapped fist: a bare clenched fist with cloth wraps around the knuckles", "melee,fist,fists,punch,knuckles,unarmed"],
  ["paw claws: a small furry paw with white-tipped claws out, swiping", "melee,claws,paw,swipe,unarmed"],
];

/** Projectiles: `name: description` and element (the role the projectile slot prefers). */
export const FB_PROJECTILES: HeldRow[] = [
  ["fuse bomb shot: a round black iron bomb with glowing orange cracks and a short sparking fuse", "fire,bomb"],
  ["fire pot shot: a round clay pot with a burning rag fuse trailing embers", "fire,bomb,pot"],
  ["powder keg shot: a small round wooden keg with iron bands and a burning fuse", "fire,bomb,keg"],
  ["spark bolt: a small glowing orange spark bolt with a yellow core and a gold trail", "fire,spark,ember"],
  ["sun orb shot: a big glowing golden sun orb with warm rays", "fire,sun,orb"],
  ["fire flask shot: a spinning glass flask of glowing orange fire with a cork", "fire,flask,bottle"],
  ["lava ball: a glowing ball of lava with a cracked black crust", "fire,lava,magma"],
  ["seed bomb shot: a round brown sack bomb with green sprouts and a lit string fuse", "poison,seed,bomb"],
  ["frost flask shot: a spinning glass flask swirling with pale blue frost", "ice,flask,frost"],
  ["coin shot: a spinning gold coin with a short glint trail", "none,coin,gold"],
  ["gear shot: a spinning brass cog with sharp teeth and a motion trail", "none,gear,cog,brass"],
  ["paper dart: a folded cream paper dart with faint ink lines", "none,paper,dart,letter"],
  ["envelope shot: a sealed cream envelope with a red wax seal, flying flat", "none,envelope,letter,mail"],
  ["pebble spread: three small round grey pebbles flying together", "none,pebble,stone,sling"],
  ["water jet: a narrow jet of blue water with a white foam tip", "none,water,splash,jet"],
  ["stun puck shot: a small black disc with a glowing magenta ring crackling with sparks", "electric,disc,puck,stun"],
];

/** Item icons: thrown bombs as open-world weapon-wheel icons (role `thrown_bomb`), and the few other repeated item misses. */
export const FB_ICONS: HeldRow[] = [
  ["fuse bomb icon: a round black iron bomb with a short lit fuse", "ammo,thrown_bomb,ranged,bomb,fire"],
  ["fire pot icon: a round clay pot with a rag fuse and glowing orange cracks", "ammo,thrown_bomb,ranged,bomb,fire,pot"],
  ["powder keg icon: a small round wooden barrel with iron bands and a black fuse", "ammo,thrown_bomb,ranged,bomb,keg"],
  ["fire flask icon: a round glass flask of glowing orange embers with a cork stopper", "ammo,thrown_bomb,ranged,flask,fire"],
  ["frost flask icon: a round glass flask swirling with pale blue frost", "ammo,thrown_bomb,ranged,flask,ice"],
  ["flare canister icon: a short red signal flare canister with a fizzing pink-orange tip", "ammo,thrown_bomb,ranged,flare,fire"],
  ["stun puck icon: a small black disc with a glowing magenta ring and blinking amber lights", "ammo,thrown_bomb,ranged,puck,stun,electric"],
  ["melon bomb icon: a round green striped melon with a lit fuse", "ammo,thrown_bomb,ranged,bomb,fruit"],
  ["journal page: a torn yellowed journal page with ink scribbles and frosted edges", "collectible,page,journal,note"],
  ["warm coat: a thick brown coat with a sheepskin lining and big toggle buttons", "armor,tier2,coat,wool"],
  ["silver bell: a palm-sized silver bell on a worn red ribbon", "ability,bell,charm"],
  ["velvet purse: a fat red velvet coin purse with gold coins spilling out", "quest,purse,coins,bribe"],
];
