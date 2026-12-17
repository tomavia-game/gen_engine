/**
 * The guide names only what the player can do (study round D, #279 to #281, Last Ferry Out).
 *
 * The playtest bot proves that a path exists; it plans its own gathering and crafting. A person has only the
 * guide. In Last Ferry Out the bot won every mission while the guide told the player, for hours of game time,
 * "Make 2 Planks" with no Scrap to make them from: the game's recipes formed a ring and the guide's planner
 * named a craft inside it.
 *
 * `GuideWatch` reads the guide after every step of the bot's own run of a mission. Whenever the guide's line is
 * a craft ("Make ...", the engine's own phrase: sim guide/open.ts `craftPlan`), the player must hold the inputs
 * of a recipe that makes the thing named: the guide only says "Make" once nothing is left to fetch first, so a
 * craft line without its inputs is a step that cannot be done. A line that stays that way for
 * `GUIDE_UNDOABLE_SECONDS` of play is reported as `playtest.open_guide_undoable`, with the line and what is
 * missing. Where the station stands is not judged (the line's own target sends the player there).
 *
 * What this does not prove: that following ONLY the guide finishes the mission. The bot still walks its own
 * plan; the watch judges the guide in the states that plan passes through (docs/feedback/streams/k-wave5b.md,
 * part d, says what the full check needs).
 */
import { plural, type GameSpec, type SimState } from "@gen/spec";

/** Seconds of play a craft line may stand without its inputs before it is a fault (a line changes within a step or two of the inventory). */
export const GUIDE_UNDOABLE_SECONDS = 10;

export interface GuideFault {
  /** Stage (0-based) of the bot's quest that was active, -1 outside it. */
  stage: number;
  /** The guide's line. */
  line: string;
  /** What a recipe for it needs that the player did not hold: "1 scrap". */
  lacks: string;
  /** Seconds it stood. */
  seconds: number;
}

/** The thing a craft line names: "Make 2 Planks at your Workbench." gives "planks". Null when the line is no craft. */
export function craftNamed(line: string): string | null {
  const m = /^Make (.+?)(?: at (?:your|an?|the) .+?)?[.!]?$/.exec(line.trim());
  if (!m) return null;
  return m[1]!.replace(/^(?:\d+|an?|the)\s+/i, "").trim().toLowerCase();
}

/** Recipes whose output is the thing named (by the item's name, one or many). */
export function recipesNamed(spec: GameSpec, what: string): NonNullable<GameSpec["recipes"]> {
  const ids = new Set(spec.items.filter((i) => i.name.toLowerCase() === what || plural(i.name).toLowerCase() === what).map((i) => i.id));
  return (spec.recipes ?? []).filter((r) => ids.has(r.item));
}

export class GuideWatch {
  private line = "";
  private since = 0;
  private lacks = "";
  private stage = -1;
  private traced = "";
  private readonly out = new Map<string, GuideFault>();

  constructor(private readonly spec: GameSpec, private readonly quest: string) {}

  /** After every step. */
  observe(state: SimState): void {
    const tick = state.tick ?? 0;
    const line = state.guide?.instruction ?? "";
    if (process.env.GEN_GUIDE_TRACE && line !== this.traced) {
      this.traced = line;
      console.log(`[guide ${(tick / 60).toFixed(1)}s] ${line} | ${state.guide?.reason ?? ""} | inv ${JSON.stringify(state.player.inventory)}`);
    }
    const lacks = line ? this.missing(line, state) : "";
    if (!lacks) {
      this.line = "";
      return;
    }
    if (line !== this.line) {
      this.line = line;
      this.since = tick;
      this.lacks = lacks;
      const q = state.quests.find((x) => x.id === this.quest);
      this.stage = q && q.state === "active" ? q.stage : -1;
    }
    const seconds = (tick - this.since) / 60;
    if (seconds < GUIDE_UNDOABLE_SECONDS) return;
    const key = `${this.stage}|${line}`;
    const row = this.out.get(key);
    if (!row || seconds > row.seconds) this.out.set(key, { stage: this.stage, line, lacks: this.lacks, seconds: Math.round(seconds) });
  }

  /** What the craft the line names lacks, by the recipe that lacks least; "" when the line is no craft or can be done. */
  private missing(line: string, state: SimState): string {
    const what = craftNamed(line);
    if (!what) return "";
    const recipes = recipesNamed(this.spec, what);
    if (!recipes.length) return "";
    const inv = state.player.inventory;
    let best: string[] | null = null;
    for (const r of recipes) {
      const need = r.inputs.filter((i) => (inv[i.item] ?? 0) < i.n).map((i) => `${i.n} ${i.item}`);
      if (!need.length) return "";
      if (!best || need.length < best.length) best = need;
    }
    return (best ?? []).join(", ");
  }

  faults(): GuideFault[] {
    return [...this.out.values()];
  }
}
