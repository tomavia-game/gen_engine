import { PLAYER_AT, SPOTS, entity } from "./mocks";
import { FIXTURES } from "@gen/spec/fixtures";
import { Flag, type AssetDef, type EndingView, type GameSpec, type HudDesign, type PowerView, type RegardView, type ResolvedAssets, type ShapeView, type Signature, type SimState } from "@gen/spec";
import type { ScenarioSetup } from "./mocks";

interface Person { id: string; name: string; role: string; art: string }

export interface World {
  id: string;
  design: HudDesign;
  title: string;
  tagline: string;
  synopsis: string;
  goal: string;
  places: [string, string, string];
  step: string;
  toward: string;
  count: { n: number; of: number };
  side: string;
  boss: [string, string];
  news: [string, string];
  said: string;
  asks: [string, string];
  people: Person[];
  power: { name: string; rule: string; view: Omit<PowerView, "name" | "on" | "ready" | "state"> & Partial<Pick<PowerView, "on" | "ready" | "state">> };
  shape: ShapeView["kind"] | null;
  ending: EndingView;
  scene: { far: string; mid: string; near: string; sky: string; grade: string };
}

const bg = (biome: string, a: string, b: string, c: string, sky: string, grade: string): World["scene"] => ({ far: `../backdrop/${biome}/bg_${a}.webp`, mid: `../backdrop/${biome}/bg_${b}.webp`, near: `../backdrop/${biome}/bg_${c}.webp`, sky, grade });
const same = (biome: string, sky: string, grade: string) => bg(biome, `${biome}_far`, `${biome}_mid`, `${biome}_near`, sky, grade);
const who = (id: string, name: string, role: string, art: string): Person => ({ id, name, role, art });

