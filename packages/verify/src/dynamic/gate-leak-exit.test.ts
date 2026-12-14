/**
 * A door that leaks is a warning only when the exit beyond it checks the same lock (same item, same count) and
 * the player who got past can come back with the door shut; anything else stays an error (a possible softlock
 * between a shut door and a shut exit).
 */
import { describe, expect, it } from "vitest";
import { exitBeyond, exitHoldsLock, leakHeldBeyond } from "./inject";

type G = { kind: string; ref: string; n: number };
const exit = (x: number, gate?: G) => ({ rect: { x, y: 0, w: 1, h: 3 }, ...(gate ? { gate } : {}) });
const winding = { kind: "items", ref: "winding_key", n: 1 };

describe("a leaking door's severity", () => {
  it("way back proven and the exit beyond holds the same lock: warning", () => {
    expect(leakHeldBeyond(winding, exit(40, { kind: "items", ref: "winding_key", n: 1 }), () => true)).toBe(true);
    expect(leakHeldBeyond({ kind: "key", ref: "winding_key", n: 1 }, exit(40, { kind: "items", ref: "winding_key", n: 1 }), () => true)).toBe(true);
  });
  it("way back not proven: error, even with the same lock beyond", () => {
    expect(leakHeldBeyond(winding, exit(40, { kind: "items", ref: "winding_key", n: 1 }), () => false)).toBe(false);
  });
  it("the exit beyond has another lock, another count or none: error, and the way back is not even tried", () => {
    let tried = 0;
    const back = () => { tried++; return true; };
    expect(leakHeldBeyond(winding, exit(40, { kind: "items", ref: "other_key", n: 1 }), back)).toBe(false);
    expect(leakHeldBeyond({ kind: "items", ref: "gear", n: 3 }, exit(40, { kind: "items", ref: "gear", n: 1 }), back)).toBe(false);
    expect(leakHeldBeyond(winding, exit(40, { kind: "ability", ref: "winding_key", n: 1 }), back)).toBe(false);
    expect(leakHeldBeyond(winding, exit(40), back)).toBe(false);
    expect(leakHeldBeyond(winding, undefined, back)).toBe(false);
    expect(tried).toBe(0);
    expect(exitHoldsLock(exit(40), { kind: "key", ref: "winding_key" })).toBe(false);
  });
  it("only the exit beyond the door counts, not any exit of the area", () => {
    // A hub: the door at x 20 guards the way right to an ungated exit; the locked exit is on the left.
    const area = { exits: [exit(2, { kind: "items", ref: "winding_key", n: 1 }), exit(40)] };
    const beyond = exitBeyond(area, 20, 10, true, { x: 24, y: 10 });
    expect(beyond).toBe(area.exits[1]);
    expect(leakHeldBeyond(winding, beyond, () => true)).toBe(false);
    // Seen from the other side, the locked exit is the one beyond.
    expect(exitBeyond(area, 20, 10, true, { x: 16, y: 10 })).toBe(area.exits[0]);
    // The nearest exit on the far side is the one beyond.
    const two = { exits: [exit(60, { kind: "items", ref: "winding_key", n: 1 }), exit(30)] };
    expect(exitBeyond(two, 20, 10, true, { x: 24, y: 10 })).toBe(two.exits[1]);
  });
});
