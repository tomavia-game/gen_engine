import type { BuiltWorld, GameSpec } from "@gen/spec";
import { paidMoves, targetOf, type Payment } from "../paid";
import { progress } from "./index";

export interface PaymentFault {
  payment: Payment;
  missing: string[];
}

export function paymentFaults(spec: GameSpec, world: BuiltWorld, payments: Payment[] = paidMoves(spec)): PaymentFault[] {
  if (spec.open || !payments.length) return [];
  const spots = (id: string) => Object.entries(world.areas).flatMap(([area, a]) => [
    ...a.spawns.filter((s) => s.ref === id).map((s) => ({ area, x: s.x, y: s.y, far: s.kind === "boss" })),
    ...(a.anchors[id] ? [{ area, ...a.anchors[id]!, far: false }] : []),
  ]);
  const all = progress(spec, world, { onGround: true });
  const met = (at: ReturnType<typeof progress>, id: string) => at.items.has(id) || at.arrivals.has(id) || spots(id).some((s) => !!at.touch.get(s.area)?.(s.x, s.y, s.far));
  return payments.flatMap((payment) => {
    const before = progress(spec, world, { before: payment, onGround: true });
    const stages = spec.quests.find((q) => q.id === payment.quest)!.stages.slice(0, payment.stage + 1);
    const needed = [...new Set(stages.flatMap((s) => [s.objective.ref, targetOf(s)]).filter(Boolean))];
    const missing = needed.filter((id) => met(all, id) && !met(before, id));
    return missing.length ? [{ payment, missing }] : [];
  });
}
