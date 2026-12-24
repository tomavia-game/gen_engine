import { registerHows } from "../../guide/how";
import { registerOpenSystem } from "../systems";
import { tutorialSystem } from "./system";
import { registerCoreTodo } from "./todo";

registerHows();
registerCoreTodo();
registerOpenSystem(tutorialSystem);
