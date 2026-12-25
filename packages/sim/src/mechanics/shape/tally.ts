import { clockOf, type GameSpec, type TallyId } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { COND_IMPLS, compare } from "../../logic";
import { mechData, registerMechanic } from "../systems";

type Named = "helped" | "harmed" | "saved" | "lost";

export interface TallyData {
  n: Partial<Record<TallyId, number>>;
  names: Record<Named, string[]>;
  flags: string[];
}

const FLAG_NAMED = /^(helped|harmed|saved|lost)_(.+)$/;

export const talliesOn = (spec: GameSpec): boolean => !spec.open && (!!spec.endings?.length || (!!spec.shape && spec.shape.kind !== "journey"));

export const tallyData = (g: Game): TallyData => mechData(g, "tally", () => ({ n: {}, names: { helped: [], harmed: [], saved: [], lost: [] }, flags: [] }));

export function addTally(g: Game, id: TallyId, n = 1, name = ""): void {
  if (!talliesOn(g.spec)) return;
  const d = tallyData(g);
  d.n[id] = Math.max(0, (d.n[id] ?? 0) + n);
  if (name && id in d.names && !d.names[id as Named].includes(name)) d.names[id as Named].push(name);
}

export function setTally(g: Game, id: TallyId, n: number): void {
  if (!talliesOn(g.spec)) return;
  tallyData(g).n[id] = n;
  if (g.d.state.tally) g.d.state.tally[id] = n;
}

export function tallyOf(g: Game, id: TallyId): number {
  switch (id) {
    case "deaths":
      return g.d.state.stats.deaths;
    case "kills":
      return g.d.state.stats.kills;
    case "seconds":
      return Math.floor(g.d.playTime);
    case "secrets":
      return g.d.state.stats.secretsFound;
    default:
      return talliesOn(g.spec) ? tallyData(g).n[id] ?? 0 : 0;
  }
}

COND_IMPLS.tally = (g, c) => compare(tallyOf(g, c.ref as TallyId), c.op, c.n);

function nameFor(g: Game, id: string): string {
  return g.spec.npcs.find((x) => x.id === id)?.name ?? g.spec.regions.find((x) => x.id === id)?.name ?? g.spec.regions.flatMap((r) => r.landmarks).find((x) => x.id === id)?.name ?? "";
}

function countFlag(g: Game, flag: string): void {
  const m = FLAG_NAMED.exec(flag);
  if (!m || clockOf(g.spec)?.moments.some((x) => x.saved === flag)) return;
  const d = tallyData(g);
  if (d.flags.includes(flag)) return;
  d.flags.push(flag);
  addTally(g, m[1] as Named, 1, nameFor(g, m[2]!));
}

function giverOf(g: Game, quest: string): string {
  for (const n of g.spec.npcs) {
    const dlg = g.spec.dialogues.find((x) => x.id === n.dialogue);
    if (dlg?.nodes.some((x) => [...x.do, ...x.choices.flatMap((c) => c.do)].some((a) => a.do === "start_quest" && a.ref === quest))) return n.name;
  }
  return "";
}

function countAlarms(g: Game): void {
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "enemy" || !e.sight) continue;
    if (e.sight.alert && !e.ai.counted) addTally(g, "alarms");
    e.ai.counted = e.sight.alert;
  }
}

function syncTally(g: Game): void {
  const view = (g.d.state.tally ??= {});
  Object.assign(view, tallyData(g).n);
  view.deaths = tallyOf(g, "deaths");
  view.kills = tallyOf(g, "kills");
  view.seconds = tallyOf(g, "seconds");
  view.secrets = tallyOf(g, "secrets");
}

registerMechanic({
  id: "tally",
  order: 10,
  on: talliesOn,
  world: countAlarms,
  sync: syncTally,
  signal(g, type, ref) {
    if (type === "flag_set") countFlag(g, ref);
    else if (type === "power_used") addTally(g, "powers");
    else if (type === "quest_done") {
      const q = g.spec.quests.find((x) => x.id === ref);
      if (q && !q.main) addTally(g, "helped", 1, giverOf(g, ref));
    }
  },
});
