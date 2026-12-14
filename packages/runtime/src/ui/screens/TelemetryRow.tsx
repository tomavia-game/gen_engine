/**
 * The pause menu's play-data switch (docs/feedback/streams/h-telemetry.md, decision 7).
 * Built like the menu's other setting rows (graphics, camera): one button that says the
 * current state and what pressing it does. When the browser asks sites not to track, the
 * row says it is off and why, and cannot be switched on.
 */
import { useState, type ReactElement } from "react";
import type { TelemetryChoice } from "../../contracts";
import { useHud } from "../context";
import { NAV_ATTR } from "../nav";
import { Icon } from "../icons";

export function TelemetryRow({ choice }: { choice: TelemetryChoice }): ReactElement {
  const { sound } = useHud();
  const blocked = choice.blocked();
  const [on, setOn] = useState(() => !blocked && choice.enabled());
  const note = blocked
    ? "Off because your browser asks sites not to track you."
    : "Helps improve future games. No account, name or anything you type is sent.";
  return (
    <div data-gx-telemetry={on ? "on" : "off"} style={{ display: "flex", flexDirection: "column", gap: ".25em" }}>
      <button
        type="button"
        className="gx-btn"
        aria-pressed={on}
        aria-disabled={blocked || undefined}
        {...(blocked ? {} : { [NAV_ATTR]: "" })}
        style={blocked ? { opacity: 0.6, cursor: "default" } : undefined}
        onClick={() => {
          if (blocked) return;
          sound("ui_select");
          const next = !on;
          choice.set(next);
          setOn(next);
        }}
      >
        <Icon name="scroll" /> Share anonymous play data: {on ? "On" : "Off"}
        {!blocked && " "}
        {!blocked && <span style={{ opacity: 0.7, fontWeight: 400 }}>(switch {on ? "off" : "on"})</span>}
      </button>
      <span style={{ fontSize: ".8em", opacity: 0.75, lineHeight: 1.35 }}>{note}</span>
    </div>
  );
}
