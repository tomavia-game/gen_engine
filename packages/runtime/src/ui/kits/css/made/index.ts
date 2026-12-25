import { HUD_MOTIF_IDS } from "@gen/spec";
import { MADE_BASE } from "./base";
import { MADE_BOARDS } from "./boards";
import { MADE_MAP } from "./map";
import { MADE_MENUS } from "./menus";
import { MOTIF_CSS } from "./motifs";
import { MADE_PLACES } from "./places";
import { MADE_SMALL } from "./small";
import { MADE_SLOTS } from "./slots";
import { surfaceCss } from "./surfaces";

export const MADE_CSS = [MADE_BASE, ...HUD_MOTIF_IDS.map((m) => surfaceCss(m) + MOTIF_CSS[m]), MADE_SLOTS, MADE_MENUS, MADE_BOARDS, MADE_PLACES, MADE_MAP, MADE_SMALL].join("\n");
