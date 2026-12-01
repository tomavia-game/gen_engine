/**
 * The three city biomes of open worlds (docs/OPENWORLD-ASSETS.md, list 4), in the
 * same shape as every other biome set. Signs, billboards and shopfronts carry no
 * lettering, logos or brand shapes.
 */
import type { BiomeId } from "@gen/spec";
import type { BiomeArt } from "./biomes";

export const BIOME_ART_E: Partial<Record<BiomeId, BiomeArt>> = {
  downtown: {
    theme: ["downtown", "city", "urban", "modern"], mood: "bustling", lightColor: "#ffe6b0",
    tall: ["glass tower: a slim modern glass office tower with teal windows", "street tree: a young city tree in an iron grate", "traffic light: a traffic light on a tall pole with red, amber and green lamps"],
    hanging: ["banner flags: a pair of hanging blank fabric street banners on a pole arm", "cable lights: a string of warm hanging cable lights"],
    bush: ["planter tree: a square concrete planter with a small round tree", "hedge planter: a long concrete planter with a trimmed hedge", "flower bed: a raised flower bed with red and yellow flowers"],
    rock: ["fire hydrant: a stubby yellow fire hydrant", "dumpster: a big green metal dumpster with a lid", "concrete bollard: a short round concrete bollard"],
    small: ["parking meter: a grey parking meter on a short post", "traffic cone: an orange traffic cone", "pigeons: two grey city pigeons"],
    light: ["street lamp: a tall modern street lamp with a warm glowing head", "neon shop sign: a glowing pink neon sign shaped like a star on a bracket @#ff70c0", "lit vending machine: a bright vending machine with glowing drinks @#a0e0ff"],
    container: ["cardboard boxes: a stack of taped cardboard boxes", "recycling bin: a blue recycling bin", "newspaper box: a red metal newspaper box"],
    wall: ["shop window: a shop window with goods on display and no lettering", "blank billboard: a framed billboard panel with a painted sunset scene and no words"],
    furniture: ["cafe table: a round cafe table with two metal chairs and an umbrella", "city bench: a modern slatted city bench"],
    water: ["plaza fountain: a small round plaza fountain with a jet of water", "storm drain: a puddle by a kerbside storm drain"],
    sign: ["bus stop: a bus stop shelter with a bench and a blank sign", "street sign: a green street corner signpost with blank plates"],
    structure: ["glass office block: a tall glass office building with many teal windows", "brick walk-up: a four-storey brown brick walk-up with fire escapes", "newsstand kiosk: a small green newsstand kiosk with magazines", "corner shop: a corner shop with a striped awning and big windows"],
    tex: { ground: "grey concrete foundation with rebar marks", wall: "smooth pale concrete panels with thin joints", floor: "polished pale grey stone tiles", path: "smooth dark grey asphalt" },
    platform: "a steel girder ledge with rivets and a thin concrete top",
    cap: "a clean grey concrete kerb trim, its bottom edge straight",
    backdrop: { far: "a distant skyline of tall glass towers", mid: "office blocks and apartment towers with lit windows", near: "street lamps, traffic lights and young trees" },
  },
  suburbs: {
    theme: ["suburbs", "residential", "modern", "neighbourhood"], mood: "sunny", lightColor: "#ffe8a8",
    tall: ["maple tree: a round maple tree with a green crown", "palm tree: a tall slim palm tree", "street lamp post: a simple suburban street lamp post"],
    hanging: ["porch swing: a wooden porch swing hanging on chains", "wind chime: a small hanging wind chime"],
    bush: ["round hedge: a trimmed round green hedge", "hydrangea bush: a bush of blue hydrangea flowers", "rose shrub: a shrub with pink roses"],
    rock: ["kerbside bins: two wheelie bins, green and blue, side by side", "barbecue grill: a round black kettle barbecue grill on legs", "garden boulder: a smooth decorative garden boulder"],
    small: ["garden gnome: a little garden gnome with a red hat", "lawn sprinkler: a lawn sprinkler with a fan of water", "tulip patch: a small patch of red tulips"],
    light: ["porch lamp: a porch lamp on a short post with a warm glow", "garden lights: a row of small glowing garden path lights", "lamp post: a black iron lamp post with a round glowing globe"],
    container: ["mailbox: a mailbox on a wooden post", "toy box: a plastic toy chest with a ball on top", "flower pots: three terracotta flower pots"],
    wall: ["house window: a white-framed house window with flower box", "garage door panel: a white panelled garage door section"],
    furniture: ["lawn chair: a folding striped lawn chair", "picnic table: a wooden picnic table with benches"],
    water: ["paddling pool: a small round blue paddling pool", "bird bath: a stone bird bath"],
    sign: ["street name sign: a street name sign on a post with blank plates", "yard sign: a small blank yard sign on a stake"],
    structure: ["porch house: a two-storey house with a porch and a pitched roof", "garage: a detached garage with a white door", "basketball hoop: a basketball hoop on a pole over a driveway", "trampoline: a round garden trampoline with a safety net"],
    tex: { ground: "brown garden soil with small roots", wall: "pale painted wooden fence boards", floor: "short bright green lawn grass", path: "a pale concrete garden path" },
    platform: "a white wooden picket fence top rail with a thick edge",
    cap: "a neat trimmed lawn grass fringe, its bottom edge straight",
    backdrop: { far: "rolling hills dotted with distant houses", mid: "rooftops of houses among round trees", near: "picket fences, hedges and mailboxes" },
  },
  harbor: {
    theme: ["harbor", "docks", "industrial", "waterfront", "modern"], mood: "salty", lightColor: "#ffd890",
    tall: ["dock crane: a tall yellow dock crane with a hook", "pier lamp: a tall iron pier lamp post", "radio mast: a thin steel radio mast with a red light"],
    hanging: ["cargo net: a hanging rope cargo net", "crane hook: a big hanging steel crane hook on a chain"],
    bush: ["coiled ropes: a big pile of coiled ship rope", "fishing nets: a heap of green fishing nets with floats", "tarp pile: a tarp-covered pile of cargo"],
    rock: ["bollard: a black iron mooring bollard", "oil drums: three blue oil drums", "forklift: a small yellow forklift"],
    small: ["gull on post: a white gull standing on a short wooden post", "anchor: a small rusty anchor", "life ring: an orange and white life ring"],
    light: ["harbor lamp: a dockside lamp with a caged warm glowing bulb", "signal buoy: a red signal buoy with a glowing light on top @#ff8060", "lantern hook: an iron ship lantern on a hook post"],
    container: ["fish crates: stacked wooden fish crates", "cargo crate: a big wooden cargo crate with rope", "barrels: two wooden barrels on their sides"],
    wall: ["porthole window: a round brass porthole window", "rope rack: a wall rack with coiled ropes and a life ring"],
    furniture: ["dock bench: a weathered wooden dock bench", "net table: a work table with a folded fishing net and a tackle box"],
    water: ["floating buoy: a floating red and white buoy", "pier pilings: three wooden pier pilings with barnacles"],
    sign: ["dock sign: a wooden dock sign on a post with blank boards", "warning sign: a yellow diamond warning sign with a wave symbol"],
    structure: ["warehouse: a long brick and corrugated metal warehouse", "stacked containers: stacked steel shipping containers in red, blue and green", "lighthouse: a small red and white lighthouse", "harbor office: a small harbour master's hut with a lookout window"],
    tex: { ground: "dark wet harbour concrete with algae marks", wall: "weathered red brick dock wall with iron rings", floor: "grey wooden dock planks", path: "weathered grey concrete quay slabs" },
    platform: "a wooden dock platform with thick pilings and rope bindings",
    cap: "a rusty steel quay edge strip with rivets, its bottom edge straight",
    backdrop: { far: "distant container cranes and ships on a calm sea", mid: "warehouses, containers and crane arms", near: "pilings, ropes, crates and bollards" },
  },
};
