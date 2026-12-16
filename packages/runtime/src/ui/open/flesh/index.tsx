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
 * #140: the toasts head the status column too (PlayHud leaves them out of its top-left
 * block in an open world), so a toast pushes the chips down instead of covering them; on
 * touch, where that column is a short strip beside the minimap's menu row, they follow the
 * top-centre cards, and the column starts under them.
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
import { Toasts } from "../../play/NoticeViews";

/** "Sneaking" while the toggle is on (the sim's stealth view, or the input layer's toggle). */
function SneakBadge({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, game } = useHud();
  const on = !!state.open?.stealth?.sneaking || (!!game?.sneaking && !state.open?.vehicle);
  if (quiet || !on || state.mode !== "playing") return null;
  return <div className="gx-ow-chips"><div className="gx-chip gx-ow-tag is-sneak" role="status">Sneaking</div></div>;
}

/**
 * On touch the open HUD's own blocks (the minimap cluster with its menu row, the mission
 * panel, the top-centre cards) change height with their content and the screen. In portrait
 * the status column starts under the menu row and the cards under the mission panel; in
 * landscape, where the stick leaves no room under the menu row, the status column starts
 * under the top-centre cards. Measured a few times a second into CSS variables on the HUD
 * root's play layer (fleshStyle.ts reads them, with fallbacks). #140: in landscape the
 * status column also starts right of the whole cluster (its menu row is wider than the
 * minimap), and the centre cards and banners keep between the cluster and the mission panel.
 */
function useTouchAnchors(on: boolean): void {
  useEffect(() => {
    if (!on || typeof document === "undefined") return;
    let last = "";
    const measure = () => {
      const root = document.querySelector<HTMLElement>(".gx-ow");
      if (!root) return;
      const r = root.getBoundingClientRect();
      const below = (sel: string) => {
        const b = root.querySelector(sel)?.getBoundingClientRect();
        return b ? `${Math.round(b.bottom - r.top + 6)}px` : "";
      };
      const rightOf = (sel: string) => {
        const b = root.querySelector(sel)?.getBoundingClientRect();
        return b ? `${Math.round(b.right - r.left + 6)}px` : "";
      };
      const leftOf = (sel: string) => {
        const b = root.querySelector(sel)?.getBoundingClientRect();
        return b ? `${Math.round(r.right - b.left + 6)}px` : "";
      };
      const vars: [string, string][] = [
        // The whole cluster: its last rows are the menu buttons and, inside a building, the way out (#140).
        ["--gx-fl-coltop", below(".gx-ow-cluster")],
        ["--gx-fl-toptop", below(".gx-ow-right")],
        ["--gx-fl-cardsend", below(".gx-fl-top")],
        ["--gx-fl-clusterright", rightOf(".gx-ow-cluster")],
        ["--gx-fl-panelleft", leftOf(".gx-ow-panel")],
      ];
      const key = vars.map((v) => v[1]).join(",");
      if (key === last) return;
      last = key;
      // On the HUD's play layer, so the centre cards (PlayHud, outside .gx-ow) can read them too.
      const host = root.parentElement ?? root;
      for (const [name, v] of vars) {
        if (v) host.style.setProperty(name, v);
        else host.style.removeProperty(name);
      }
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
        {!quiet && kind === "touch" ? <Toasts /> : null}
      </div>
      <div className="gx-fl-bottom">
        <PromptStack quiet={quiet} />
        <StoryStealth quiet={quiet} />
        <ClarityHud quiet={quiet} />
      </div>
      <div className="gx-fl-col">
        {!quiet && kind !== "touch" ? <Toasts /> : null}
        <WildHud quiet={quiet} />
        <ExploreHud quiet={quiet} />
        <SneakBadge quiet={quiet} />
        <CompanionStrip quiet={quiet} />
      </div>
    </>
  );
}
