/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): what regional games asked for and the library lacked: bosses, enemies, characters, weapons, projectiles.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 */
import type { Job } from "./jobs";
import type { Uid } from "./jobs_ow";

export function fbRegionalJobs(_uid: Uid): Job[] {
  return [];
}
