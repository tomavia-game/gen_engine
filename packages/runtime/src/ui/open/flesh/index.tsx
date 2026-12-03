/**
 * HUD layers of the systems added by docs/FLESHOUT.md, one per work package. OpenHud
 * mounts FleshHud once; each layer reads its own optional part of `state.open`.
 * `quiet` is true while a menu, dialogue or cutscene has the screen: layers hide
 * everything but what must stay readable.
 *
 * G2 (wave 2) put the parts together: one prompt stack for every "what you can do here"
 * (PromptStack.tsx), one status column on the left for the small readouts (needs, the
 * collectible counter, the roof and sneak badges, companions), a top-centre column for
 * the call and the street event card, a bottom-centre column for the prompt stack, the
 * notice meter and the lesson (fleshStyle.ts: they stack instead of overlapping), and
 * the busted banner and street event results in the notice lanes (ui/open/status.ts).
 */
import { useEffect, useInsertionEffect, type ReactElement } from "react";
import { useHud } from "../../context";
import { CityHud } from "./CityHud";
import { ClarityHud } from "./ClarityHud";
import { ExploreHud } from "./ExploreHud";
import { injectFleshStyles } from "./fleshStyle";
import { CompanionStrip, LifeHud } from "./LifeHud";
import { PromptStack } from "./PromptStack";
import { StoryCall, StoryHud, StoryStealth } from "./StoryHud";
import { WildHud } from "./WildHud";

/** "Sneaking" while the toggle is on (the sim's stealth view, or the input layer's toggle). */
function SneakBadge({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, game } = useHud();
  const on = !!state.open?.stealth?.sneaking || (!!game?.sneaking && !state.open?.vehicle);
  if (quiet || !on || state.mode !== "playing") return null;
  return <div className="gx-ow-chips"><div className="gx-chip gx-ow-tag is-sneak" role="status">Sneaking</div></div>;
}

/**
 * On touch the open HUD's own blocks (the minimap cluster with its menu row, the mission
 * panel) change height with their content and the screen; the status column starts under
 * the menu row and, in portrait, the cards under the mission panel. Measured a few times a
 * second into CSS variables on the HUD root (fleshStyle.ts reads them, with fallbacks).
 */
function useTouchAnchors(on: boolean): void {
  useEffect(() => {
    if (!on || typeof document === "undefined") return;
    let last = "";
    const measure = () => {
      const root = document.querySelector<HTMLElement>(".gx-ow");
      if (!root) return;
      const r = root.getBoundingClientRect();
      const menu = root.querySelector(".gx-ow-mbtns")?.getBoundingClientRect();
      const panel = root.querySelector(".gx-ow-right")?.getBoundingClientRect();
      const col = menu ? `${Math.round(menu.bottom - r.top + 6)}px` : "";
      const top = panel ? `${Math.round(panel.bottom - r.top + 6)}px` : "";
      if (col + top === last) return;
      last = col + top;
      if (col) root.style.setProperty("--gx-fl-coltop", col);
      else root.style.removeProperty("--gx-fl-coltop");
      if (top) root.style.setProperty("--gx-fl-toptop", top);
      else root.style.removeProperty("--gx-fl-toptop");
    };
    measure();
    const id = window.setInterval(measure, 400);
    return () => window.clearInterval(id);
  }, [on]);
}

export function FleshHud({ quiet }: { quiet: boolean }): ReactElement {
  useInsertionEffect(() => injectFleshStyles(), []);
  const { kind } = useHud();
  useTouchAnchors(kind === "touch");
  return (
    <>
      <StoryHud quiet={quiet} />
      <CityHud quiet={quiet} />
      <div className="gx-fl-top">
        <StoryCall quiet={quiet} />
        <LifeHud quiet={quiet} />
      </div>
      <div className="gx-fl-bottom">
        <PromptStack quiet={quiet} />
        <StoryStealth quiet={quiet} />
        <ClarityHud quiet={quiet} />
      </div>
      <div className="gx-fl-col">
        <WildHud quiet={quiet} />
        <ExploreHud quiet={quiet} />
        <SneakBadge quiet={quiet} />
        <CompanionStrip quiet={quiet} />
      </div>
    </>
  );
}
