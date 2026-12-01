/**
 * Modern characters for open worlds (docs/OPENWORLD-ASSETS.md, list 2): heroes,
 * NPCs and pedestrians, enemies and bosses. Same pose sheets and line formats as
 * characters.ts and enemies.ts. Every person is a grown adult in plain clothes
 * with no logos, brands or likeness of a real person; nothing gory.
 */
import type { BossDef, EnemyDef } from "./enemies";
import type { CharacterDef } from "./characters";

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

const chars = (lines: string[]): CharacterDef[] =>
  lines.map((l) => {
    const [id, name, subject, themes, roles] = l.split("|").map((s) => s.trim());
    return { id, name, subject, themes: list(themes), roles: list(roles) };
  });

export const MODERN_HEROES: CharacterDef[] = chars([
  "chr_m_courier | Courier | a young adult woman courier with brown skin, a red bomber jacket, a cap and a messenger bag | modern,city,courier | humanoid,melee,modern",
  "chr_m_driver | Getaway Driver | an adult man getaway driver with slicked hair, a brown leather jacket and driving gloves | modern,city,crime,driver | humanoid,ranged,modern",
  "chr_m_detective | Retired Detective | a grey-haired older woman detective in a beige trench coat with a notebook | modern,city,noir,detective | humanoid,ranged,modern",
  "chr_m_hacker | Hacker | a lanky adult hacker with glasses, a dark green hoodie and a laptop bag | modern,city,tech | humanoid,ranged,modern",
  "chr_m_boxer | Ex-Boxer | a broad adult ex-boxer with dark skin, a blue tracksuit and taped fists | modern,city,fighter | humanoid,melee,modern",
  "chr_m_ranger | Frontier Ranger | an adult frontier ranger with a tan wide-brimmed hat, a long brown duster coat and boots | modern,western,frontier,rural | humanoid,ranged,modern",
]);

export const MODERN_NPCS: CharacterDef[] = chars([
  "chr_m_mechanic | Old Mechanic | an older mechanic with a grey beard in oil-stained blue overalls holding a wrench | modern,city,garage | humanoid,npc,merchant,modern",
  "chr_m_arms_dealer | Arms Dealer | a wiry adult arms dealer with a moustache and a black leather vest over a white shirt | modern,city,crime,shop | humanoid,npc,merchant,modern",
  "chr_m_captain | Harbour Captain | a weathered harbour captain with a white beard, a navy peacoat and a captain's cap | modern,harbor,sea | humanoid,npc,modern",
  "chr_m_dockworker | Dockworker | a nervous young adult dockworker in a bright orange hi-vis vest and a knit beanie | modern,harbor,worker | humanoid,npc,modern,civilian",
  "chr_m_office_worker | Office Worker | an adult office worker in a grey suit carrying a paper coffee cup | modern,city,office | humanoid,npc,modern,civilian",
  "chr_m_tourist | Tourist | an adult tourist in a floral shirt and shorts with a camera on a strap | modern,city,tourist | humanoid,npc,modern,civilian",
  "chr_m_jogger | Jogger | an adult jogger in a bright pink running top, shorts and headphones | modern,city,park,sport | humanoid,npc,modern,civilian",
  "chr_m_food_vendor | Food Vendor | a cheerful adult street food vendor in an apron and a paper hat holding a tray | modern,city,food,shop | humanoid,npc,merchant,modern,civilian",
  "chr_m_bartender | Bartender | an adult bartender in a black waistcoat and bow tie polishing a glass | modern,city,bar,nightlife | humanoid,npc,merchant,modern",
  "chr_m_doctor | Doctor | an adult doctor in teal scrubs with a stethoscope | modern,city,medical,clinic | humanoid,npc,modern,civilian",
  "chr_m_clerk | Clerk | a skinny adult clerk in a green visor and shirt sleeves holding a clipboard | modern,city,office,shop | humanoid,npc,merchant,modern",
  "chr_m_neighbour | Elderly Neighbour | an elderly neighbour with white hair, a knitted cardigan and a wooden cane | modern,suburbs,elderly | humanoid,npc,modern,civilian",
  "chr_m_businesswoman | Businesswoman | an adult businesswoman in a navy blazer talking on a phone | modern,city,office | humanoid,npc,modern,civilian",
  "chr_m_delivery_rider | Delivery Rider | an adult delivery rider with a big square insulated backpack and a bike helmet | modern,city,delivery | humanoid,npc,modern,civilian",
]);

const enemies = (lines: string[]): EnemyDef[] =>
  lines.map((l) => {
    const [id, name, subject, theme, arch, roles] = l.split("|").map((s) => s.trim());
    return { id, name, subject, theme, archetypes: list(arch), roles: list(roles) };
  });

