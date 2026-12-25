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

function SneakBadge({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, game } = useHud();
  const on = !!state.open?.stealth?.sneaking || (!!game?.sneaking && !state.open?.vehicle && state.player.abilities.includes("sneak"));
  if (quiet || !on || state.mode !== "playing") return null;
  return <div className="gx-ow-chips"><div className="gx-chip gx-ow-tag is-sneak" role="status">Sneaking</div></div>;
}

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
        ["--gx-fl-coltop", below(".gx-ow-cluster")],
        ["--gx-fl-toptop", below(".gx-ow-right")],
        ["--gx-fl-cardsend", below(".gx-fl-top")],
        ["--gx-fl-clusterright", rightOf(".gx-ow-cluster")],
        ["--gx-fl-panelleft", leftOf(".gx-ow-panel")],
      ];
      const key = vars.map((v) => v[1]).join(",");
      if (key === last) return;
      last = key;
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

export function FleshHud({ quiet, toasts = true }: { quiet: boolean; toasts?: boolean }): ReactElement {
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
        {toasts && !quiet && kind === "touch" ? <Toasts /> : null}
      </div>
      <div className="gx-fl-bottom">
        <PromptStack quiet={quiet} />
        <StoryStealth quiet={quiet} />
        <ClarityHud quiet={quiet} />
      </div>
      <div className="gx-fl-col">
        {toasts && !quiet && kind !== "touch" ? <Toasts /> : null}
        <WildHud quiet={quiet} />
        <ExploreHud quiet={quiet} />
        <SneakBadge quiet={quiet} />
        <CompanionStrip quiet={quiet} />
      </div>
    </>
  );
}
