/**
 * The reach walk lives in @gen/verify (packages/verify/src/visuals/reach.ts) because the static check
 * `visual.state_uncovered` needs it and verify cannot import the pipeline. Re-exported here for the plan.
 */
export { reachableStates, ARCHETYPE_REACH, BLOCK_REACH, ELEMENT_REACH, OBJECT_REACH, PATTERN_REACH, WEAPON_REACH, type VisualNeed } from "@gen/verify/visuals/reach";
