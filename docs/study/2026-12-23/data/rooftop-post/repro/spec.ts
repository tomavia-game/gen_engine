import { readFileSync } from "node:fs";
export interface Opt { abil: string[]; weapon: boolean; time: number; enemies: boolean; objs: boolean; seed: number; start: string[]; vertical: number; }
const L = (t: string) => ({ tags: t });
export function rooftop(o: Partial<Opt> = {}): any {
  const p: Opt = { abil: ["dash", "double_jump", "glide", "ground_pound"], weapon: false, time: 0, enemies: false, objs: true, seed: 12345, start: ["wall_jump"], vertical: 2, ...o };
  const b = JSON.parse(readFileSync("docs/study/2026-12-14-b/bundles/clockwork-mouse.json", "utf8")); const s = structuredClone(b.spec ?? b);
  const R = [["pier_street", "Pier Street"], ["lantern_lane", "Lantern Lane"], ["market_steps", "Market Steps"], ["washline_row", "Washline Row"], ["clock_tower", "Clock Tower"]];
  s.meta = { ...s.meta, title: "Rooftop Post", seed: p.seed, sim: 3, gen: undefined, difficulty: "tough" }; delete s.meta.gen;
  s.brief.checklist = [];
  s.player = { ...s.player, name: "Zippy Vega", abilities: p.start, primary: p.weapon ? "coil_spring" : "", hp: 1 };
  s.weapons = p.weapon ? s.weapons : [];
  s.bosses = []; s.behaviors = []; s.upgrades = []; s.rules = []; s.dialogues = []; delete s.controls; s.text = { goal: "Deliver the letters.", controls: "", introLines: [] , ...s.text, tips: [] };
  s.enemies = p.enemies ? [{ ...s.enemies[2], id: "gull", name: "Gull", drops: [] }, { ...s.enemies[0], id: "pigeon", name: "Pigeon", drops: [] }] : [];
  s.npcs = [{ ...s.npcs[0], id: "gilly", name: "Postmaster Gilly", dialogue: "", region: "pier_street", at: "" }];
  const abItem = (a: string) => ({ id: `it_${a}`, name: `Move ${a}`, kind: "ability", look: L("glove"), desc: "Gives a move.", ref: a, n: 0 });
  s.items = [...p.abil.map(abItem), { id: "letter", name: "Letter", kind: "quest", look: L("letter"), desc: "Deliver it.", ref: "", n: 0 }];
  s.objects = R.map(([id, name]) => ({ id: `mail_${id}`, type: "altar", name: `${name} Mailbox`, look: L("mailbox"), region: id, at: `lm_${id}`, item: "letter", flag: `posted_${id}`, text: "", hidden: false }));
  if (p.objs) ["falling_platform", "bounce_pad", "crusher", "moving_platform", "flame_jet", "saw", "laser_gate", "ladder"].forEach((t, i) => s.objects.push({ id: `ob_${t}`, type: t, name: t, look: L(t), region: R[i % 5]![0], at: "", item: "", flag: "", text: "", hidden: false }));
  const mid = ["platforming", "hazards", "moving_platforms", "platforming", "hazards"];
  s.regions = R.map(([id, name], i) => ({ id, name, biome: "city", layout: i === p.vertical || i === 4 ? "side_vertical" : "side_linear", size: "S", difficulty: 3 + i, palette: s.regions[0].palette, lighting: "day", weather: "none",
    beats: [{ beat: "intro", ref: "" }, ...(i === 0 ? [{ beat: "npc", ref: "gilly" }] : []), ...(p.abil[i] ? [{ beat: "treasure", ref: `it_${p.abil[i]}` }, { beat: "teach", ref: p.abil[i] }] : []), { beat: mid[i], ref: "" }, { beat: "rest", ref: "" }, ...(i === p.vertical || i === 4 ? [{ beat: "vertical", ref: "" }] : []), { beat: "landmark", ref: `lm_${id}` }, { beat: "exit", ref: "" }],
    enemies: p.enemies ? [{ enemy: "gull", weight: 2 }, { enemy: "pigeon", weight: 1 }] : [], boss: "", landmarks: [{ id: `lm_${id}`, name: `${name} Mailbox`, tags: "mailbox" }],
    connections: [...(i > 0 ? [{ to: R[i - 1]![0] }] : []), ...(i < 4 ? [{ to: R[i + 1]![0], ...(p.abil[i] ? { gate: { kind: "ability", ref: p.abil[i], n: 1 } } : {}) }] : [])], intro: "" }));
  s.start = "pier_street"; 
  s.quests = [{ id: "deliver", title: "Deliver", desc: "", main: true, auto: true, stages: R.map(([id, name]) => ({ text: `Post at ${name}`, objective: { type: "activate", ref: `mail_${id}`, to: "", n: 1 }, then: [] })), rewards: [], next: "" }];
  s.win = { kind: "quest", ref: "deliver", n: 0, text: "Done." };
  s.lose = { death: "respawn", timeLimit: p.time, text: "Closed." };
  // letters given by Gilly's rule
  s.rules = [{ id: "g", on: "game_start", ref: "", n: 0, if: [], do: [{ do: "give_item", ref: "letter", n: 5, at: "", text: "" }], once: true }];
  return s;
}
