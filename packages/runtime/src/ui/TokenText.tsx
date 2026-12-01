/** Engine text with control tokens drawn as the control for the device in use. */
import { Fragment, type ReactElement } from "react";
import { useHud } from "./context";
import { GlyphFor, ACTION_ICON } from "./Glyph";
import { Icon } from "./icons";
import { actionName, interactTarget } from "./labels";
import { parseTokens, plainText, type ControlToken } from "./tokens";

/** The on-screen touch button's label for a token, matching TouchControls. */
export function useTouchLabel(): (t: ControlToken) => string {
  const { spec, state } = useHud();
  return (t) => {
    if (t === "jump") return "Jump";
    if (t === "interact") return interactTarget(state, spec)?.verb ?? "Use";
    if (t === "item") return "Item";
    if (t === "move") return "Move";
    return actionName(t, spec, state.player);
  };
}

function TouchControl({ token, label }: { token: ControlToken; label: string }): ReactElement {
  if (token === "move") return <span className="gx-tokword">left stick</span>;
  return (
    <span className="gx-tokchip">
      <span className="gx-tapicon"><Icon name={ACTION_ICON[token]} /></span>
      {label}
    </span>
  );
}

/** Re-renders with the HUD, so the glyphs follow a device change while the text is up. */
export function TokenText({ text }: { text: string }): ReactElement {
  const { kind, view } = useHud();
  const touchLabel = useTouchLabel();
  const parts = parseTokens(text);
  return (
    <span className="gx-toktext" aria-label={plainText(text, kind, view, touchLabel)}>
      <span aria-hidden>
        {parts.map((p, i) => (
          <Fragment key={i}>
            {"text" in p ? p.text
              : kind === "touch" ? <TouchControl token={p.token} label={touchLabel(p.token)} />
              : <GlyphFor action={p.token} kind={kind} view={view} />}
          </Fragment>
        ))}
      </span>
    </span>
  );
}
