import type { Site } from "@gen/spec";
import type { Game } from "../../game";
import { currentSite } from "../sites/state";

export const siteAt = (g: Game, pad = 0): Site | undefined => currentSite(g, pad);

export const nearSite = (g: Game): boolean => !!siteAt(g, 3);
