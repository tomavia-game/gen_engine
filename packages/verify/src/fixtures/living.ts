import { parseSpec, type GameSpec } from "@gen/spec";

const act = (d: string, ref: string, n = 0, text = "") => ({ do: d, ref, n, at: "", text });
const person = (personality: string) => ({ personality, voice: "Short and plain.", wants: "The mill to turn again." });

function hollin(view: "top" | "side"): GameSpec {
  const top = view === "top";
  return parseSpec({
    version: 1,
    meta: { title: top ? "Smoke over Hollin" : "The Hollin Climb", tagline: "Bring the miller her ledger before the raiders burn the road.", synopsis: "Raiders took the mill road. Orla, the miller, needs her ledger back and someone to drive them out.", seed: 41, view, render: "2d", tone: "plain", minutes: 10, difficulty: "relaxed", guidance: "goal" },
    brief: { loop: "Search, fight, return.", fantasy: "Be the one the village trusts.", twist: "People remember what you do.", checklist: [] },
    look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "cozy", explore: "cozy", combat: "tense", boss: "epic" } },
    player: { name: "Tam", look: { tags: "young courier with a satchel" }, abilities: top ? ["dash"] : ["double_jump"], jump: 4, speed: 4, primary: "staff" },
    weapons: [{ id: "staff", name: "Ash Staff", kind: "melee_swing", damage: 4, speed: 4, range: 3 }],
    enemies: [
      { id: "raider", name: "Raider", archetype: "walker", look: { tags: "raider in a leather coat" }, toughness: 1, speed: 2, power: 1 },
      { id: "dog", name: "Raider's Dog", archetype: top ? "charger" : "walker", look: { tags: "thin grey dog" }, toughness: 1, speed: 2, power: 1 },
    ],
    bosses: [{ id: "rusk", name: "Rusk", title: "Leader of the raiders", look: { tags: "tall raider with a torch" }, toughness: 1, phases: [{ untilHpPct: 0, attacks: [{ pattern: "charge" }] }] }],
    npcs: [
      {
        id: "orla", name: "Orla", role: "miller", look: { tags: "miller with flour on her sleeves" }, bible: person("Careful with people she does not know."), region: "village", at: "mill_door", dialogue: "orla_talk",
        memory: { minds: ["harm", "theft", "help"], tells: ["pell"], leaves: false, gift: "charm", lines: [{ regard: "cold", text: "I heard what you did." }, { regard: "hates", text: "Say what you came to say, then go." }, { regard: "warm", text: "Good to see you, Tam." }, { regard: "loyal", text: "You kept your word to me." }] },
      },
      {
        id: "pell", name: "Pell", role: "carter", look: { tags: "old carter with a straw hat" }, bible: person("Talks to everyone."), region: "village",
        memory: { minds: ["harm", "kindness", "theft"], tells: [], leaves: true, gift: "", lines: [{ regard: "warm", text: "Orla says you did right by her." }] },
      },
    ],
    items: [
      { id: "honey", name: "Honey", kind: "quest", desc: "", look: { tags: "jar of honey" } },
      { id: "ledger", name: "Mill Ledger", kind: "quest", desc: "", look: { tags: "worn leather ledger" } },
      { id: "balm", name: "Orla's Balm", kind: "heal", desc: "", look: { tags: "small tin of balm" }, n: 40 },
      { id: "charm", name: "Millstone Charm", kind: "quest", desc: "", look: { tags: "small stone charm on a cord" } },
    ],
    objects: [{ id: "pell_crate", type: "chest", name: "Pell's Crate", region: "village", item: "balm", owner: "pell" }],
    regions: [
      {
        id: "village", name: "Hollin", biome: "village", layout: top ? "top_town" : "side_linear", size: "S", difficulty: 1, palette: "misty_morning",
        landmarks: [{ id: "mill_door", name: "Mill Door", tags: "door of a stone mill" }], enemies: [],
        beats: [{ beat: "npc", ref: "orla" }, { beat: "treasure", ref: "honey" }, { beat: "npc", ref: "pell" }, { beat: "exit" }],
        connections: [{ to: "mill_road" }],
      },
      {
        id: "mill_road", name: "The Mill Road", biome: "forest", layout: top ? "top_overworld" : "side_linear", size: "S", difficulty: 2, palette: "misty_morning",
        landmarks: [], enemies: [{ enemy: "raider", weight: 2 }, { enemy: "dog", weight: 1 }],
        beats: [{ beat: top ? "ambush" : "platforming" }, { beat: "secret" }, { beat: "treasure", ref: "ledger" }, { beat: "exit" }], connections: [{ to: "village" }, { to: "ford" }],
      },
      {
        id: "ford", name: "The Ford", biome: "forest", layout: top ? "top_arena" : "side_arena", size: "S", difficulty: 2, palette: "misty_morning", boss: "rusk",
        landmarks: [], enemies: [], beats: [{ beat: "boss", ref: "rusk" }], connections: [{ to: "mill_road" }],
      },
    ],
    quests: [{
      id: "the_road", title: "The Mill Road", desc: "Raiders hold the road and Orla cannot open the mill.", main: true, auto: true,
      stages: [
        { text: "Bring Orla the honey", objective: { type: "deliver", ref: "honey", to: "orla", n: 1 }, then: [] },
        { text: "Bring Orla the Mill Ledger", objective: { type: "deliver", ref: "ledger", to: "orla", n: 1 }, then: [] },
        { text: "Talk to Orla", objective: { type: "talk", ref: "orla", to: "", n: 1 }, then: [] },
        { text: "Defeat Rusk at the Ford", objective: { type: "defeat", ref: "rusk", to: "", n: 1 }, then: [act("scar", "mill_mended")] },
        { text: "Tell Orla that the road is clear", objective: { type: "talk", ref: "orla", to: "", n: 1 }, then: [] },
      ],
      rewards: [], next: "",
    }],
    dialogues: [{ id: "orla_talk", starts: [{ if: [], node: "a" }], nodes: [{ id: "a", who: "orla", text: "Rusk's people took the road last night.", next: "end" }] }],
    rules: [
      { id: "fire", on: "item_collected", ref: "ledger", n: 0, if: [], do: [act("scar", "road_fire")], once: true },
      { id: "friend", on: "regard_reached", ref: "orla", n: 2, if: [], do: [act("set_flag", "orla_trusts")], once: true },
      { id: "ash", on: "scarred", ref: "road_fire", n: 0, if: [{ test: "scarred", ref: "road_fire", op: "is", n: 0 }], do: [act("set_flag", "road_burned")], once: true },
      { id: "thanks", on: "quest_stage", ref: "the_road", n: 4, if: [{ test: "flag", ref: "orla_trusts", op: "is", n: 0 }, { test: "flag", ref: "road_burned", op: "is", n: 0 }], do: [act("toast", "", 0, "Orla has opened the mill for you.")], once: true },
    ],
    scars: [
      { id: "road_fire", region: "mill_road", kind: "burned", text: "The raiders set the road on fire." },
      { id: "mill_mended", region: "village", kind: "rebuilt", text: "The mill turns again." },
    ],
    start: "village",
    win: { kind: "quest", ref: "the_road", text: "The road is clear and the mill turns again." },
    lose: { text: "Tam fell on the road." },
    text: { goal: "Drive the raiders off the mill road so that Orla can open the mill.", intro: ["Raiders came to Hollin last night."], hints: [] },
  });
}

export const livingTop = (): GameSpec => hollin("top");
export const livingSide = (): GameSpec => hollin("side");
