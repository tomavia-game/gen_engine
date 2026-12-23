export const TELL_PULSE_HZ = 2.5;

export function tellWave(time: number): number {
  return Math.sin(time * 2 * Math.PI * TELL_PULSE_HZ);
}
