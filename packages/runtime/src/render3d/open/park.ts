/**
 * Issue #132: the open world is kept while the player is inside one of its buildings, so walking out
 * shows the street on the next frame instead of a black view while the world is rebuilt and its art
 * reloaded (the sim does not wait for the renderer: everything at the door goes on unseen).
 *
 * These are the rules, kept pure so they are tested without WebGL: which area changes park the open
 * world, which bring it back, and which let it go.
 */

/** The parts of an area the rules read. */
export interface SwapArea {
  id: string;
  /** Set on an open-world area (its chunked street). */
  open?: unknown;
  /** Set on a room of an open world: the area its door leads back to. */
  parent?: string;
}

/** Going from `cur` to `next`: keep `cur`'s open world (it is the parent of the room the player enters). */
export function parkOnLeave(cur: SwapArea | null | undefined, next: SwapArea): boolean {
  return !!cur?.open && next.parent === cur.id && next.id !== cur.id;
}

/**
 * What happens to a parked open world (`parkedId`) when the renderer goes to `next`:
 * "resume" (the player walked back out to it), "keep" (into another of its rooms), "drop" (anywhere
 * else: a save loaded elsewhere, a region of another kind; the world is disposed and built anew
 * when it is next needed).
 */
export function parkedFate(parkedId: string, next: SwapArea): "resume" | "keep" | "drop" {
  if (next.id === parkedId) return "resume";
  return next.parent === parkedId ? "keep" : "drop";
}
