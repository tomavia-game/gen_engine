/**
 * Touch controls of an open world. The input layer decides the layout
 * (`touchLayout`: foot, drive or build) and what every control means; this draws it
 * and feeds `GameInput.touch`:
 * - foot: the classic touch controls plus the layout's extras (reload, swap);
 * - drive: the left stick steers (point where to go), Brake, Drift, Get out, Horn,
 *   Fire when armed;
 * - build: Place and Mine, Next and Prev block, Done, and a tap on the world picks
 *   the cell to build on.
 * The top row (map, crafting, build) is drawn beside the minimap by OpenHud.
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactElement } from "react";
import { useHud } from "../context";
import { Icon, type IconName } from "../icons";
import { Stick, TouchControls, fitStyle, useTouchOptions } from "../TouchControls";
import { stickSides, touchButtonStyle, type TouchLayoutOptions } from "../touchPlace";
import { touchLayout, type TouchControl } from "../../input/touch";

const ICONS = new Set<string>(["sword", "shot", "bomb", "star", "dash", "jump", "hand", "potion", "restart", "chevron", "down", "door", "sound", "plus", "check", "route", "campfire", "gem"]);

function OpenTouchButton({ c, touch }: { c: TouchControl; touch: TouchLayoutOptions }): ReactElement {
  const { game } = useHud();
  const [down, setDown] = useState(false);
  const held = useRef(false);
  const press = (on: boolean) => {
    if (!game || held.current === on) return;
    held.current = on;
    setDown(on);
    if (c.bit !== undefined) game.touch.button(c.bit, on);
    if (c.drive) game.touch.drive(c.drive, on);
    if (on && c.intent) game.touch.intent(c.intent);
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  // Never leave a button held when the layout changes under the thumb.
  useEffect(() => () => pressRef.current(false), []);
  const big = c.size === "big";
  const icon = (ICONS.has(c.icon) ? c.icon : "plus") as IconName;
  return (
    <button
      type="button"
      className={`gx-tbtn gx-ow-tbtn-${c.id}${big ? " is-big" : ""}${c.id === "brake" || c.id === "place" ? " is-primary" : ""}${down ? " is-down" : ""}`}
      style={fitStyle(touchButtonStyle(c.at, big, touch), touch, !!game?.twinStick)}
      aria-label={c.label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        game?.touch.activity();
        press(true);
      }}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      onLostPointerCapture={() => press(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icon name={icon} />
      <span className="gx-tbtn-label">{c.label}</span>
    </button>
  );
}

/** In build mode, a tap on the buttons' side of the world (the right, or the left with the stick on the right) picks the cell to build on. */
function TapLayer({ mirrored }: { mirrored: boolean }): ReactElement {
  const { game } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => () => game?.touch.clearTap(), [game]);
  const tap = (e: RPointerEvent<HTMLDivElement>) => {
    // CSS pixels in the game element: the HUD root covers it exactly.
    const root = ref.current?.closest(".gx-root")?.getBoundingClientRect();
    if (!root || !game) return;
    game.touch.activity();
    game.touch.tap(e.clientX - root.left, e.clientY - root.top);
  };
  return <div ref={ref} className="gx-ow-taplayer" style={mirrored ? { left: 0, right: "50%" } : undefined} onPointerDown={tap} aria-hidden />;
}

export function OpenTouch(): ReactElement | null {
  const { state, spec, game } = useHud();
  const touch = useTouchOptions();
  if (!game) return null;
  const layout = touchLayout(state, spec);
  return (
    <>
      {layout.classic ? <TouchControls /> : (
        <div className="gx-touch" aria-label="Touch controls">
          {layout.tapToTarget ? <TapLayer mirrored={touch.stick === "right"} /> : null}
          <Stick side={stickSides(touch).move} onChange={(x, y) => game.touch.move(x, y)} />
        </div>
      )}
      <div className="gx-touch" aria-label={layout.mode === "drive" ? "Driving controls" : layout.mode === "build" ? "Building controls" : "More controls"} data-mode={layout.mode}>
        {layout.buttons.map((c) => <OpenTouchButton key={`${layout.mode}:${c.id}`} c={c} touch={touch} />)}
      </div>
    </>
  );
}
