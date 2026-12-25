import {
  CLOCK_DAY_VAR, ENDING_WHY_MAX, SHAPE_FLAG, caseClueFlag, caseOf, clockLostFlag, clockOf, clockSavedFlag, heistKnowFlag, heistOf, heistWayFlag,
  type Cond, type Ending, type TallyId,
} from "@gen/spec";
import type { Game } from "../../game";
import { definite, listOf } from "../../guide/words";
import { tallyData, tallyOf } from "./tally";

const NAMES_MOST = 3;

function named(list: readonly string[], n: number, thing = false): string {
  if (!list.length || list.length < n) return "";
  const shown = list.slice(0, NAMES_MOST).map((x) => (/^the /i.test(x) ? `the${x.slice(3)}` : thing ? definite(x) : x));
  return list.length > NAMES_MOST ? `${shown.join(", ")} and ${list.length - NAMES_MOST} more` : listOf(shown);
}

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

function tallyLine(g: Game, id: TallyId): string {
  const n = tallyOf(g, id);
  const names = tallyData(g).names;
  switch (id) {
    case "deaths":
      return n ? `You fell ${times(n)}.` : "You never fell.";
    case "kills":
      return n ? `You defeated ${n} ${n === 1 ? "enemy" : "enemies"}.` : "You did not defeat anybody.";
    case "helped":
      return n ? `You helped ${named(names.helped, n) || `${n} ${n === 1 ? "person" : "people"}`}.` : "You helped nobody on the way.";
    case "harmed":
      return n ? `You did wrong by ${named(names.harmed, n) || `${n} ${n === 1 ? "person" : "people"}`}.` : "You did wrong by nobody.";
    case "saved": {
      const did = clockOf(g.spec) ? "stopped" : "saved";
      return n ? `You ${did} ${named(names.saved, n, !!clockOf(g.spec)) || `${n} of the things that could be ${did}`}.` : `You ${did} nothing.`;
    }
    case "lost": {
      const stop = clockOf(g.spec) ? "stop" : "save";
      return n ? `You were too late to ${stop} ${named(names.lost, n, !!clockOf(g.spec)) || `${n} of the things that could be lost`}.` : "You were never too late.";
    }
    case "seconds": {
      const m = Math.max(1, Math.round(n / 60));
      return `It took you ${m} ${m === 1 ? "minute" : "minutes"}.`;
    }
    case "powers":
      return n ? `You used ${g.spec.signature?.name ? definite(g.spec.signature.name) : "your power"} ${times(n)}.` : `You never used ${g.spec.signature?.name ? definite(g.spec.signature.name) : "your power"}.`;
    case "secrets":
      return n ? `You found ${n} ${n === 1 ? "secret" : "secrets"}.` : "You found no secrets.";
    case "clues":
      return `You found ${n} of ${caseOf(g.spec)?.clues.length ?? n} clues.`;
    case "alarms":
      return n ? `You were noticed ${times(n)}.` : "Nobody noticed you.";
    case "built":
      return n ? `${n} ${n === 1 ? "thing you built is" : "things you built are"} still standing.` : "Nothing you built is still standing.";
    case "right": {
      const who = accused(g);
      if (!who) return "";
      return n ? `You named ${who}, who did it.` : `You named ${who}, who did not do it.`;
    }
  }
}

function accused(g: Game): string {
  const id = caseOf(g.spec)?.suspects.find((s) => g.d.state.flags[`case_named_${s}`]);
  return g.spec.npcs.find((n) => n.id === id)?.name ?? "";
}

function sayers(g: Game, flag: string): string {
  for (const n of g.spec.npcs) {
    const dlg = g.spec.dialogues.find((d) => d.id === n.dialogue);
    for (const node of dlg?.nodes ?? []) {
      const c = node.choices.find((x) => x.do.some((a) => a.do === "set_flag" && a.ref === flag));
      if (c) return `You told ${n.name}: "${c.text}"`;
    }
  }
  return "";
}