export const WORLDS: readonly World[] = [
  {
    id: "submarine",
    design: { motif: "instrument", gauge: "dial", face: "wide", place: "bottom", motion: "mechanical", ink: "#e9e2cf", paper: "#10191a", accent: "#e0a43c", words: { health: "Hull", power: "Pumps" } },
    title: "Below Crush Depth", tagline: "The Marrow has nine minutes of air.", synopsis: "The research boat Marrow is flooding from the stern and her captain has locked himself in the reactor room.",
    goal: "Get the reactor running again before the Marrow sinks past the depth her hull can take.",
    places: ["Pump Room", "Reactor Deck", "Forward Tubes"], step: "Close the flood valve in the pump room.", toward: "the flood valve", count: { n: 1, of: 3 }, side: "Find Ida's torch",
    boss: ["Captain Orlov", "Locked in the reactor room"], news: ["Pump Room", "Two pumps are still running."], said: "He shut the door behind him and flooded the corridor. There were six of us in it.", asks: ["Who is still alive?", "Can the pumps clear it?"],
    people: [who("p1", "Ida Marsh", "Engineer", "chr_fb_ferry_mechanic"), who("p2", "Captain Orlov", "Commander", "chr_m_captain"), who("p3", "Dr. Weil", "Ship's doctor", "chr_m_doctor"), who("p4", "Tomas", "Diver", "chr_m_dockworker")],
    power: { name: "Pump", rule: "Move water from one room to another.", view: { power: "pour", substance: "water", use: "hold", limit: "meter", fill: 0.62, on: true } },
    shape: "clock", ending: { id: "e", title: "The Marrow surfaces", text: "Ida brought the boat up with four people alive. Orlov is still down there.", tone: "mixed", why: ["You closed the flood valve in time.", "You left Orlov behind the door."] },
    scene: same("sewer", "#0b1c1d", "saturate(.5) brightness(.62) hue-rotate(20deg) contrast(1.15)"),
  },
  {
    id: "heist",
    design: { motif: "blueprint", gauge: "cells", face: "mono", place: "corners", motion: "snap", ink: "#e6eff5", paper: "#12365c", accent: "#ffc247", words: { health: "Nerve" } },
    title: "The Ninth Floor", tagline: "Four people, one night, no second try.", synopsis: "Halloran Bank kept your sister's house. Tonight you take the deeds back out of its vault.",
    goal: "Take the deeds out of the vault on the ninth floor and leave without a name on camera.",
    places: ["Loading Dock", "Ninth Floor", "Lift Shaft"], step: "Read the guard rota in the security office.", toward: "the security office", count: { n: 2, of: 4 }, side: "Cut the lobby camera",
    boss: ["Halloran's Man", "Head of security"], news: ["Loading Dock", "The night guard changes at two."], said: "The lift stops at eight after midnight. Whoever goes to nine walks the last floor in the dark.", asks: ["Who carries the keys?", "What about the cameras?"],
    people: [who("p1", "Nell Brandt", "Safe cracker", "chr_m_businesswoman"), who("p2", "Dov", "Driver", "chr_fb_period_wheelman"), who("p3", "Priya", "Inside the bank", "chr_m_office_worker"), who("p4", "Sergeant Cole", "Night watch", "chr_fb_police_sergeant")],
    power: { name: "Ceiling Walk", rule: "Turn gravity over and walk on the ceiling.", view: { power: "gravity_flip", use: "tap", limit: "charges", fill: 0.66, charges: { n: 2, of: 3 }, ready: true } },
    shape: "heist", ending: { id: "e", title: "Out by the front door", text: "You walked out with the deeds under your coat. Priya lost her job the next morning.", tone: "mixed", why: ["You chose the lift shaft.", "You let Priya open the door."] },
    scene: same("downtown", "#16283f", "saturate(.45) brightness(.6) contrast(1.1)"),
  },
  {
    id: "case",
    design: { motif: "dossier", gauge: "count", face: "slab", place: "right", motion: "still", ink: "#221c15", paper: "#e7dcc3", accent: "#a5281b", words: { health: "Health" } },
    title: "The Drowned Clerk", tagline: "Somebody at Pier Nine is lying.", synopsis: "A records clerk was pulled out of the harbour with his pockets full of coins and his own case file missing.",
    goal: "Find out who put Arthur Pell in the water, and name them before the inquest closes.",
    places: ["Pier Nine", "Records Hall", "The Anchor"], step: "Ask the bartender who Pell was drinking with.", toward: "the bartender", count: { n: 1, of: 2 }, side: "Return the widow's ring",
    boss: ["Joss Harrow", "Dock foreman"], news: ["The Anchor", "Pell drank here every Thursday."], said: "He paid for everybody that night. A clerk. I asked him where he got it and he stopped smiling.", asks: ["Who sat with him?", "What time did he leave?"],
    people: [who("p1", "Vera Lind", "Bartender", "chr_fb_cloche_shopper"), who("p2", "Joss Harrow", "Foreman", "chr_fb_flat_cap_docker"), who("p3", "Mrs. Pell", "Widow", "chr_fb_mourner"), who("p4", "Mr. Finch", "Bookkeeper", "chr_fb_bookkeeper")],
    power: { name: "Go Back", rule: "Step back to where you stood a moment ago.", view: { power: "recall", use: "tap", limit: "cooldown", fill: 0.4 } },
    shape: "case", ending: { id: "e", title: "The wrong man", text: "Harrow went to prison for it. Finch sold the records hall that spring.", tone: "dark", why: ["You named Joss Harrow.", "You never found the second ledger."] },
    scene: same("harbor", "#5d6a70", "saturate(.35) brightness(.68) sepia(.25)"),
  },
  {
    id: "station",
    design: { motif: "signal", gauge: "pulse", face: "mono", place: "corners", motion: "flicker", ink: "#d8e8df", paper: "#070c0b", accent: "#5fe39a", words: { power: "Signal" } },
    title: "Dead Air", tagline: "The station is still broadcasting.", synopsis: "Relay Six went silent in March. Last night it called your name for four hours.",
    goal: "Reach the transmitter on Relay Six and switch it off before it finishes the message.",
    places: ["Relay Six", "Antenna Deck", "Crew Quarters"], step: "Restore power to the antenna deck.", toward: "the breaker room", count: { n: 0, of: 1 }, side: "Hear the last three recordings",
    boss: ["The Operator", "Still at the desk"], news: ["Antenna Deck", "Something is moving outside the hull."], said: "I can hear you breathing on the line. You have been breathing on it since March.", asks: ["Who is this?", "Where is the crew?"],
    people: [who("p1", "Okafor", "Technician", "chr_fb_colony_tech"), who("p2", "The Operator", "Relay Six", "chr_fb_elder_colonist"), who("p3", "Reyes", "Medic", "chr_fb_station_medic"), who("p4", "Baum", "Cargo", "chr_fb_cargo_worker")],
    power: { name: "Hold Still", rule: "Everything but you stops on the pulse.", view: { power: "time_stop", use: "beat", limit: "cooldown", fill: 1, beatIn: 0.55, beatEvery: 2 } },
    shape: "clock", ending: { id: "e", title: "Silence", text: "The transmitter is off. Okafor's last recording is dated tomorrow.", tone: "dark", why: ["You let the message play to the end."] },
    scene: same("space_station", "#05090c", "saturate(.35) brightness(.5) contrast(1.25)"),
  },
  {
    id: "barricade",
    design: { motif: "stencil", gauge: "cells", face: "stencil", place: "left", motion: "snap", ink: "#f0ead8", paper: "#26281f", accent: "#e2a21f", words: { health: "Health", power: "Fuel" } },
    title: "Hold Kessler Street", tagline: "Nobody is coming until Sunday.", synopsis: "The evacuation left Kessler Street behind with forty people, one generator and a wall made of buses.",
    goal: "Keep the generator on Kessler Street running until the convoy arrives on Sunday.",
    places: ["Kessler Street", "Bus Wall", "The Garage"], step: "Carry scrap to the bus wall.", toward: "the bus wall", count: { n: 3, of: 8 }, side: "Bring the twins inside",
    boss: ["The Tow Truck", "Coming through the wall"], news: ["Night two", "They come from the garage side."], said: "I can weld you one more gate. After that we are burning furniture.", asks: ["What do you need?", "How long until dark?"],
    people: [who("p1", "Marta", "Welder", "chr_fb_settler_mechanic"), who("p2", "Old Bill", "Scrap trader", "chr_fb_scrap_trader"), who("p3", "Dane", "Lookout", "chr_fb_wanderer"), who("p4", "Ros", "Medic", "chr_fb_drifter")],
    power: { name: "Pour Oil", rule: "Lay oil on the ground, then light it.", view: { power: "pour", substance: "oil", use: "hold", limit: "meter", fill: 0.28, second: { power: "pour", substance: "fire" } } },
    shape: "hold", ending: { id: "e", title: "Sunday", text: "The convoy found thirty one people behind the buses. They asked who had been in charge.", tone: "bright", why: ["The generator never stopped.", "You brought the twins inside."] },
    scene: same("suburbs", "#8d7550", "saturate(.35) brightness(.55) sepia(.4) contrast(1.1)"),
  },
  {
    id: "smugglers",
    design: { motif: "ledger", gauge: "count", face: "serif", place: "top", motion: "ease", ink: "#1f2a24", paper: "#eee7d5", accent: "#9c3b2a", words: { health: "Health" } },
    title: "What Marlow Owes", tagline: "Every debt in this port has a name on it.", synopsis: "Your father died owing the Castellane family for a boat you have never seen. They would like it back.",
    goal: "Pay off your father's debt to the Castellanes, or take their book and burn it.",
    places: ["Customs Quay", "Fish Market", "Castellane House"], step: "Sell the crates at the fish market.", toward: "the fish market", count: { n: 4, of: 6 }, side: "Find the boat's papers",
    boss: ["Signora Castellane", "Keeper of the book"], news: ["Fish Market", "Your father's name still gets a discount."], said: "I liked your father. That is why it is only the boat and not the house.", asks: ["What did he borrow?", "Who holds the book?"],
    people: [who("p1", "Signora Castellane", "The family", "chr_fb_noblewoman"), who("p2", "Beppe", "Fisherman", "npc_fisherman"), who("p3", "Lucia", "Customs", "chr_fb_period_reporter"), who("p4", "Mr. Gray", "Bookkeeper", "chr_fb_bookkeeper")],
    power: { name: "Shrink", rule: "Make yourself small enough for the pipes.", view: { power: "size_shift", use: "tap", limit: "meter", fill: 0.85, ready: true } },
    shape: null, ending: { id: "e", title: "Paid in full", text: "The book went into the harbour with the boat. Nobody in the port has asked about it.", tone: "bright", why: ["You burned the book.", "You gave Beppe his share."] },
    scene: same("harbor", "#d8b98a", "saturate(.7) brightness(.85) sepia(.3)"),
  },
  {
    id: "temple",
    design: { motif: "carved", gauge: "column", face: "serif", place: "rim", motion: "still", ink: "#efe9dc", paper: "#2c2b28", accent: "#cfc3a4", words: { health: "Breath" } },
    title: "The Weight of Ur-Tehal", tagline: "The god is asleep under the third gate.", synopsis: "Every spring a village sends one person down to keep the god asleep. This year they sent you without telling you why.",
    goal: "Go down through the three gates and find out what the village has been feeding.",
    places: ["First Gate", "Hall of Names", "The Third Gate"], step: "Put the stone hand back on the statue.", toward: "the broken statue", count: { n: 2, of: 5 }, side: "Read the names of the last nine",
    boss: ["Ur-Tehal", "The god under the gate"], news: ["Hall of Names", "The last name on the wall is yours."], said: "They told my mother it was an honour as well. I have been down here for eleven years.", asks: ["What does it eat?", "Is there another way up?"],
    people: [who("p1", "Sena", "Sent eleven years ago", "npc_priestess"), who("p2", "The Elder", "From the village", "chr_fb_ferryman"), who("p3", "Hallim", "Guard", "chr_fb_yard_watchman"), who("p4", "Your brother", "Followed you down", "chr_fb_frontier_drifter")],
    power: { name: "Turn the Hall", rule: "Turn the hall over so the ceiling is the floor.", view: { power: "gravity_flip", use: "tap", limit: "charges", fill: 0.5, charges: { n: 1, of: 2 }, ready: true } },
    shape: null, ending: { id: "e", title: "Awake", text: "You let it wake. The village moved to the coast before the summer.", tone: "mixed", why: ["You read all nine names.", "You did not put the hand back."] },
    scene: same("temple", "#3a3a3a", "saturate(.12) brightness(.5) contrast(1.2)"),
  },
  {
    id: "clinic",
    design: { motif: "glass", gauge: "bar", face: "grotesk", place: "right", motion: "ease", ink: "#0f2230", paper: "#edf3f5", accent: "#0b7fa3", words: { power: "Shift" } },
    title: "Somnia", tagline: "You paid to forget something.", synopsis: "The Somnia clinic removes one memory for each patient. You are the first who came back to ask for it.",
    goal: "Find the memory Somnia took out of you and decide whether you want it back.",
    places: ["Ward Three", "Glass Corridor", "Archive"], step: "Follow Dr. Lien to the archive without being seen.", toward: "the archive door", count: { n: 0, of: 1 }, side: "Wake the patient in bed nine",
    boss: ["Dr. Lien", "Founder of Somnia"], news: ["Ward Three", "Your name is already on the door."], said: "You signed this yourself. You read it to me out loud, twice, and then you asked me to hurry.", asks: ["What did I forget?", "Show me the form."],
    people: [who("p1", "Dr. Lien", "Founder", "chr_m_doctor"), who("p2", "Bed Nine", "Patient", "chr_fb_night_commuter"), who("p3", "Aldous", "Porter", "chr_fb_rain_commuter"), who("p4", "Mia", "Reception", "chr_m_businesswoman")],
    power: { name: "Other Side", rule: "Cross into the clinic you remember.", view: { power: "world_swap", use: "tap", limit: "cooldown", fill: 1, ready: true } },
    shape: null, ending: { id: "e", title: "You asked for it back", text: "It was a phone call on a Tuesday. You stayed at Somnia until it got dark.", tone: "mixed", why: ["You opened your own file.", "You told Bed Nine the truth."] },
    scene: same("lab", "#cfe0e6", "saturate(.35) brightness(1.02) contrast(.95)"),
  },
  {
    id: "racers",
    design: { motif: "poster", gauge: "bar", face: "condensed", place: "corners", motion: "snap", ink: "#141210", paper: "#f2ead9", accent: "#d8321f" },
    title: "Run the Blockade", tagline: "Twelve letters. One city. No brakes.", synopsis: "The regime cut the phones, so the uprising runs on couriers. You are the last one still riding.",
    goal: "Carry the strike letters to all twelve districts before the regime closes the bridges.",
    places: ["Tannery Row", "Iron Bridge", "Radio Hill"], step: "Get the letter over the Iron Bridge.", toward: "the Iron Bridge", count: { n: 7, of: 12 }, side: "Lose the black car",
    boss: ["The Black Car", "Six cylinders of bad news"], news: ["Tannery Row", "Someone has chained the gate."], said: "They closed Radio Hill an hour ago. If you go over the roofs you might still beat the car.", asks: ["Which roofs?", "Who else is riding?"],
    people: [who("p1", "Juno", "Dispatcher", "chr_fb_race_mechanic"), who("p2", "Marek", "Printer", "chr_m_boxer"), who("p3", "The Colonel", "Police", "npc_inspector"), who("p4", "Ana", "Rider", "chr_fb_period_wheelman")],
    power: { name: "Flip", rule: "Turn gravity over in the middle of a jump.", view: { power: "gravity_flip", use: "tap", limit: "free", fill: 1, ready: true } },
    shape: "clock", ending: { id: "e", title: "Every district woke up", text: "All twelve letters arrived. The bridges closed behind you at four minutes past six.", tone: "bright", why: ["You delivered all twelve letters.", "You went back for Ana."] },
    scene: same("factory", "#c9b48e", "grayscale(.7) contrast(1.25) brightness(.9)"),
  },
  {
    id: "snow",
    design: { motif: "thread", gauge: "thread", face: "serif", place: "rim", motion: "ease", ink: "#1d2430", paper: "#f2f1ec", accent: "#b0472f" },
    title: "The Long Way to Ansa", tagline: "She said she would leave a light on.", synopsis: "You promised to bring your mother's letters to Ansa before the pass closed. That was two winters ago.",
    goal: "Cross the pass to Ansa's house and give her the letters.",
    places: ["The Pass", "Halfway House", "Ansa's Door"], step: "Follow the red posts to the halfway house.", toward: "the halfway house", count: { n: 3, of: 7 }, side: "Bury the dog",
    boss: ["The White Bear", "Hungry since October"], news: ["Halfway House", "The stove is still warm."], said: "There was a light in that window every night until February. I stopped looking after that.", asks: ["Is she still there?", "How far is it?"],
    people: [who("p1", "Tove", "Keeps the halfway house", "chr_fb_parka_villager"), who("p2", "Ansa", "Your mother's friend", "chr_fb_woodcutter"), who("p3", "Ilmar", "Trapper", "chr_fb_trapper"), who("p4", "The Priest", "From the valley", "chr_fb_mourner")],
    power: { name: "Footprints", rule: "Go back to your last footprint.", view: { power: "recall", use: "tap", limit: "cooldown", fill: 0.7 } },
    shape: null, ending: { id: "e", title: "The light", text: "Ansa read the letters twice. In the morning she asked you to stay until the thaw.", tone: "bright", why: ["You kept every letter dry."] },
    scene: same("snow", "#c7d2dc", "saturate(.45) brightness(.98)"),
  },
];

