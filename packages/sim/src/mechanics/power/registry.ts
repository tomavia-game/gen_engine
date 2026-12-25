import type { PowerId } from "@gen/spec";
import type { PowerImpl } from "./types";

const POWERS = new Map<PowerId, PowerImpl>();

export function registerPower(p: PowerImpl): void {
  POWERS.set(p.id, p);
}

export const powerImpl = (id: PowerId): PowerImpl | undefined => POWERS.get(id);
export const powerIds = (): PowerId[] => [...POWERS.keys()];