function flagLine(g: Game, flag: string): string {
  const heist = heistOf(g.spec);
  const way = heist?.approaches.find((a) => heistWayFlag(a.id) === flag);
  if (way) return `You went in this way: ${way.name}.`;
  const intel = heist?.intel.find((i) => heistKnowFlag(i.id) === flag);
  if (intel) return `You found out about ${definite(intel.name)}.`;
  const clock = clockOf(g.spec);
  const kept = clock?.moments.find((m) => m.saved === flag || clockSavedFlag(m.id) === flag);
  if (kept) return tallyLine(g, "saved");
  const gone = clock?.moments.find((m) => clockLostFlag(m.id) === flag);
  if (gone) return tallyLine(g, "lost");
  const clue = caseOf(g.spec)?.clues.find((c) => caseClueFlag(c.id) === flag);
  if (clue) return `You found this clue: ${clue.name}.`;
  if (flag === SHAPE_FLAG.caseRight || flag === SHAPE_FLAG.caseNamed) return tallyLine(g, "right");
  if (flag === SHAPE_FLAG.holdLost) return holdLine(g);
  const object = g.spec.objects.find((o) => o.flag === flag && o.name);
  if (object) return `You used ${definite(object.name)}.`;
  return sayers(g, flag);
}

function holdLine(g: Game): string {
  const hold = g.spec.shape?.kind === "hold" ? g.spec.shape : undefined;
  if (!hold) return "";
  const heart = definite(g.spec.objects.find((o) => o.id === hold.heart)?.name || "place you were keeping");
  const n = g.d.state.vars.hold_round ?? 0;
  return g.d.state.flags[SHAPE_FLAG.holdLost]
    ? `You lost ${heart} in attack ${Math.max(1, n)} of ${hold.rounds}.`
    : `You kept ${heart} standing through ${hold.rounds} attacks.`;
}

function condLine(g: Game, c: Cond): string {
  switch (c.test) {
    case "tally":
      return tallyLine(g, c.ref as TallyId);
    case "flag":
      return c.op === "not" ? "" : flagLine(g, c.ref);
    case "quest": {
      const title = g.spec.quests.find((q) => q.id === c.ref)?.title;
      const done = g.d.quests.find((q) => q.id === c.ref)?.state === "done";
      return title && done ? `You finished ${title}.` : "";
    }
    case "has_item": {
      const item = g.spec.items.find((i) => i.id === c.ref);
      return item && (g.d.state.player.inventory[c.ref] ?? 0) > 0 ? `You still had ${definite(item.name)}.` : "";
    }
    case "regard":
      return regardLine(g, c.ref);
    case "var":
      return c.ref === CLOCK_DAY_VAR ? dayLine(g) : "";
    default:
      return "";
  }
}

function dayLine(g: Game): string {
  const day = g.d.state.vars[CLOCK_DAY_VAR] ?? 1;
  return day > 1 ? `It took you ${day} days.` : "You needed only one day.";
}

function regardLine(g: Game, npc: string): string {
  const r = (g.d.state.regard ?? []).find((x) => x.npc === npc);
  const name = g.spec.npcs.find((n) => n.id === npc)?.name;
  if (!r || !name || !r.n) return "";
  return r.n > 0 ? `${name} trusts you.` : `${name} does not trust you.`;
}

function shapeLines(g: Game): string[] {
  const s = g.spec.shape;
  switch (s?.kind) {
    case "heist": {
      const way = s.approaches.find((a) => g.d.state.flags[heistWayFlag(a.id)]);
      return [way ? `You went in this way: ${way.name}.` : "", tallyLine(g, "alarms")];
    }
    case "clock": {
      if (s.mode === "loop") return [dayLine(g)];
      return [tallyOf(g, "saved") ? tallyLine(g, "saved") : "", tallyOf(g, "lost") ? tallyLine(g, "lost") : ""];
    }
    case "case":
      return [tallyLine(g, "right"), tallyLine(g, "clues")];
    case "hold":
      return [holdLine(g), tallyLine(g, "built")];
    default:
      return [];
  }
}

const NOTABLE: readonly TallyId[] = ["harmed", "helped", "saved", "lost", "powers", "secrets", "kills", "deaths"];

export function whyLines(g: Game, ending: Ending): string[] {
  const out: string[] = [];
  const add = (line: string) => {
    if (line && !out.includes(line) && out.length < ENDING_WHY_MAX) out.push(line);
  };
  for (const c of ending.if) add(condLine(g, c));
  for (const line of shapeLines(g)) add(line);
  for (const r of [...(g.d.state.regard ?? [])].sort((a, b) => Math.abs(b.n) - Math.abs(a.n) || (a.npc < b.npc ? -1 : 1))) if (Math.abs(r.n) >= 2) add(regardLine(g, r.npc));
  for (const id of NOTABLE) if (tallyOf(g, id) > 0) add(tallyLine(g, id));
  return out;
}

