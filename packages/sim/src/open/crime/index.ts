/**
 * What other systems use from the crime system (S5 missions, S2 vehicles, the bots).
 * See packages/sim/ARCHITECTURE.md, "Crime, factions, arsenal, money".
 */
export { crime, type CrimeData } from "./data";
export {
  addWanted, clearWanted, setStars, stars, maxStars, hasWanted, reportCrime, reportKnownCrime, lawSeesPlayer, lawMembers, sees, wantedView, inGrace,
  type CrimeKind,
} from "./wanted";
export { addRep, changeRep, setRep, repOf, attitudeOf, factionHostile, lawFaction, factionOf, provoke, registerArrestFirst, type Attitude } from "./factions";
export { registerPursuitCars, rankFor, isPursuer, isPatrol, type PursuitCars } from "./pursuit";
export { giveMoney, takeMoney, rewardMoney, money, currency, garagePrice, useGarage, registerGarageVehicles, type GarageVehicles } from "./economy";
export { addToWheel, selectWeapon, currentWeapon, magOf, magSize, reserveOf, startReload, hasArsenal, wheel } from "./arsenal";
