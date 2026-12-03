/**
 * G2: the one prompt of an open world (docs/FLESHOUT.md, wave 2). Every system's "what you
 * can do here" (the core's interact target, the explore, wild, nearby and city prompts)
 * shows in one list at the bottom centre, each line with the one control that does it:
 * Interact, Jump, then the second and third choices (T and U on a keyboard, X and Y on a
 * pad). What owns which control comes from `promptStack` (input/prompts.ts), the same
 * function the input layer reads, so the screen and the keys always agree.
 *
 * On touch every line is a button: Interact and Jump lines press that button while held,
 * the others send their command. With a mouse the command lines are clickable too.
 */
import { useInsertionEffect, type PointerEvent as ReactPointerEvent, type ReactElement } from "react";
import { UI_ATTR } from "../../../input/dom";
import { promptStack, type PromptControl, type PromptEntry, type PromptStack as Stack } from "../../../input/prompts";
import { useHud } from "../../context";
import { Glyph } from "../../Glyph";
import { interactTarget } from "../../labels";
import { TokenText } from "../../TokenText";

const uiAttr = { [UI_ATTR]: "" };
const STYLE_ID = "gx-stack-css";

const CSS = `
.gx-stack{position:absolute;left:50%;bottom:calc(var(--gx-eb) + 5.2em);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.3em;width:min(26em,70cqw);pointer-events:none;z-index:3}
.gx-ow[data-kind="touch"] .gx-stack{bottom:calc(var(--gx-eb) + 11.5em);width:min(22em,56cqw)}
.gx-stack-name{font-weight:800;font-size:.88em;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.gx-stack-row{display:flex;align-items:center;gap:.5em;max-width:100%;padding:.32em .8em .32em .45em;font:inherit;font-weight:700;color:inherit;text-align:left;line-height:1.25}
.gx-stack-row>span.gx-stack-t{display:flex;flex-direction:column;min-width:0}
.gx-stack-row small{font-weight:600;font-size:.78em;color:var(--gx-ink-dim)}
button.gx-stack-row{cursor:pointer;pointer-events:auto;touch-action:none;user-select:none}
button.gx-stack-row:hover,button.gx-stack-row:focus-visible{outline:2px solid var(--gx-accent);outline-offset:1px}
.gx-stack-row.is-info{opacity:.9;font-weight:600}
.gx-stack-row.is-urgent{background:rgba(150,40,20,.88)}
.gx-stack-row.is-jump .gx-glyph{filter:drop-shadow(0 0 .3em var(--gx-accent))}
`;

function useStackStyles(): void {
  useInsertionEffect(() => {
    if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
    const el = document.createElement("style");
    el.id = STYLE_ID;
    el.textContent = CSS;
    document.head.appendChild(el);
  }, []);
}

const GLYPH: Record<Exclude<PromptControl, null>, "interact" | "jump" | "option" | "option2"> = {
  interact: "interact", jump: "jump", option: "option", option2: "option2",
};

/** The glyph of a stack control on the device in use; nothing for a control the pad cannot press now. */
export function StackGlyph({ control, padOptions = 2 }: { control: PromptControl; padOptions?: number }): ReactElement | null {
  const { kind } = useHud();
  if (!control || kind === "touch") return null;
  if (kind === "gamepad" && ((control === "option" && padOptions < 1) || (control === "option2" && padOptions < 2))) return null;
  return <Glyph action={GLYPH[control]} />;
}

/** The stack as the HUD shows it: the core's own words for its interact target. */
export function useStack(): Stack {
  const { state, spec } = useHud();
  return promptStack(state, spec, { coreLabel: (s, sp) => interactTarget(s, sp)?.phrase ?? null });
}

function Row({ e, stack }: { e: PromptEntry; stack: Stack }): ReactElement {
  const { kind, game, send, sound } = useHud();
  const cls = `gx-chip gx-stack-row${e.info ? " is-info" : ""}${e.urgent ? " is-urgent" : ""}${e.control === "jump" ? " is-jump" : ""}`;
  const body = (
    <>
      <StackGlyph control={e.control} padOptions={stack.padOptions} />
      <span className="gx-stack-t">
        <span><TokenText text={e.label} /></span>
        {e.detail ? <small>{e.detail}</small> : null}
      </span>
    </>
  );
  if (e.info) return <div className={cls} role="status">{body}</div>;
  const touch = kind === "touch";
  // A held sim button (Interact, Jump): pressable on touch only; keys and pads press it themselves.
  if (e.bit !== undefined && !e.cmd) {
    if (!touch || !game) return <div className={cls} role="status">{body}</div>;
    const hold = (down: boolean) => (ev: ReactPointerEvent) => {
      ev.preventDefault();
      game.touch.button(e.bit!, down);
    };
    return (
      <button type="button" className={cls} aria-label={e.label}
        onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onPointerLeave={hold(false)}>
        {body}
      </button>
    );
  }
  return (
    <button type="button" className={cls} aria-label={e.label} onClick={() => {
      if (!e.cmd) return;
      sound("ui_select");
      send(e.cmd);
    }}>
      {body}
    </button>
  );
}

export function PromptStack({ quiet }: { quiet: boolean }): ReactElement | null {
  useStackStyles();
  const { state } = useHud();
  const stack = useStack();
  if (quiet || state.mode !== "playing") return null;
  // A running job's Stop has its own button on the job panel (CityHud); it keeps its control here.
  const shown = stack.entries.filter((e) => !e.id.startsWith("city:stop:"));
  if (!shown.length) return null;
  return (
    <div className="gx-stack" role="group" aria-label={stack.title ? `${stack.title}: what you can do` : "What you can do here"} data-gx-avoid="" {...uiAttr}>
      {stack.title ? <div className="gx-stack-name">{stack.title}</div> : null}
      {shown.map((e) => <Row key={e.id} e={e} stack={stack} />)}
    </div>
  );
}
