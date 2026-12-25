import type { EndingView, PowerView, RegardView, ShapeView } from "@gen/spec";

export const HEIST: Extract<ShapeView, { kind: "heist" }> = {
  kind: "heist", step: "choose", trouble: false,
  intel: [{ id: "rota", name: "Guard rota", desc: "One guard after two.", found: true }, { id: "cam", name: "Hidden camera", desc: "", found: false }],
  approaches: [
    { id: "shaft", name: "The lift shaft", desc: "Quiet and slow.", chosen: false, open: false, can: true, needs: "" },
    { id: "roof", name: "The roof", desc: "Fast and loud.", chosen: false, open: false, can: false, needs: "Glass cutter" },
  ],
};

export const CLOCK: Extract<ShapeView, { kind: "clock" }> = {
  kind: "clock", what: "Until the bridges close", t: 200, of: 360, round: 1, mode: "once", next: { id: "hill", name: "Radio Hill closes", in: 40 },
  moments: [
    { id: "press", name: "The printers are arrested", at: 90, state: "saved" }, { id: "market", name: "The market burns", at: 180, state: "happened" },
    { id: "hill", name: "Radio Hill closes", at: 240, state: "ahead" },
  ],
};

export const CASE: Extract<ShapeView, { kind: "case" }> = {
  kind: "case", question: "Who put Pell in the water?", need: 2, ready: true, named: "", here: true,
  suspects: [{ npc: "a", name: "Vera Lind", points: 0, cleared: true }, { npc: "b", name: "Joss Harrow", points: 1, cleared: false }, { npc: "c", name: "Ada Finch", points: 0, cleared: false }],
  clues: [{ id: "boots", name: "Wet boots", text: "A size eleven.", points: "b", clears: ["a"] }, { id: "note", name: "A torn page", text: "Harrow's initials.", points: "b", clears: [] }],
};

export const HOLD: Extract<ShapeView, { kind: "hold" }> = {
  kind: "hold", round: 2, of: 5, state: "build", left: 14, heart: { hp: 300, maxHp: 400, entity: 9 }, material: 45, at: "p1",
  pads: [{ id: "p1", x: 4, y: 4, built: "", hp: 0 }, { id: "p2", x: 9, y: 7, built: "gate", hp: 0.5 }],
  coming: [{ ref: "nobody", n: 6 }], from: [{ x: 12, y: 2 }],
  menu: [{ build: "gate", name: "Gate", desc: "Blocks the way.", cost: 20, can: true }, { build: "lamp", name: "Flood light", desc: "Slows them down.", cost: 60, can: false }],
};

export const power = (patch: Partial<PowerView> = {}): PowerView => ({
  name: "Ceiling Walk", power: "gravity_flip", use: "tap", limit: "charges", on: false, state: 1, ready: true, fill: 1, charges: { n: 2, of: 3 }, ...patch,
});

export const ENDING: EndingView = { id: "mixed", title: "The wrong man", text: "Harrow went to prison for it.", tone: "dark", why: ["You named Joss Harrow.", "You never found the ledger."] };

export const REGARD: RegardView[] = [
  { npc: "nell", n: 2, regard: "loyal", because: "You brought back the keys.", gone: false },
  { npc: "cole", n: -2, regard: "hates", because: "You took his radio.", gone: false },
  { npc: "quiet", n: 0, regard: "even", because: "", gone: false },
];
