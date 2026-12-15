/**
 * The pulse of a body winding up an attack (`anim === "tell"`): its tint and glow swing with
 * this wave in both renderers. It covers the whole body, a boss included, so it stays under
 * three cycles a second (WCAG 2.3.1); it was 24 rad/s (3.8 Hz) before.
 */
export const TELL_PULSE_HZ = 2.5;

/** The telegraph wave at renderer time `time` (seconds), -1..1. */
export function tellWave(time: number): number {
  return Math.sin(time * 2 * Math.PI * TELL_PULSE_HZ);
}
