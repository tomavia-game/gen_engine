/**
 * Heroes and NPCs. Each line: id | name | prompt subject | theme words | body roles.
 * Heroes get the action pose sheet; NPCs get a gentler sheet (talking and
 * waving in place of jumping and attacking).
 */

export interface CharacterDef {
  id: string;
  name: string;
  subject: string;
  themes: string[];
  roles: string[];
  slice?: boolean;
}

const parse = (lines: string[], slice: Set<string>): CharacterDef[] =>
  lines.map((l) => {
    const [id, name, subject, themes, roles] = l.split("|").map((s) => s.trim());
    return { id, name, subject, themes: themes.split(",").map((s) => s.trim()).filter(Boolean), roles: roles.split(",").map((s) => s.trim()).filter(Boolean), slice: slice.has(id) };
  });

const HERO_SLICE = new Set(["chr_knight_pim", "chr_fox_courier", "chr_ranger_girl", "chr_young_mage", "chr_robot_scout", "chr_cat_rogue", "chr_dwarf_miner", "chr_spirit_wisp", "chr_frog_samurai", "chr_snow_scout"]);

export const HEROES: CharacterDef[] = parse([
  "chr_knight_pim | Small Knight | a small knight in silver armour with a red plume and a short sword | fantasy,medieval,knight,brave | humanoid,melee",
  "chr_fox_courier | Fox Courier | an orange fox courier with a blue scarf and a satchel, holding a short staff | animal,fox,adventure,forest | animal,humanoid,melee",
  "chr_ranger_girl | Ranger Girl | a girl ranger with dark braided hair, brown skin, a green hooded cloak and a wooden bow | fantasy,forest,archer | humanoid,ranged",
  "chr_young_mage | Young Mage | a young mage boy with pale skin, a tall blue pointed hat, a star robe and a glowing wand | fantasy,magic,wizard | humanoid,caster",
  "chr_robot_scout | Robot Scout | a small round white robot with a single cyan eye, stubby legs and a blaster arm | scifi,robot,tech | robot,ranged",
  "chr_cat_rogue | Cat Rogue | a black cat rogue in a purple hood with two small daggers | animal,cat,stealth,night | animal,humanoid,melee",
  "chr_dwarf_miner | Dwarf Miner | a stout dwarf miner with a red beard, a helmet lamp and a pickaxe | fantasy,mine,cave,dwarf | humanoid,melee",
  "chr_spirit_wisp | Spirit Child | a small glowing spirit child made of pale blue light with a leaf crown | spirit,magic,ghostly,gentle | spirit,floating,caster",
  "chr_frog_samurai | Frog Samurai | a green frog samurai in red lacquered armour with a katana | animal,frog,samurai,swamp | animal,humanoid,melee",
  "chr_snow_scout | Snow Scout | a boy with tan skin in a fur-lined parka and goggles holding an ice axe | snow,winter,explorer | humanoid,melee",
  "chr_pirate_captain | Pirate Girl | a girl pirate captain with curly red hair, a tricorn hat and a cutlass | pirate,sea,beach,adventure | humanoid,melee",
  "chr_space_cadet | Space Cadet | a space cadet with dark skin in a white and orange spacesuit with a clear bubble helmet and a ray gun | scifi,space,astronaut | humanoid,ranged",
  "chr_bunny_monk | Bunny Monk | a white bunny monk in an orange robe with a wooden staff | animal,rabbit,monk,temple | animal,humanoid,melee",
  "chr_paladin | Paladin | a tall paladin woman with brown skin in gold and white armour with a hammer and round shield | fantasy,holy,knight | humanoid,melee,shield",
  "chr_witch_apprentice | Witch Apprentice | a girl witch apprentice with green hair, a crooked black hat and a broom | magic,witch,spooky | humanoid,caster",
  "chr_steam_mechanic | Steam Mechanic | a girl mechanic with goggles, overalls and a giant wrench | steampunk,factory,tech | humanoid,melee",
  "chr_desert_nomad | Desert Nomad | a desert nomad in sand-coloured wraps with a curved scimitar | desert,nomad,sand | humanoid,melee",
  "chr_jungle_explorer | Jungle Explorer | an explorer with a pith helmet, khaki clothes and a machete | jungle,explorer,adventure | humanoid,melee",
  "chr_little_viking | Little Viking | a little viking with blond braids, a horned helmet and an axe | viking,snow,warrior | humanoid,melee",
  "chr_bard | Bard | a cheerful bard with a feathered cap and a lute | music,fantasy,village | humanoid,caster",
  "chr_ninja | Ninja | a small ninja in a dark blue suit with a red headband and shuriken | ninja,stealth,night | humanoid,ranged,melee",
  "chr_owl_scholar | Owl Scholar | a brown owl scholar with round glasses and a spellbook | animal,owl,library,magic | animal,caster",
  "chr_bear_warrior | Bear Warrior | a brown bear warrior with leather armour and a big club | animal,bear,forest,strong | animal,humanoid,melee",
  "chr_mouse_knight | Mouse Knight | a tiny mouse knight with a needle sword and a thimble helmet | animal,mouse,knight,tiny | animal,humanoid,melee",
  "chr_mech_pilot | Mech Pilot | a small round mech suit with a kid pilot visible in the cockpit and a drill arm | scifi,mech,robot | robot,melee",
  "chr_android | Android | a sleek teal android girl with glowing lines and an energy blade | scifi,android,future | robot,humanoid,melee",
  "chr_candy_kid | Candy Kid | a kid with pink pigtails in a candy-striped outfit holding a giant lollipop | candy,sweet,playful | humanoid,melee",
  "chr_diver | Deep Diver | a diver in a brass diving helmet and suit with a harpoon | underwater,sea,diver | humanoid,ranged",
  "chr_ghost_kid | Ghost Kid | a friendly little ghost with a tiny lantern | ghost,spooky,haunted | spirit,floating",
  "chr_flame_sprite | Flame Sprite | a little flame spirit with a smiling face and ember hands | fire,volcano,spirit | spirit,floating,caster",
  "chr_crystal_golem | Crystal Golem | a small friendly golem made of purple crystal | crystal,golem,cave | construct,melee",
  "chr_farm_girl | Farm Girl | a farm girl with freckles, straw hat and overalls holding a pitchfork | farm,rural,village | humanoid,melee",
  "chr_detective | Detective | a detective in a long coat and hat with a magnifying glass | city,mystery,noir | humanoid",
  "chr_chef | Chef Hero | a tall thin adult woman cook, clean-shaven face, dark hair tied back under a tall white hat, in a white jacket, a striped green apron and checked grey trousers, swinging a frying pan | cooking,village,funny | humanoid,melee",
  "chr_druid | Druid | an elder druid woman with grey hair, leafy robes and an antler staff | nature,forest,magic | humanoid,caster",
  "chr_samurai_girl | Samurai Girl | a samurai girl with a black ponytail, blue armour and a katana | samurai,temple,warrior | humanoid,melee",
  "chr_turtle_guard | Turtle Guard | a sturdy turtle with a shell shield and a spear | animal,turtle,beach,shield | animal,humanoid,shield",
  "chr_penguin_courier | Penguin Courier | a penguin courier with a red scarf and a mail bag | animal,penguin,snow | animal,humanoid",
  "chr_alien_kid | Alien Kid | a small green alien kid with antennae in a silver suit with a ray gun | alien,scifi,cute | humanoid,ranged",
  "chr_shadow_knight | Shadow Knight | a dark knight in black armour with purple glowing eyes and a greatsword | dark,shadow,knight | humanoid,melee",
  "chr_cyber_runner | Cyber Runner | a runner with neon visor, a hoodie and light boots | cyberpunk,city,neon | humanoid,ranged",
  "chr_sky_pilot | Sky Pilot | an aviator girl with leather cap, goggles and a scarf holding a wrench | sky,aviator,adventure | humanoid,melee",
], HERO_SLICE);

