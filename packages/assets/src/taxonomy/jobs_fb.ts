/**
 * Generation jobs of the feedback round (docs/feedback/streams/i-art.md), appended after the
 * fleshing-out jobs so that id de-duplication of everything older is untouched. One file per
 * package of work; every group name starts with `fb_`.
 */
import type { Job } from "./jobs";
import type { Uid } from "./jobs_ow";
import { fbCastJobs } from "./fb_cast";
import { fbPlacesJobs } from "./fb_places";
import { fbRegionalJobs } from "./fb_regional";
import { fbStateJobs } from "./fb_state";
import { fbStudyJobs } from "./fb_study";
import { fbSurvivalJobs } from "./fb_survival";

export function feedbackJobs(uid: Uid): Job[] {
  return [...fbStateJobs(uid), ...fbPlacesJobs(uid), ...fbCastJobs(uid), ...fbRegionalJobs(uid), ...fbSurvivalJobs(uid), ...fbStudyJobs(uid)];
}
