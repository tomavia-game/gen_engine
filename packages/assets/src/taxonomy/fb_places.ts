/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): points of interest and street sets for open worlds outside the modern city.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 */
import type { Job } from "./jobs";
import type { Uid } from "./jobs_ow";

export function fbPlacesJobs(_uid: Uid): Job[] {
  return [];
}
