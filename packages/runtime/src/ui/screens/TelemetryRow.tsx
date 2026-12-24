import { useState, type ReactElement } from "react";
import type { TelemetryChoice } from "../../contracts";
import { useHud } from "../context";
import { NAV_ATTR } from "../nav";
import { Icon } from "../icons";

export function TelemetryRow({ choice }: { choice: TelemetryChoice }): ReactElement {
  const { sound } = useHud();
  const blocked = choice.blocked();
  const [on, setOn] = useState(() => choice.enabled());
  const note = blocked && !on
    ? "This is off because your browser asks sites not to track you."
    : "This helps improve future games. Your account, your name and anything you type are not sent.";
  return (
    <div data-gx-telemetry={on ? "on" : "off"} style={{ display: "flex", flexDirection: "column", gap: ".25em" }}>
      <button
        type="button"
        className="gx-btn"
        aria-pressed={on}
        {...{ [NAV_ATTR]: "" }}
        onClick={() => {
          sound("ui_select");
          const next = !on;
          choice.set(next);
          setOn(next);
        }}
      >
        <Icon name="scroll" /> Share anonymous play data: {on ? "On" : "Off"}{" "}
        <span style={{ opacity: 0.7, fontWeight: 400 }}>(switch {on ? "off" : "on"})</span>
      </button>
      <span style={{ fontSize: ".8em", opacity: 0.75, lineHeight: 1.35 }}>{note}</span>
    </div>
  );
}
