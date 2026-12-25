import { SHAPE_FLAG, SHAPE_REACH, caseClueFlag, caseNamedFlag, caseOf, type CaseShape, type UiCommand } from "@gen/spec";
import type { Game } from "../../game";
import { setFlagValue } from "../../logic";
import { atLandmark } from "../../logic";
import { currentRegion } from "../../open/core/district";
import { FLAG_GUIDES } from "../../guide/registry";
import type { Plan, Planner } from "../../guide/plan";
import { mechData, registerMechanic } from "../systems";
import { setTally } from "./tally";
import { askedFor, cheapest, chosen, closeSay, entityOf, near, npcCalled, openSay, say } from "./talk";

type Clue = CaseShape["clues"][number];

const CLUE_TALK = "clue";
const ACCUSE_TALK = "accuse";

interface CaseData {
  waiting: string;
}

const data = (g: Game): CaseData => mechData(g, "case", () => ({ waiting: "" }));
const has = (g: Game, clue: string) => !!g.d.state.flags[caseClueFlag(clue)];
const open = (g: Game, c: Clue) => !has(g, c.id) && (!c.after || has(g, c.after));
const foundOf = (g: Game, s: CaseShape) => s.clues.filter((c) => has(g, c.id));
const named = (g: Game) => !!g.d.state.flags[SHAPE_FLAG.caseNamed];

function speakClue(g: Game, c: Clue): void {
  const person = c.from === "person";
  openSay(g, { id: CLUE_TALK, who: person ? c.ref : "sign", name: person ? npcCalled(g, c.ref) : c.name, text: c.text });
}

function findClue(g: Game, s: CaseShape, c: Clue): void {
  if (has(g, c.id)) return;
  speakClue(g, c);
  g.emit({ t: "shape", what: "clue", id: c.id, text: c.text });
  setTally(g, "clues", foundOf(g, s).length + 1);
  setFlagValue(g, caseClueFlag(c.id), true);
  if (foundOf(g, s).length >= s.need) setFlagValue(g, SHAPE_FLAG.caseReady, true);
}

const atHearer = (g: Game, s: CaseShape) => near(g, entityOf(g, "npc", s.hearer), SHAPE_REACH.person);

function askWho(g: Game, s: CaseShape): void {
  openSay(g, {
    id: ACCUSE_TALK, who: s.hearer, name: npcCalled(g, s.hearer), text: s.question,
    choices: [...s.suspects.map((id) => ({ text: `It was ${npcCalled(g, id)}.`, enabled: true })), { text: "I am not sure yet.", enabled: true }],
  });
}

export function accuse(g: Game, npc: string): boolean {
  const s = caseOf(g.spec);
  if (!s || named(g) || !askedFor(g, SHAPE_FLAG.caseNamed) || !s.suspects.includes(npc) || !g.d.state.flags[SHAPE_FLAG.caseReady] || !atHearer(g, s)) return false;
  const right = npc === s.culprit;
  setTally(g, "right", right ? 1 : 0);
  g.emit({ t: "shape", what: "accused", id: npc, text: `You told ${npcCalled(g, s.hearer)} that ${npcCalled(g, npc)} did it.` });
  if (right) setFlagValue(g, SHAPE_FLAG.caseRight, true);
  setFlagValue(g, caseNamedFlag(npc), true);
  setFlagValue(g, SHAPE_FLAG.caseNamed, true);
  closeSay(g, ACCUSE_TALK);
  return true;
}

function command(g: Game, cmd: UiCommand): boolean {
  const s = caseOf(g.spec)!;
  if (cmd.type === "accuse") return accuse(g, cmd.npc);
  const i = chosen(g, cmd, ACCUSE_TALK);
  if (i < 0) return false;
  const who = s.suspects[i];
  if (!who || !accuse(g, who)) closeSay(g, ACCUSE_TALK);
  return true;
}

