import type { BuiltWorld, GameSpec } from "@gen/spec";
import { WorldKnowledge } from "@gen/verify/dynamic/knowledge";
import { num, percent } from "../src/brief/text";
import type { GuidePoint } from "./guide";
import type { Attempt, Spot, StageAsk, StageRun } from "./play";

const APART = 6;
const HARD_ON_THE_BOT = 0.5;
const MOVING = new Set(["enemy", "boss", "vehicle"]);

const tile = (p: { x: number; y: number; area: string }) => `tile ${Math.floor(p.x)},${Math.floor(p.y)} in ${p.area}`;
const apart = (a: Spot, b: Spot): number | null => (a.area === b.area ? Math.hypot(a.x - b.x, a.y - b.y) : null);
const distance = (a: Spot, b: Spot) => {
  const d = apart(a, b);
  return d === null ? "in another area" : `${num(d)} tiles away`;
};

export function targetsOf(spec: GameSpec, world: BuiltWorld, quest: string, stage: number): { ref: string; spots: Spot[]; moves: boolean } {
  const o = spec.quests.find((q) => q.id === quest)!.stages[stage]!.objective;
  const know = new WorldKnowledge(spec, world);
  const ref = (o.type === "deliver" || o.type === "race" || o.type === "drive") && o.to ? o.to : o.ref || o.to;
  if (!ref) return { ref: "", spots: [], moves: false };
  const holders = spec.objects.filter((x) => x.item === ref).map((x) => x.id);
  const inside = Object.entries(world.areas).flatMap(([area, a]) => a.spawns.filter((x) => x.props?.item === ref || holders.includes(x.ref)).map((x) => ({ area, x: x.x, y: x.y })));
  const placed = know.placements(ref);
  const spots = [...placed.map((p) => ({ area: p.area, x: p.spawn.x, y: p.spawn.y })), ...know.anchor(ref), ...inside];
  return { ref, spots, moves: placed.some((p) => MOVING.has(p.spawn.kind)) };
}

function closest(from: Spot, spots: readonly Spot[]): Spot | undefined {
  return [...spots].sort((a, b) => (apart(from, a) ?? 1e9) - (apart(from, b) ?? 1e9))[0];
}

function attemptLines(a: Attempt): string[] {
  const out = [a.finished ? `finished the stage in ${num(a.seconds)} seconds, at ${tile(a.end)}` : `DID NOT finish the stage in ${num(a.seconds)} seconds; it ended at ${tile(a.end)}, stuck on: ${a.stuck}`];
  out.push(`knocked down ${a.knockdowns} times${a.fails ? `, failed the mission ${a.fails} times` : ""}, lost ${percent(a.healthLost, 1)} of a full health bar in all${a.hurtBy.length ? ` (hurt by ${a.hurtBy.slice(0, 4).map(([k, n]) => `${k} ${num(n)}`).join(", ")})` : ""}`);
  return out;
}

function guideLines(points: readonly GuidePoint[], start: Spot): string[] {
  if (!points.length) return ["the guide gave no place at any time"];
  const shown = points.length > 6 ? [...points.slice(0, 5), points[points.length - 1]!] : points;
  return shown.map((g, i) => `after ${num(g.t)} s: "${g.instruction}" at ${tile(g)}${i === 0 ? ` (${distance(start, g)} from the player)` : ""}`);
}

export function meaning(run: StageRun, target: Spot | undefined): string {
  const last = run.bot.guide[run.bot.guide.length - 1];
  const off = last && target ? apart(target, last) : 0;
  const wrong = last && target && (off === null || off > APART);
  if (!run.bot.finished) {
    return `The bot cannot finish this stage from here${wrong ? ", and the guide's last target is not where the objective's target was placed" : ""}. Look first at the stage's target, the way to it (the generator) and the rule that completes the objective.`;
  }
  if (run.guided && !run.guided.finished) return "The bot can finish this stage, but not by following the guide on the screen. The guide's target or words are the first suspect, not the level.";
  if (wrong) return "The bot finished, but the guide's last target was not where the objective's target was placed. Check whether the guide was naming a step on the way or the wrong place.";
  if (run.bot.knockdowns > 0 || run.bot.healthLost >= HARD_ON_THE_BOT) return `The stage can be finished, but it cost the bot ${percent(run.bot.healthLost, 1)} of a full health bar and ${run.bot.knockdowns} knock-downs, and the bot reacts faster than people. What did the damage is hard here: compare its tiers with its region's difficulty.`;
  return `The stage can be finished from here${run.guided ? ", also by following only the guide" : ""}. People most likely could not see or understand what the bots know: the words, the marker or the layout's readability. For a fight, compare the health lost: the bot reacts faster than people.`;
}

export function stageReport(spec: GameSpec, world: BuiltWorld, ask: StageAsk, run: StageRun): string[] {
  const q = spec.quests.find((x) => x.id === ask.quest)!;
  const s = q.stages[ask.stage]!;
  const { ref, spots, moves } = targetsOf(spec, world, ask.quest, ask.stage);
  const target = closest(run.bot.guide[run.bot.guide.length - 1] ?? run.bot.start, spots);
  const lines = [
    `Stage: '${s.text}' (quest ${ask.quest}, stage ${ask.stage}), objective ${s.objective.type}${ref ? ` ${ref}` : ""}`,
    `State: ${run.reached}; ${run.moved}.`,
    ...(ref ? [target ? `The objective's target ${ref} was placed at ${tile(target)}, ${distance(run.bot.start, target)} from the player${spots.length > 1 ? ` (the nearest of ${spots.length} places)` : ""}.` : `The objective's target ${ref} has no place of its own in the built world (it may be a kind, a flag or something spawned later).`] : []),
    "",
    `RESULT: the bot ${attemptLines(run.bot).join("\n  ")}`,
    "Where the guide pointed during that run:", ...guideLines(run.bot.guide, run.bot.start).map((l) => `  ${l}`),
  ];
  const last = run.bot.guide[run.bot.guide.length - 1];
  if (last && run.bot.finished) lines.push(`  The stage was finished ${distance(last, run.bot.end)} from the guide's last target.`);
  if (last && target && !moves) lines.push(`  The guide's last target is ${distance(last, target)} from where ${ref} was placed.`);
  lines.push("", run.guided ? `FOLLOWING ONLY THE GUIDE: a second bot ${attemptLines(run.guided).join("\n  ")}` : `FOLLOWING ONLY THE GUIDE: not tried: ${q.main || spec.open ? `\`${s.objective.type}\` takes a skill beyond walking to a marker and using it` : "the guide on the screen follows the main story, not this side quest"}.`, "", `What this means: ${meaning(run, moves ? undefined : target)}`);
  return lines;
}
