/**
 * "What now?": the goal, the next step and why, every active objective, in an open
 * world what else is on offer (the free-roam list, with Track), and the controls for
 * the device in use. Opened with H or Tab, the left stick click, or
 * the "?" button; the game is paused while it is open. The pause menu shows the
 * same summary above its buttons.
 */
import { useRef, type ReactElement } from "react";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { Icon } from "../icons";
import { ObjectivesSummary } from "./Summary";
import { ControlsReference } from "./Pause";
import { HelpGlyph } from "../HelpGlyph";
import { TodoList } from "../open/flesh/ClarityHud";
import { AbandonMission } from "../open/MissionCards";

export function HelpPanel({ onClose }: { onClose(): void }): ReactElement {
  const { sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const close = () => {
    sound("ui_back");
    onClose();
  };
  useMenu(ref, { onBack: close, onPause: close, onMove: () => sound("ui_move") });
  return (
    <div className="gx-screen gx-scrim" style={{ zIndex: 3 }}>
      <div className="gx-panel gx-modal gx-help" ref={ref} role="dialog" aria-label="What now?">
        <div className="gx-modal-head">
          <h2 className="gx-modal-title gx-display">What now?</h2>
          <span className="gx-modal-sub" style={{ display: "inline-flex", alignItems: "center", gap: ".4em" }}>
            <HelpGlyph /> or <Glyph action="back" /> back to the game
          </span>
        </div>
        <div className="gx-pause-cols">
          <div>
            <ObjectivesSummary />
            <TodoList />
          </div>
          <ControlsReference />
        </div>
        <button type="button" className="gx-btn" data-gx-autofocus="" {...{ [NAV_ATTR]: "" }} onClick={close}>
          <Icon name="play" /> Back to the game
        </button>
        <AbandonMission onDone={close} />
      </div>
    </div>
  );
}