function met(g: Game, s: CaseShape, ref: string): void {
  if (g.d.state.flags[SHAPE_FLAG.caseReady] && !named(g) && askedFor(g, SHAPE_FLAG.caseNamed) && ref === s.hearer && !s.clues.some((c) => c.ref === ref && open(g, c))) return askWho(g, s);
  const c = s.clues.find((x) => x.from !== "place" && x.ref === ref && open(g, x));
  if (!c) return;
  const npc = c.from === "person" ? g.spec.npcs.find((n) => n.id === ref) : undefined;
  const own = npc?.dialogue && g.spec.dialogues.some((d) => d.id === npc.dialogue);
  const d = mechData(g, "case:met", () => ({ ids: [] as string[] }));
  if (own && !d.ids.includes(ref)) {
    d.ids.push(ref);
    data(g).waiting = c.id;
    return;
  }
  findClue(g, s, c);
}

function search(g: Game): void {
  const s = caseOf(g.spec)!;
  const d = data(g);
  if (d.waiting && g.d.state.mode === "playing") {
    const c = s.clues.find((x) => x.id === d.waiting);
    d.waiting = "";
    if (c && open(g, c)) return findClue(g, s, c);
  }
  if ((g.d.state.tick & 7) !== 0 || g.d.state.mode !== "playing") return;
  const here = s.clues.find((c) => c.from === "place" && open(g, c) && (atLandmark(g, c.ref) || currentRegion(g) === c.ref));
  if (here) findClue(g, s, here);
}

function syncCase(g: Game): void {
  const s = caseOf(g.spec)!;
  const found = foundOf(g, s);
  g.d.state.shape = {
    kind: "case",
    question: s.question,
    suspects: s.suspects.map((npc) => ({ npc, name: npcCalled(g, npc), points: found.filter((c) => c.points === npc).length, cleared: found.some((c) => c.clears.includes(npc)) })),
    clues: found.map((c) => ({ id: c.id, name: c.name, text: c.text, points: c.points, clears: [...c.clears] })),
    need: s.need,
    ready: !!g.d.state.flags[SHAPE_FLAG.caseReady],
    named: s.suspects.find((x) => g.d.state.flags[caseNamedFlag(x)]) ?? "",
    here: askedFor(g, SHAPE_FLAG.caseNamed) && atHearer(g, s),
  };
}

function toClue(p: Planner, c: Clue): Plan | null {
  if (c.from === "person") return p.talk(c.ref, "about what happened");
  if (c.from === "thing") return p.useObject(c.ref, 1, "Look at");
  return p.k.regions.has(c.ref) ? p.reachRegion(c.ref) : p.reachLandmark(c.ref);
}

export function clueGuide(p: Planner, s: CaseShape): Plan | null {
  const plan = cheapest(p, s.clues.filter((c) => open(p.g, c)).map((c) => toClue(p, c)));
  if (plan && !plan.reason) plan.text = say(plan.text, `You have ${foundOf(p.g, s).length} of the ${s.need} clues you need.`);
  return plan;
}

FLAG_GUIDES.push((p, flag) => {
  const s = caseOf(p.g.spec);
  if (!s) return undefined;
  if (flag === SHAPE_FLAG.caseNamed || flag === SHAPE_FLAG.caseRight) {
    if (!p.g.d.state.flags[SHAPE_FLAG.caseReady]) return clueGuide(p, s);
    return p.talk(s.hearer, "and say who did it");
  }
  if (flag === SHAPE_FLAG.caseReady) return clueGuide(p, s);
  const c = s.clues.find((x) => caseClueFlag(x.id) === flag);
  if (!c) return undefined;
  const before = c.after ? s.clues.find((x) => x.id === c.after && !has(p.g, x.id)) : undefined;
  return before ? p.setFlag(caseClueFlag(before.id)) : toClue(p, c);
});

registerMechanic({
  id: "case",
  order: 40,
  on: (spec) => !!caseOf(spec),
  ui: command,
  world: search,
  sync: syncCase,
  signal(g, type, ref) {
    if (type === "interact") met(g, caseOf(g.spec)!, ref);
  },
});