const NPC_SLICE = new Set(["npc_village_elder", "npc_merchant", "npc_blacksmith", "npc_child", "npc_guard"]);

export const NPCS: CharacterDef[] = parse([
  "npc_village_elder | Village Elder | an old village elder with a long white beard, a walking stick and a green robe | village,elder,wise | humanoid,elder",
  "npc_merchant | Merchant | a plump merchant with a big backpack of goods and a coin purse | village,shop,merchant | humanoid,merchant",
  "npc_blacksmith | Blacksmith | a burly blacksmith woman with brown skin, a leather apron and a hammer | village,smith,craft | humanoid,merchant",
  "npc_child | Village Child | a little child with a red cap holding a paper windmill | village,child,playful | humanoid,child",
  "npc_guard | Town Guard | a town guard in blue tabard and helmet with a spear | village,guard,soldier | humanoid,guard",
  "npc_baker | Baker | a baker with flour on his apron holding a loaf of bread | village,food,shop | humanoid,merchant",
  "npc_innkeeper | Innkeeper | a cheerful innkeeper woman with a tray of mugs | village,inn,tavern | humanoid,merchant",
  "npc_farmer | Farmer | an old farmer with a straw hat and a pitchfork | farm,village,rural | humanoid",
  "npc_fisherman | Fisherman | a fisherman in a yellow raincoat with a fishing rod | beach,sea,fishing | humanoid",
  "npc_scholar | Scholar | a scholar with spectacles and a pile of books | library,scholar,wise | humanoid,scholar",
  "npc_librarian | Librarian | a tall thin librarian with a bun and a lantern | library,books,quiet | humanoid,scholar",
  "npc_wizard_elder | Old Wizard | an old wizard with a long grey beard, purple robe and a crooked staff | magic,wizard,wise | humanoid,elder,caster",
  "npc_healer | Healer | a healer woman with dark skin in white robes holding a potion | healer,temple,kind | humanoid,healer",
  "npc_priestess | Priestess | a temple priestess with a golden headdress and incense | temple,sacred,priest | humanoid",
  "npc_king | Old King | a small round king with a crown and a red cape | castle,royal,king | humanoid,royal",
  "npc_queen | Queen | a tall queen with a silver crown and a blue gown | castle,royal,queen | humanoid,royal",
  "npc_princess | Princess | a young princess with a tiara and a pink dress | castle,royal | humanoid,royal",
  "npc_jester | Jester | a jester with a bell hat juggling balls | castle,funny,performer | humanoid",
  "npc_knight_captain | Knight Captain | a knight captain with a moustache and a blue cape | castle,knight,guard | humanoid,guard",
  "npc_ghost_lady | Ghost Lady | a pale translucent ghost lady in an old-fashioned dress | ghost,haunted,sad | spirit,floating,ghost",
  "npc_ghost_sailor | Ghost Sailor | a translucent ghost sailor with a pipe | ghost,sea,haunted | spirit,floating,ghost",
  "npc_gravekeeper | Gravekeeper | a hunched gravekeeper with a shovel and a lantern | crypt,graveyard,spooky | humanoid",
  "npc_witch | Swamp Witch | an old swamp witch with a warty nose and a ladle | swamp,witch,magic | humanoid,caster,merchant",
  "npc_hermit | Hermit | a hermit with a patched cloak and a long staff | mountain,hermit,wise | humanoid,elder",
  "npc_miner | Miner | a miner with a helmet lamp and a sack of ore | cave,mine,worker | humanoid",
  "npc_explorer | Explorer | an explorer with a map and a compass | adventure,explorer | humanoid",
  "npc_nomad_trader | Nomad Trader | a desert trader with a camel-hair cloak and rugs | desert,trader,merchant | humanoid,merchant",
  "npc_pirate | Old Pirate | an old pirate with an eyepatch, a peg leg and a parrot | pirate,beach,sea | humanoid",
  "npc_mermaid | Mermaid | a mermaid with teal hair and a pearl necklace, upright on her tail | underwater,sea,magic | humanoid,floating",
  "npc_robot_helper | Helper Robot | a boxy friendly helper robot with a screen face | scifi,robot,helper | robot",
  "npc_scientist | Scientist | a scientist with wild white hair, a lab coat and a beaker | lab,science,quirky | humanoid,scholar",
  "npc_astronaut | Astronaut | a veteran astronaut with a helmet under arm | space,astronaut | humanoid",
  "npc_mechanic | Mechanic | a mechanic with oil stains and a wrench | factory,tech,worker | humanoid,merchant",
  "npc_alien_envoy | Alien Envoy | a tall slender alien envoy with large eyes and a robe | alien,diplomat,strange | humanoid",
  "npc_cat_shopkeeper | Cat Shopkeeper | a fat orange cat shopkeeper with a little apron | animal,cat,shop | animal,merchant",
  "npc_dog_guard | Dog Guard | a dog guard in a red uniform with a spear | animal,dog,guard | animal,guard",
  "npc_frog_sage | Frog Sage | an old frog sage meditating with a long beard | animal,frog,swamp,wise | animal,elder",
  "npc_owl_mentor | Owl Mentor | an old owl mentor with a cane | animal,owl,forest,wise | animal,elder",
  "npc_squirrel_courier | Squirrel Courier | a squirrel courier with letters | animal,squirrel,forest | animal",
  "npc_mole_digger | Mole Digger | a mole with a shovel and miner hat | animal,mole,cave | animal",
  "npc_sheep_farmer | Sheep Villager | a fluffy sheep villager with a shawl | animal,sheep,farm | animal",
  "npc_penguin_chef | Penguin Chef | a penguin chef with a fish | animal,penguin,snow,cook | animal,merchant",
  "npc_candy_vendor | Candy Vendor | a candy vendor with a striped apron and a tray of sweets | candy,sweet,shop | humanoid,merchant",
  "npc_gingerbread | Gingerbread Villager | a gingerbread villager with icing buttons | candy,cookie | humanoid",
  "npc_sky_captain | Airship Captain | an airship captain with a big coat and a spyglass | sky,airship,captain | humanoid",
  "npc_city_vendor | Street Vendor | a street vendor with a hot food cart apron | city,food,vendor | humanoid,merchant",
  "npc_noble_lady | Noble Lady | a noble lady with a parasol | city,noble,rich | humanoid",
  "npc_old_woman | Grandmother | a kind grandmother with knitting | village,elder,kind | humanoid,elder",
  "npc_twins | Twin Children | two small twin children holding hands | village,children,playful | humanoid,child",
  "npc_bard_npc | Wandering Minstrel | a minstrel with a flute and a feathered hat | music,village,performer | humanoid",
  "npc_monk | Old Monk | an old bald monk with prayer beads | temple,monk,calm | humanoid,elder",
], NPC_SLICE);
