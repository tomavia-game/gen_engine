import type { Regard, RegardView, ShapeView } from "@gen/spec";

type Of<K extends ShapeView["kind"]> = Extract<ShapeView, { kind: K }>;
export type HeistView = Of<"heist">;
export type ClockView = Of<"clock">;
export type CaseView = Of<"case">;
export type HoldView = Of<"hold">;

export const BOARD_NAME: Record<ShapeView["kind"], string> = { heist: "The plan", clock: "The time", case: "The case", hold: "The defence" };

export const HEIST_STEPS = ["scout", "choose", "job", "out"] as const;
export const HEIST_STEP: Record<HeistView["step"], string> = { scout: "Look around", choose: "Choose a way in", job: "Do the job", out: "Get out" };

export const REGARD_WORD: Record<Regard, string> = {
  hates: "Hates you", cold: "Does not trust you", even: "Has no opinion of you", warm: "Likes you", loyal: "Would stand by you",
};
export const REGARD_STEP: Record<Regard, number> = { hates: 0, cold: 1, even: 2, warm: 3, loyal: 4 };

export function peopleShown(regard: readonly RegardView[] | undefined): RegardView[] {
  return (regard ?? []).filter((r) => r.n !== 0 || r.gone || !!r.because).sort((a, b) => Math.abs(b.n) - Math.abs(a.n) || a.npc.localeCompare(b.npc));
}

export function momentAt(c: Pick<ClockView, "of" | "moments">, at: number): number {
  const tenths = c.of > 20 && c.moments.every((m) => m.at <= 10);
  return Math.max(0, Math.min(1, tenths ? at / 10 : c.of > 0 ? at / c.of : 0));
}

export function clockLeft(c: Pick<ClockView, "t" | "of">): number {
  return Math.max(0, c.of - c.t);
}

export function cluesShort(c: Pick<CaseView, "clues" | "need">): number {
  return Math.max(0, c.need - c.clues.length);
}

export function heartFill(h: Pick<HoldView, "heart">): number {
  return h.heart.maxHp > 0 ? Math.max(0, Math.min(1, h.heart.hp / h.heart.maxHp)) : 0;
}
