import { plural, type GameSpec, type SimState } from "@gen/spec";

export const GUIDE_UNDOABLE_SECONDS = 10;

export interface GuideFault {
  stage: number;
  line: string;
  lacks: string;
  seconds: number;
}

export function craftNamed(line: string): string | null {
  const m = /^Make (.+?)(?: at (?:your|an?|the) .+?)?[.!]?$/.exec(line.trim());
  if (!m) return null;
  return m[1]!.replace(/^(?:\d+|an?|the)\s+/i, "").trim().toLowerCase();
}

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
