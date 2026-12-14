/**
 * What other systems (S3 crime, S5 missions) and bots use from the vehicle system.
 * See packages/sim/ARCHITECTURE.md, "Vehicles and ambient life".
 */
export { VEHICLE_KINDS_IMPL, kindImpl, type VehicleKindImpl } from "./kinds";
export { vehicleStats, vehicleDef, type VehStats } from "./stats";
export { makeVehicle, isVehicle, statsOf, forwardSpeed, speedOf, wrecking, wrecked, damageTop, type VehicleOptions } from "./entity";
export { steer, integrate, moveVehicle, boxBlocked, turnRateAt, thrustAt, NO_DRIVE, type DriveInput } from "./drive";
export { spawnVehicle, giveVehicle, spawnAt, placePoint, kerbSpot, freeBox, type SpawnVehicleOptions } from "./api";
export { park, joinTraffic, pursue, driveTo, flee, arrived, orders, obstacleAhead, resetToRoad, type Orders } from "./ai";
export { damageVehicle, wreck, removeVehicle, syncStage, blastShare, bodyMass } from "./collide";
export { unloadCrew, exitSpot, standOk } from "./crew";
export { adopt, createDyn, findDyn, liveDyn, pinDyn, dropDyn } from "./dyn";
export { playerVehicle, isDriving, enterVehicle, exitVehicle, enterable, canTake } from "./player";
export { spawnPed, pedsNear, panicPed, panicAround, hurtPed } from "./peds";
export { roadSpawnPoint } from "./ambient";
export { addVehicleListener, removeVehicleListener, type VehicleListener } from "./events";
export { inVehicle, ownsVehicle } from "./logic";
export {
  roadNet, netOf, nearestEdge, nearestNode, nodePath, routePoints, edgeBetween, lanePoint, laneOffset, sidewalkOffset, edgeDir,
  otherEnd, polyLength, type RoadNet, type NetEdge, type EdgePoint, type EdgeKind,
} from "./roads";
export { vdata, type VehData, type DynVehicle } from "./data";
export { playerSpeed } from "./system";
