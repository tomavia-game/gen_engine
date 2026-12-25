import {
  REVEAL_POLICY, TICK_HZ,
  type GameSpec, type GuideView, type MapMarker, type ObjectiveTarget, type QuestView, type RevealPolicy, type SimEvent, type SimState, type TodoView,
} from "@gen/spec";
import { goalText, mainQuest } from "./objectives";
import { activeMission } from "./open/missions";

export type Reveal = 0 | 1 | 2;

const SIDES = ["right", "down", "left", "up"] as const;
const COMPASS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"] as const;

const turn = (dx: number, dy: number, parts: number): number => (Math.round((Math.atan2(dy, dx) / (Math.PI * 2)) * parts) + parts) % parts;

export function directionLine(dx: number, dy: number, open: boolean, close: number): string {
  if (Math.hypot(dx, dy) <= close) return "It is close by.";
  const at = turn(dx, dy, 8);
  if (open) return `Look to the ${COMPASS[at]}.`;
  if (at % 2) {
    const across = dx > 0 ? "right" : "left";
    return `Look ${dy > 0 ? "down" : "up"} and to the ${across}.`;
  }
  const side = SIDES[at / 2]!;
  return side === "up" || side === "down" ? `Look further ${side}.` : `Look to the ${side}.`;
}

const same = (a: ObjectiveTarget | null, m: MapMarker | TodoView): boolean =>
  !!a && ((a.entity !== undefined && "entity" in m && a.entity === m.entity) || (a.area === m.area && Math.hypot(a.x - m.x, a.y - m.y) < 3));

export class RouteVeil {
  readonly on: boolean;
  private level: Reveal = 0;
  private key = "";
  private lastT = -1;
  private idle = 0;
  private walked = 0;
  private shownFor = 0;
  private busyUntil = 0;
  private at: { x: number; y: number } | null = null;
  private readonly visited = new Set<string>();

  constructor(private readonly spec: GameSpec, private readonly policy: RevealPolicy = REVEAL_POLICY) {
    this.on = spec.meta.guidance === "goal";
  }

  get reveal(): Reveal {
    return this.on ? this.level : 2;
  }

  ask = (): void => {
    if (!this.on) return;
    this.level = this.level === 0 ? 1 : 2;
    this.shownFor = 0;
  };

  private restart(): void {
    this.level = 0;
    this.idle = 0;
    this.walked = 0;
    this.shownFor = 0;
  }

  private progressKey(state: SimState): string {
    const quests = state.quests.map((q) => `${q.id}:${q.state}:${q.stage}:${q.progress}`).join(",");
    const p = state.player;
    return `${quests}|${p.abilities.length}|${Object.keys(p.inventory).length}`;
  }

  step(state: SimState, events: readonly SimEvent[]): void {
    if (!this.on) return;
    const t = state.tick / TICK_HZ;
    if (t < this.lastT || state.mode === "title") {
      this.restart();
      this.visited.clear();
      this.busyUntil = 0;
      this.at = null;
      this.lastT = t;
    }
    const dt = this.lastT < 0 ? 0 : t - this.lastT;
    this.lastT = t;
    const key = this.progressKey(state);
    const fresh = !!state.areaId && !this.visited.has(state.areaId);
    if (fresh) this.visited.add(state.areaId);
    if (key !== this.key || fresh) this.restart();
    this.key = key;

    for (const e of events) if (e.t === "player_hurt" || (e.t === "hit" && e.source === state.player.entity)) this.busyUntil = t + this.policy.fightSeconds;
    const me = state.entities.find((e) => e.id === state.player.entity);
    const was = this.at;
    this.at = me ? { x: me.x, y: me.y } : null;
    if (state.mode !== "playing" || state.boss || state.wave || t < this.busyUntil) return;
    if (me && was) this.walked += Math.min(this.policy.stride, Math.hypot(me.x - was.x, me.y - was.y));
    this.idle += dt;
    if (this.level === 0) {
      if ((this.idle >= this.policy.wanderSeconds && this.walked >= this.policy.wanderTiles) || this.idle >= this.policy.stillSeconds) this.ask();
    } else if (this.level === 1) {
      this.shownFor += dt;
      if (this.shownFor >= this.policy.spotSeconds) this.ask();
    }
  }

  private goalOf(q: QuestView | null): string {
    return (q && (q.text.trim() || q.title.trim())) || goalText(this.spec);
  }

  private leading(state: SimState): QuestView | null {
    return (state.open ? activeMission(state) : null) ?? mainQuest(state);
  }

  private toward(state: SimState): string {
    const t = state.guide?.target ?? this.leading(state)?.target;
    const me = state.entities.find((e) => e.id === state.player.entity);
    if (!t || !me) return "";
    if (t.area !== state.areaId) return "It is not in this place.";
    return directionLine(t.x - me.x, t.y - me.y, !!state.open, this.policy.closeTiles);
  }

  view(state: SimState): SimState {
    if (!this.on || this.level === 2) return state;
    const main = this.leading(state);
    const target = state.guide?.target ?? main?.target ?? null;
    const between = !!state.open && !state.quests.some((q) => q.state === "active");
    const guide: GuideView | null = state.guide && {
      instruction: between ? state.guide.instruction : this.goalOf(main),
      reason: this.level === 1 ? this.toward(state) : "",
      target: null,
      ...(state.guide.progress ? { progress: state.guide.progress } : {}),
    };
    const quests = state.quests.map((q) => {
      if (q.state !== "active") return q;
      const { brief: _brief, ...rest } = q;
      return { ...rest, instruction: this.goalOf(q), target: null };
    });
    const out: SimState = { ...state, guide, quests };
    if (state.open) {
      const { markers, todo, offer } = state.open;
      out.open = { ...state.open, offer: offer && { ...offer, first: "" }, markers: markers.filter((m) => !same(target, m)), ...(todo ? { todo: todo.filter((d) => !same(target, d)) } : {}) };
    }
    return out;
  }

  events(state: SimState, events: readonly SimEvent[]): SimEvent[] {
    if (!this.on || this.level === 2) return events as SimEvent[];
    return events.flatMap((e): SimEvent[] => {
      if (e.t === "hint" && e.about === "guide") return [];
      if (e.t !== "quest" || e.state === "done") return [e];
      const q = state.quests.find((x) => x.id === e.quest);
      return [{ ...e, text: q ? this.goalOf(q) : "" }];
    });
  }
}
