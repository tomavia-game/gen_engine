/**
 * Pure layout decisions of the in-play HUD (PlayHud.tsx), kept apart so they can be tested
 * without a DOM.
 */
import type { InputKind } from "../../contracts";

/**
 * Where the boss bar and the bark caption above it go (#126).
 *
 * - `"top"`: first in the top-centre column (`.gx-tc`), above the wave counter and the hint.
 *   The column stacks its children, so none of them can overlap, and while a boss is in it
 *   (`.gx-tc.has-boss`) the centre banners start below the column (styles.ts).
 * - `"bottom"`: the bottom-centre slot (`.gx-bc`), as before.
 *
 * Side view puts them at the top, where platformers put a boss bar: a locked side-view boss
 * room is framed with its floor on the bottom edge of the view (the 2D camera clamps to the
 * room's bounds, `render2d/camera.ts`), so a bottom stack sits on the strip the player fights
 * on. The top of a side-view room is ceiling or sky. The top is stable: the bar never moves or
 * fades mid-fight.
 *
 * Touch puts them at the top in every view: the touch layout always lifted the bottom slot to
 * the top of the screen, out of the thumbs' way, but as a second box beside the top-centre
 * column, so the boss bar, the caption and the hint under it could overlap. In the column they
 * stack instead.
 *
 * Top view with keys or a pad keeps the bottom slot: its camera centres the player, so the
 * bottom strip of a boss room is wall, not where the player stands
 * (scripts/boss-hud-check.mjs samples the top_lanternfox boss room to show it). Open worlds
 * keep theirs.
 */
export type BossSlot = "top" | "bottom";

export function bossSlot(view: "side" | "top", kind: InputKind, open: boolean): BossSlot {
  if (open) return "bottom";
  return view === "side" || kind === "touch" ? "top" : "bottom";
}
