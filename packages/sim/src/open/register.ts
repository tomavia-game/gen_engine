/**
 * Loads every open-world system so it registers its OpenSystem and its vocabulary
 * implementations. Each work package adds exactly one import line here, in its own
 * slot, and touches nothing else in this file (docs/OPENWORLD.md, "Work packages"):
 *
 *   S1 core       import "./core/register";
import "./crime/register";
 *   S2 vehicles   import "./vehicles/register";    (also ambient traffic and pedestrians)
 *   S3 crime      import "./crime/register";       (wanted, factions, arsenal, money)
 *   S4 survival   import "./survival/register";
 *   S5 missions   import "./missions/register";
 *
 * Imported by game.ts (so every Game has them) and by coverage.test.ts.
 */
import "./core/register";
import "./vehicles/register";
import "./crime/register";
import "./survival/register";
import "./missions/register";
export {};
