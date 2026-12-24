/**
 * @gen/worldgen: seeded level generators. `buildWorld(spec, seed)` turns a
 * spec's regions and pacing beats into playable geometry, one Area per region.
 */
export * from "./fight";
export { paidMoves, type Payment } from "./paid";
export { paymentFaults, type PaymentFault } from "./check/paid";
export { buildWorld, GENERATORS } from "./build";
export { listSlots } from "./slots";
export { checkWorld, checkArea, progress, type CheckIssue, type CheckReport } from "./check";
export { renderAscii, renderPpm } from "./preview";
export { checkOpenWorld, unlockedDistricts, type OpenCheckReport, type SupplyCount } from "./check/open";
export { renderOpenPpm } from "./open/preview";
export { hiddenPeople, peopleAway, type HiddenPerson } from "./top/people";
export { planWorld, type WorldPlan, type RegionPlan } from "./plan";
export { jumper, canJump, SAFE } from "./physics";
export { enemyFloor, type EnemyFloor } from "./density";
export { islandsJoined, type IslandsJoin } from "./check/islands";
export { skyChannels } from "./open/islands";
export { specialDoorWays, portalWays, type SpecialDoorWay, type PortalWay } from "./open/ways";
export { startBreaksBlocks, everBreaksBlocks, screensSecrets } from "./breaking";
export { puzzlesOf } from "./top/pen";
export { copiesOf, mayDouble, neededItems, oneCopySince, singleItems, type PlacedCopy } from "./single";
