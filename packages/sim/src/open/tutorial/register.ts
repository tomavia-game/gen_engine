/**
 * K1 clarity: the opening lessons, the free-roam list and mission tracking (docs/FLESHOUT.md).
 *
 * Registers the package's OpenSystem (order 60), the engine's `how` lines and the core
 * free-roam sources. How another system adds to these:
 *
 *   import { registerHow } from "../../guide/registry";
 *   registerHow("job", ({ name }) => `Go to ${name || "the depot"} and press {interact} to start a shift.`);
 *
 *   import { registerTodoSource, todoDist } from "../tutorial/todo";
 *   registerTodoSource((g, here) => [{ id: "job:taxi", kind: "job", title: "Taxi shifts", text: "...", area, x, y, dist: todoDist(here, area, x, y) }]);
 */
import { registerHows } from "../../guide/how";
import { registerOpenSystem } from "../systems";
import { tutorialSystem } from "./system";
import { registerCoreTodo } from "./todo";

registerHows();
registerCoreTodo();
registerOpenSystem(tutorialSystem);
