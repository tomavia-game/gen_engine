/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): townsfolk, hostile kinds, bosses, vehicles and mounts for the new open-world areas.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 */
import type { Job } from "./jobs";
import type { Uid } from "./jobs_ow";

export function fbCastJobs(_uid: Uid): Job[] {
  return [];
}
