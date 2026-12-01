/** Engine text with control tokens drawn as the control for the device in use. */
import { Fragment, type ReactElement } from "react";
import { useHud } from "./context";
import { GlyphFor, ACTION_ICON } from "./Glyph";
import { Icon } from "./icons";
import { actionName, interactTarget } from "./labels";
import { parseTokens, plainText, type ControlToken } from "./tokens";
import { openBindingLabel, type OpenAction } from "../input/openBindings";

/** The on-screen touch button's label for a token, matching TouchControls. */
export function useTouchLabel(): (t: ControlToken) => string {
  const { spec, state } = useHud();
  return (t) => {
    if (t === "jump") return "Jump";
    if (t === "interact") return interactTarget(state, spec)?.verb ?? "Use";
    if (t === "item") return "Item";
    if (t === "move") return "Move";
    if (t === "attack" || t === "secondary" || t === "special" || t === "dash") return actionName(t, spec, state.player);
    // Open-world tokens: the label the touch layout puts on that button.
    return openBindingLabel(t as OpenAction, "touch")[0] ?? t;
  };
}

function TouchControl({ token, label }: { token: ControlToken; label: string }): ReactElement {
  if (token === "move" || token === "steer") return <span className="gx-tokword">left stick</span>;
  return (
    <span className="gx-tokchip">
      <span className="gx-tapicon"><Icon name={ACTION_ICON[token]} /></span>
      {label}
    </span>
  );
}

/** Re-renders with the HUD, so the glyphs follow a device change while the text is up. */
export function TokenText({ text }: { text: string }): ReactElement {
  const { kind, view, game } = useHud();
  const profile = game?.profile ?? "classic";
  const touchLabel = useTouchLabel();
  const parts = parseTokens(text, profile);
  return (
    <span className="gx-toktext" aria-label={plainText(text, kind, view, touchLabel, profile)}>
      <span aria-hidden>
        {parts.map((p, i) => (
          <Fragment key={i}>
            {"text" in p ? p.text
              : kind === "touch" ? <TouchControl token={p.token} label={touchLabel(p.token)} />
              : <GlyphFor action={p.token} kind={kind} view={view} profile={profile} />}
          </Fragment>
        ))}
      </span>
    </span>
  );
}
