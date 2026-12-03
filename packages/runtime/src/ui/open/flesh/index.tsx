/**
 * HUD layers of the systems added by docs/FLESHOUT.md, one per work package. OpenHud
 * mounts FleshHud once; each layer reads its own optional part of `state.open`.
 * `quiet` is true while a menu, dialogue or cutscene has the screen: layers hide
 * everything but what must stay readable.
 */
import type { ReactElement } from "react";
import { CityHud } from "./CityHud";
import { ClarityHud } from "./ClarityHud";
import { ExploreHud } from "./ExploreHud";
import { LifeHud } from "./LifeHud";
import { StoryHud } from "./StoryHud";
import { WildHud } from "./WildHud";

export function FleshHud({ quiet }: { quiet: boolean }): ReactElement {
  return (
    <>
      <ClarityHud quiet={quiet} />
      <StoryHud quiet={quiet} />
      <LifeHud quiet={quiet} />
      <ExploreHud quiet={quiet} />
      <WildHud quiet={quiet} />
      <CityHud quiet={quiet} />
    </>
  );
}
