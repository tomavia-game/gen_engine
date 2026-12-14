/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): survival blocks, animals with walk frames, a haunted forest set and the weak spots docs/STATUS.md lists.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 */
import type { Job } from "./jobs";
import type { Uid } from "./jobs_ow";

export function fbSurvivalJobs(_uid: Uid): Job[] {
  return [];
}