export const worldById = (id: string | null): World | undefined => WORLDS.find((w) => w.id === id);

export const EXTRAS = ["power", "beat", "heist", "job", "clock", "case", "hold", "attack", "build", "ending", "regard", "remember", "scar"] as const;
export type Extra = (typeof EXTRAS)[number];

export function powerView(w: World): PowerView {
  return { name: w.power.name, on: false, ready: false, state: 0, ...w.power.view } as PowerView;
}

const ref = (i: number) => (i === 0 ? "old_tamsin" : `p${i + 1}`);

const foesOf = (spec: Pick<GameSpec, "enemies">): string[] => spec.enemies.map((e) => e.id);

export function shapeView(w: World, kind: ShapeView["kind"], foes: readonly string[], extra?: Extra): ShapeView {
  switch (kind) {
    case "heist": {
      const job = extra === "job";
      return {
        kind, step: job ? "job" : "choose", trouble: job,
        intel: [
          { id: "rota", name: "Guard rota", desc: "One guard on nine between two and three.", found: true },
          { id: "lift", name: "Lift motor", desc: "The motor room is never locked.", found: true },
          { id: "cam", name: "Camera", desc: "It looks at the stairs, not the shaft.", found: false },
          { id: "keys", name: "Keys", desc: "Cole keeps them on his belt.", found: false },
        ],
        approaches: [
          { id: "shaft", name: "Up the lift shaft", desc: "Quiet and slow. No guards, a long fall.", chosen: job, open: job, can: !job, needs: "" },
          { id: "front", name: "Through the front door", desc: "Priya lets you in. She will be the first one they ask.", chosen: false, open: false, can: !job, needs: "" },
          { id: "roof", name: "Down from the roof", desc: "Fast. The alarm starts when the glass breaks.", chosen: false, open: false, can: false, needs: "Glass cutter" },
        ],
      };
    }
    case "clock":
      return {
        kind, what: w.id === "submarine" ? "Until the hull gives" : w.id === "racers" ? "Until the bridges close" : "Until the message ends", t: 212, of: 360, round: 1, mode: "once",
        next: { id: "b", name: w.id === "racers" ? "Radio Hill closes" : w.id === "station" ? "The antenna turns" : "The stern floods", in: 34 },
        moments: [
          { id: "a", name: w.id === "racers" ? "The printers are arrested" : w.id === "station" ? "Baum opens the airlock" : "Tomas runs out of air", at: 108, state: "saved" },
          { id: "c", name: w.id === "racers" ? "The market burns" : w.id === "station" ? "The lights go out" : "The lights fail", at: 180, state: "happened" },
          { id: "b", name: w.id === "racers" ? "Radio Hill closes" : w.id === "station" ? "The antenna turns" : "The stern floods", at: 246, state: "ahead" },
          { id: "d", name: w.id === "racers" ? "The last bridge lifts" : w.id === "station" ? "The message ends" : "The hull gives", at: 360, state: "ahead" },
        ],
      };
    case "case": {
      const all = w.people.map((p, i) => ({ npc: ref(i), name: p.name }));
      return {
        kind, question: w.id === "case" ? "Who put Arthur Pell in the water?" : "Who did it?", need: 3, ready: true, named: "",
        suspects: all.map((p, i) => ({ ...p, points: [0, 2, 0, 1][i] ?? 0, cleared: i === 2 })),
        clues: [
          { id: "boots", name: "Wet boots", text: "A size eleven, drying behind the bar.", points: ref(1), clears: [ref(2)] },
          { id: "coins", name: "The coins", text: "All from one till, all dated the same week.", points: ref(3), clears: [] },
          { id: "note", name: "A torn page", text: "Harrow's initials next to a sum Pell could never pay.", points: ref(1), clears: [] },
          { id: "ring", name: "The ring", text: "Pawned the day before he died, by his wife.", points: "", clears: [ref(2)] },
        ],
        here: true,
      };
    }
    case "hold":
      return {
        kind, round: 2, of: 5, state: extra === "attack" ? "attack" : "build", left: extra === "attack" ? 11 : 14, heart: { hp: extra === "attack" ? 90 : 320, maxHp: 400, entity: 20 }, material: 45,
        at: extra === "build" ? "p_b" : "",
        coming: foes.slice(0, 2).map((ref, i) => ({ ref, n: i ? 2 : 6 })),
        from: [{ x: 30, y: 10 }, { x: 12, y: 2 }],
        pads: [
          { id: "p_a", x: 10, y: 6, built: "gate", hp: 0.8 }, { id: "p_b", x: 18, y: 10, built: "", hp: 0 }, { id: "p_c", x: 25, y: 5, built: "spikes", hp: 0.3 }, { id: "p_d", x: 14, y: 15, built: "", hp: 0 },
        ],
        menu: [
          { build: "gate", name: "Gate", desc: "Blocks the way until it breaks.", cost: 20, can: true },
          { build: "spikes", name: "Spikes", desc: "Hurts whoever walks over it.", cost: 15, can: true },
          { build: "lamp", name: "Flood light", desc: "Slows them down while it shines.", cost: 60, can: false },
        ],
      };
  }
}

