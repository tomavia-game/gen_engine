export interface SwapArea {
  id: string;
  open?: unknown;
  parent?: string;
  scarred?: readonly string[];
}

export function parkOnLeave(cur: SwapArea | null | undefined, next: SwapArea): boolean {
  return !!cur?.open && next.parent === cur.id && next.id !== cur.id;
}

export function parkedFate(parkedId: string, next: SwapArea): "resume" | "keep" | "drop" {
  if (next.id === parkedId) return "resume";
  return next.parent === parkedId ? "keep" : "drop";
}

export const sameScars = (a: SwapArea, b: SwapArea): boolean => (a.scarred ?? []).join() === (b.scarred ?? []).join();