/** Theme `modern` maps to the three city biomes and the old town (THEME_BIOMES in jobs_ow.ts). */
export const MODERN_ENEMIES: EnemyDef[] = enemies([
  "enm_m_patrol_officer | Patrol Officer | an adult police patrol officer in a navy uniform and cap holding a baton | modern | chaser,guard | humanoid,modern,law,police",
  "enm_m_officer_pistol | Officer With Pistol | an adult police officer in a navy uniform and cap aiming a pistol | modern | shooter | humanoid,modern,law,police,gun",
  "enm_m_riot_officer | Riot Officer | an adult riot police officer in a helmet and padded armour behind a big clear shield | modern | shielded,guard | humanoid,modern,law,police",
  "enm_m_marksman | Police Marksman | an adult police marksman in a cap and vest holding a scoped rifle | modern | sniper,shooter | humanoid,modern,law,police,gun",
  "enm_m_tactical | Tactical Officer | an adult armoured tactical officer in dark padded gear, a helmet and goggles holding a short carbine | modern | shooter,brute | humanoid,modern,law,police,gun,armoured",
  "enm_m_enforcer | Gang Enforcer | a broad adult gang enforcer in a sharp purple suit with knuckle dusters | modern | chaser,brute | humanoid,modern,gang,criminal",
  "enm_m_gang_shooter | Gang Shooter | an adult gang member in a dark suit and sunglasses firing a pistol | modern | shooter | humanoid,modern,gang,criminal,gun",
  "enm_m_dock_bruiser | Dock Bruiser | a burly adult dock gang bruiser in a yellow rain slicker swinging a cargo hook | modern | charger,chaser | humanoid,modern,gang,criminal,harbor",
  "enm_m_biker | Biker | an adult biker gang member in a sleeveless denim vest with a bandana swinging a chain | modern | chaser,charger | humanoid,modern,gang,criminal",
  "enm_m_security_guard | Security Guard | an adult corporate security guard in a grey uniform with a riot shield and a radio | modern | shielded,guard | humanoid,modern,security",
  "enm_m_raider | Wasteland Raider | an adult wasteland raider in patched leather and goggles swinging a metal pipe | modern | chaser,charger | humanoid,modern,raider,wasteland",
  "enm_m_mercenary | Mercenary | an adult mercenary in khaki fatigues, a cap and a vest holding a rifle | modern | shooter,sniper | humanoid,modern,raider,gun",
  "enm_m_shadow_imp | Shadow Imp | a small inky shadow imp with glowing white eyes and wispy edges | night | chaser,swarm | spirit,night",
  "enm_m_gloom_wolf | Gloom Wolf | a dark grey wolf with glowing pale yellow eyes and smoky fur | night | chaser,charger | quadruped,night",
  "enm_m_bog_wisp | Bog Wisp | a sickly green will-o-wisp with a long trailing tail of light | swamp | flyer,orbiter | flying,spirit,night",
  "enm_m_ash_hound | Ash Hound | a lean grey hound with smouldering ember-flecked fur and glowing orange eyes | fire | chaser,charger | quadruped,fire,night",
]);

const bosses = (lines: string[]): BossDef[] =>
  lines.map((l) => {
    const [id, name, subject, theme, pat, roles] = l.split("|").map((s) => s.trim());
    return { id, name, subject, theme, patterns: list(pat), roles: list(roles) };
  });

export const MODERN_BOSSES: BossDef[] = bosses([
  "bos_m_crime_boss | Crime Boss | a tall adult crime boss in a mirrored purple gown with a jewelled cane that crackles with energy | modern | aimed_burst,summon,fan | humanoid,caster,modern,gang",
  "bos_m_police_chief | Corrupt Police Chief | a heavy-set adult police chief in a long navy coat and peaked cap with a megaphone | modern | summon,aimed_burst,charge | humanoid,modern,law,police",
  "bos_m_warlord | Gang Warlord | a hulking adult gang warlord in an armoured vest with spiked shoulder pads and a sledgehammer | modern | slam,charge,enrage | humanoid,giant,modern,gang",
  "bos_m_mech_exec | Mech Executive | an adult executive in a business suit piloting a tall two-legged walking mech suit with cannon arms | modern | laser_sweep,aimed_burst,charge | robot,giant,modern,corporate",
  "bos_m_hollow_king | Hollow Bronze King | a towering hollow suit of blackened bronze armour with an empty chest that glows orange | fire | slam,sweep_melee,ring | construct,giant,fantasy",
  "bos_m_cave_worm | Giant Cave Worm | a giant pale cave worm with a ringed body and a round toothy maw | cave | leap,spikes,charge | serpent,giant",
]);