const REGARDS: Omit<RegardView, "npc">[] = [
  { n: 2, regard: "loyal", because: "You came back for them.", gone: false },
  { n: -2, regard: "hates", because: "You took what was not yours.", gone: false },
  { n: 1, regard: "warm", because: "You kept your word to the family.", gone: false },
  { n: -1, regard: "cold", because: "You broke a promise.", gone: true },
];

export function peopleView(w: World): RegardView[] {
  return w.people.map((_, i) => ({ npc: ref(i), ...REGARDS[i]! }));
}

export function dressSpec(spec: GameSpec, w: World): GameSpec {
  const names = [...w.places];
  const old = spec.npcs[0]!;
  const signature: Signature = {
    name: w.power.name, rule: w.power.rule, lesson: "", power: w.power.view.power, use: w.power.view.use, limit: w.power.view.limit, strength: 3, price: "none", twists: [], finale: "mastery",
    ...(w.power.view.substance ? { substance: w.power.view.substance } : {}),
  };
  return {
    ...spec,
    meta: { ...spec.meta, title: w.title, tagline: w.tagline, synopsis: w.synopsis, hud: { kit: "made", accent: w.design.accent, design: w.design } },
    text: { ...spec.text, goal: w.goal, intro: [w.synopsis, w.goal] },
    regions: spec.regions.map((r, i) => ({ ...r, name: names[i % names.length]! })),
    quests: spec.quests.map((x) => ({ ...x, title: x.main ? w.title : w.side })),
    npcs: [...w.people.map((p, i) => ({ ...old, id: ref(i), name: p.name, role: p.role })), ...spec.npcs.slice(1)],
    signature,
    endings: [w.ending, { ...w.ending, id: "f" }].map((e) => ({ id: e.id, title: e.title, text: e.text, tone: e.tone, if: [] })) as unknown as NonNullable<GameSpec["endings"]>,
    lose: { ...spec.lose, text: w.ending.text },
  };
}

