import type { Suite } from "../../suite";
import { METRICS } from "./metrics";

/** Placeholder until the suite lands: no items, so it cannot be run. */
export const suite: Suite = {
  id: "games", title: "games", about: "", subjectKind: "lineup", defaultReps: 1, seeds: [], items: [], metrics: METRICS, limits: [],
  run: async () => {
    throw new Error("the games suite is not implemented yet");
  },
};
