/**
 * What the other open-world systems use from the core. See packages/sim/ARCHITECTURE.md,
 * "Open-world core", for the contract.
 */
export { core, cache, openArea, type CoreData, type RestPoint } from "./data";
export {
  registerSpawnKind, pin, unpin, isPinned, liveCount, room, ensureLive, liveSpawn, instantiate, difficultyAt, scaleToDistrict,
  type SpawnFactory,
} from "./stream";
export {
  hostileSpawnOk, hostileClear, spawnOk, onScreen, viewRadius, reach, isDriving, walkable, ringPoint, inSafeZone, inLight, isDark, respawnGrace, registerSpawnVeto, type SpawnVeto,
} from "./safety";
export { currentRegion, districtCleared } from "./district";
export { advanceClock, setHour, sleepBlocker, startSleep, rememberRest, dayLength, sunAt } from "./clock";
export { emitSave, saveLabel } from "./save";
export { exploreAround, isExplored, markPoint } from "./map";
export { respawnPoints, worldPoint } from "./respawn";
export { poiKind, type PoiKindImpl } from "./poi";
export { ambientKind } from "./ambient";
export { streamNow } from "./system";
