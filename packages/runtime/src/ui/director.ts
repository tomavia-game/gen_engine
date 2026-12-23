import {
  MESSAGE_POLICY, textStyleOf,
  type GameSpec, type MessagePolicy, type ObjectiveTarget, type SimEvent, type SimState, type TextDensity,
} from "@gen/spec";
import { Notices, type Notice } from "./notices";
import { handleOpenEvents } from "./open/status";

export type MessageRank = "critical" | "objective" | "feedback" | "instruction" | "ambient";

export interface TrackerText {
  quest: string;
  title: string;
  line: string;
  progress: { n: number; of: number } | null;
  why: string;
  how: string;
  then: string;
  main: boolean;
  detour: boolean;
  timeLeft?: number;
  target: ObjectiveTarget | null;
}

export interface LessonText {
  about: string;
  text: string;
  step: number;
  of: number;
}

export interface ScreenText {
  density: TextDensity;
  tracker: TrackerText | null;
  side: TrackerText[];
  card: Notice | null;
  toasts: readonly Notice[];
  hint: Notice | null;
  bark: Notice | null;
  lesson: LessonText | null;
  stall: 0 | 1 | 2;
  pulse: boolean;
  intro: string[];
}

export interface LearnedStore {
  has(about: string): boolean;
  add(about: string): void;
}

export interface DirectorInit {
  spec: GameSpec;
  now: () => number;
  learned?: LearnedStore;
  density?: TextDensity;
}

export class Director {
  readonly notices: Notices;
  readonly policy: MessagePolicy;
  readonly density: TextDensity;
  private spec: GameSpec;

  constructor(init: DirectorInit) {
    this.spec = init.spec;
    this.density = init.density ?? textStyleOf(init.spec).density;
    this.policy = MESSAGE_POLICY[this.density];
    this.notices = Object.assign(new Notices(init.now), { cardsHoldHints: !!init.spec.open });
  }

  step(state: SimState, events: readonly SimEvent[], now: number): void {
    this.notices.observe(state);
    if (events.length) this.notices.handle(events, this.spec);
    if (events.length) handleOpenEvents(this.notices, events, this.spec, now, state);
  }

  screen(_state: SimState): ScreenText {
    throw new Error("Director.screen is not built yet");
  }
}
