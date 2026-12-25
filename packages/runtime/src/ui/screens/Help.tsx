import { useRef, type ReactElement } from "react";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { Icon } from "../icons";
import { ObjectivesSummary } from "./Summary";
import { ControlsReference } from "./Pause";
import { TodoList } from "../open/flesh/ClarityHud";
import { AbandonMission } from "../open/MissionCards";
import { Dress } from "../kits/made/Dress";

export function HelpPanel({ onClose }: { onClose(): void }): ReactElement {
  const { sound, kind } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const close = () => {
    sound("ui_back");
    onClose();
  };
  useMenu(ref, { onBack: close, onPause: close, onMove: () => sound("ui_move") });
  return (
    <div className="gx-screen gx-scrim" style={{ zIndex: 3 }}>
      <div className="gx-panel gx-modal gx-help" ref={ref} role="dialog" aria-label="Help">
        <Dress at="sheet" />
        <div className="gx-modal-head">
          <h2 className="gx-modal-title gx-display">Help</h2>
        </div>
        <div className="gx-pause-cols">
          <div>
            <ObjectivesSummary />
            <TodoList />
          </div>
          <ControlsReference />
        </div>
        <button type="button" className="gx-btn" data-gx-autofocus="" {...{ [NAV_ATTR]: "" }} onClick={close}>
          <Icon name="play" /> Back to the game {kind === "touch" ? null : <Glyph action="back" />}
        </button>
        <AbandonMission onDone={close} />
      </div>
    </div>
  );
}