export function dressSetup(setup: ScenarioSetup, w: World, scenarioName: string): ScenarioSetup {
  const spec = dressSpec(setup.spec, w);
  const state: SimState = structuredClone(setup.state);
  for (const q of state.quests) {
    q.title = q.main ? w.title : w.places[1];
    q.text = q.instruction = q.main ? w.step : w.side;
    if (q.main) {
      q.progress = w.count.n;
      q.goal = w.count.of;
      if (q.target) q.target.label = w.toward;
    }
  }
  state.guide = { instruction: w.step, reason: "", target: { area: state.areaId, x: SPOTS.side.far.x, y: SPOTS.side.far.y, label: w.toward } };
  if (state.boss) state.boss = { ...state.boss, name: w.boss[0], title: w.boss[1] };
  if (state.dialogue) state.dialogue = { ...state.dialogue, name: w.people[0]!.name, text: w.said, choices: state.dialogue.choices.map((c, i) => ({ ...c, enabled: true, text: w.asks[i] ?? "Leave" })) };
  if (state.shop) state.shop = { ...state.shop, npc: ref(0) };
  const events = setup.events.map((e) => {
    if (e.t === "hint") return { ...e, about: "power", text: w.power.rule };
    if (e.t === "toast") return { ...e, text: w.news[1] };
    if (e.t === "banner") return { ...e, text: w.news[0], sub: w.news[1] };
    if (e.t === "boss") return { ...e, bark: w.said.split(". ")[0]! };
    if (e.t === "quest") return { ...e, text: e.text ? w.step : "" };
    return e;
  });
  if (scenarioName !== "title" && scenarioName !== "intro") state.power = powerView(w);
  if (w.shape && scenarioName === "playing") state.shape = shapeView(w, w.shape, foesOf(spec), w.shape === "heist" ? "job" : undefined);
  return { ...setup, spec, state, events };
}

