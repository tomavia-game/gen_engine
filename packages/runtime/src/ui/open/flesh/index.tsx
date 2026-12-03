/**
 * HUD layers of the systems added by docs/FLESHOUT.md, one per work package. OpenHud
 * mounts FleshHud once; each layer reads its own optional part of `state.open`.
 * `quiet` is true while a menu, dialogue or cutscene has the screen: layers hide
 * everything but what must stay readable.
 *
 * G2 (wave 2) put the parts together: one prompt stack for every "what you can do here"
 * (PromptStack.tsx), one status column on the left for the small readouts (needs, the
 * collectible counter, the roof and sneak badges, companions; fleshStyle.ts), and the
 * busted banner and street event results in the notice lanes (ui/open/status.ts).
 */
import { useInsertionEffect, type ReactElement } from "react";
import { useHud } from "../../context";
import { CityHud } from "./CityHud";
import { ClarityHud } from "./ClarityHud";
import { ExploreHud } from "./ExploreHud";
import { injectFleshStyles } from "./fleshStyle";
import { CompanionStrip, LifeHud } from "./LifeHud";
import { PromptStack } from "./PromptStack";
import { StoryHud } from "./StoryHud";
import { WildHud } from "./WildHud";

/** "Sneaking" while the toggle is on (the sim's stealth view, or the input layer's toggle). */
function SneakBadge({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, game } = useHud();
  const on = !!state.open?.stealth?.sneaking || (!!game?.sneaking && !state.open?.vehicle);
  if (quiet || !on || state.mode !== "playing") return null;
  return <div className="gx-ow-chips"><div className="gx-chip gx-ow-tag is-sneak" role="status">Sneaking</div></div>;
}

export function FleshHud({ quiet }: { quiet: boolean }): ReactElement {
  useInsertionEffect(() => injectFleshStyles(), []);
  return (
    <>
      <ClarityHud quiet={quiet} />
      <StoryHud quiet={quiet} />
      <LifeHud quiet={quiet} />
      <CityHud quiet={quiet} />
      <PromptStack quiet={quiet} />
      <div className="gx-fl-col">
        <WildHud quiet={quiet} />
        <ExploreHud quiet={quiet} />
        <SneakBadge quiet={quiet} />
        <CompanionStrip quiet={quiet} />
      </div>
    </>
  );
}
