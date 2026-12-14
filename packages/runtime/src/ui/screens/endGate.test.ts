/** #154: the end card's "Play again" takes only a deliberate press made after the card was seen. */
import { describe, expect, it } from "vitest";
import { END_GUARD, EndGate } from "./endGate";

const OPEN = 10_000;
const opened = (frames = 60) => {
  const g = new EndGate();
  g.open(OPEN);
  for (let i = 0; i < frames; i++) g.frame();
  return g;
};
const key = (at: number, repeat = false) => ({ code: "Enter", at, repeat });

describe("end card gate (#154)", () => {
  it("is long enough to read the title: nothing restarts in the first second and a half", () => {
    expect(END_GUARD.ms).toBeGreaterThanOrEqual(1500);
    // The old guard let any press through 800 ms after the card mounted.
    expect(opened().allows(OPEN + 900, key(OPEN + 900))).toBe(false);
    expect(opened().allows(OPEN + 1499, null)).toBe(false);
    expect(opened().allows(OPEN + 1600, key(OPEN + 1600))).toBe(true);
  });

  it("ignores a key that went down before the guard ended, however late the page handles it", () => {
    // Pressed for the last line of the conversation, just before the win, and handled two seconds later by a slow page.
    expect(opened().allows(OPEN + 2000, key(OPEN - 50))).toBe(false);
    // Pressed while the card was in its guard and held: its auto-repeat never counts either.
    expect(opened().allows(OPEN + 2000, key(OPEN + 1000))).toBe(false);
    expect(opened().allows(OPEN + 2500, key(OPEN + 2500, true))).toBe(false);
    // A fresh press after the guard restarts.
    expect(opened().allows(OPEN + 2600, key(OPEN + 2600))).toBe(true);
  });

  it("waits until the card has been drawn, not only for wall time, on a slow page", () => {
    const slow = opened(3);
    expect(slow.allows(OPEN + 3000, key(OPEN + 3000))).toBe(false);
    for (let i = 0; i < END_GUARD.frames; i++) slow.frame();
    expect(slow.allows(OPEN + 4000, key(OPEN + 4000))).toBe(true);
  });

  it("takes a pad or touch confirm once the time and frames are met, and nothing before the card opens", () => {
    expect(opened().allows(OPEN + 1000, null)).toBe(false);
    expect(opened().allows(OPEN + 1600, null)).toBe(true);
    expect(new EndGate().allows(OPEN + 5000, null)).toBe(false);
  });
});