export function withExtra(setup: ScenarioSetup, w: World, extra: Extra): ScenarioSetup {
  const state: SimState = { ...setup.state };
  const events = [...setup.events];
  let spec = setup.spec;
  switch (extra) {
    case "power": state.power = { ...powerView(w), on: true }; break;
    case "beat": state.power = { ...powerView(w), use: "beat", limit: "cooldown", beatIn: 0.12, beatEvery: 2, second: { power: "world_swap" } }; break;
    case "heist": case "clock": case "case": case "hold": state.shape = shapeView(w, extra, foesOf(spec), extra); break;
    case "job": state.shape = shapeView(w, "heist", foesOf(spec), extra); break;
    case "attack": case "build": state.shape = shapeView(w, "hold", foesOf(spec), extra); break;
    case "ending": state.mode = "won"; state.ending = w.ending; break;
    case "regard": state.regard = peopleView(w); break;
    case "remember": events.push({ t: "remember", npc: ref(0), name: w.people[0]!.name, n: 1, because: "You kept your word to the family." }); break;
    case "scar": events.length = 0; events.push({ t: "scar", id: "s", region: spec.start, kind: "burned", text: "It has burned down." }); break;
  }
  if (extra !== "power" && extra !== "beat" && extra !== "regard" && !spec.signature) spec = { ...spec };
  return { ...setup, spec, state, events };
}

export function worldAssets(assets: ResolvedAssets, w: World, sizes: Record<string, Pick<AssetDef, "w" | "h" | "frames" | "file">>): ResolvedAssets {
  const out: ResolvedAssets = { ...assets, slots: { ...assets.slots }, assets: { ...assets.assets } };
  const base = Object.values(assets.assets)[0]!;
  w.people.forEach((p, i) => {
    const s = sizes[p.art];
    if (!s) return;
    out.assets[`w_${p.id}`] = { ...base, id: `w_${p.id}`, ...s, file: `../${s.file}` };
    out.slots[`npc:${ref(i)}`] = { asset: `w_${p.id}` };
  });
  return out;
}

export const NPC_AT = entity({ id: 7, kind: "npc", ref: "old_tamsin", flags: Flag.Interactable, x: PLAYER_AT.x + 1.2, y: PLAYER_AT.y });
export const WORLD_SPEC = FIXTURES.side_emberwake!;
