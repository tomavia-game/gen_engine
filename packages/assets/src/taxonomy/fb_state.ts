/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): state visuals for stream B: wrecks, explosions, fire, smoke, debris, scorch marks.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 */
import type { Job } from "./jobs";
import type { Uid } from "./jobs_ow";

export function fbStateJobs(_uid: Uid): Job[] {
  return [];
}
