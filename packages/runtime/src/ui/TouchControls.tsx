/**
 * On-screen controls for touch devices, drawn by the HUD and fed into the
 * same InputSource as every other device (through `GameInput.touch`).
 *
 * - Left half: a floating stick that appears under the thumb and follows it
 *   if the thumb drifts too far.
 * - Right side: action buttons sized for thumbs, only those the game uses,
 *   in fixed slots so a button never moves under a thumb when another one
 *   appears. Interact shows only when there is something to interact with.
 * - Top view with twin-stick aiming: a second floating stick on the right
 *   aims and attacks while held; the remaining buttons sit above it.
 * - The player's touch options (Pause, Controls; `useTouchOptions`): with the stick on
 *   the right everything above is mirrored, and the size scales the buttons
 *   (`touchPlace.ts`).
 */
import { Button } from "@gen/spec";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactElement, type ReactNode } from "react";
import { useHud } from "./context";
import { Icon, type IconName } from "./icons";
import { radialDeadZone } from "../input/stick";
import { TOUCH_TUNING } from "../input/bindings";
import { actionName, interactTarget } from "./labels";
import { ItemIcon } from "./play/Status";
import type { Action } from "../input/bindings";
import { stickSides, touchButtonStyle, touchFitSize, touchOptions, type TouchLayoutOptions } from "./touchPlace";

/** Stick radius in em; must match .gx-stick in styles.ts. */
const STICK_R_EM = 4.2;
/** The base follows the thumb once it is this many radii away. */
const FOLLOW = 1.35;

export function Stick({ side, aim, onChange }: { side: "left" | "right"; aim?: boolean; onChange(x: number, y: number, active: boolean): void }): ReactElement {
  const { game } = useHud();
  const zone = useRef<HTMLDivElement>(null);
  const pid = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const [view, setView] = useState<{ ox: number; oy: number; kx: number; ky: number } | null>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  useEffect(() => () => changeRef.current(0, 0, false), []);

  const radius = () => parseFloat(getComputedStyle(zone.current!).fontSize) * STICK_R_EM;
  const local = (e: RPointerEvent) => {
    const r = zone.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };
  const update = (e: RPointerEvent) => {
    const R = radius();
    const p = local(e);
    let dx = p.x - origin.current.x;
    let dy = p.y - origin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > R * FOLLOW) {
      const k = (dist - R * FOLLOW) / dist;
      origin.current = { x: origin.current.x + dx * k, y: origin.current.y + dy * k };
      dx = p.x - origin.current.x;
      dy = p.y - origin.current.y;
    }
    const kd = Math.min(1, Math.hypot(dx, dy) / R);
    const ang = Math.atan2(dy, dx);
    const v = radialDeadZone(dx / R, dy / R, TOUCH_TUNING.dead, 1);
    changeRef.current(v.x, v.y, true);
    setView({ ox: origin.current.x, oy: origin.current.y, kx: Math.cos(ang) * kd * R, ky: Math.sin(ang) * kd * R });
  };
  const end = (e: RPointerEvent) => {
    if (e.pointerId !== pid.current) return;
    pid.current = null;
    setView(null);
    changeRef.current(0, 0, false);
  };

  return (
    <div
      ref={zone}
      className={`gx-tzone is-${side}`}
      onPointerDown={(e) => {
        if (pid.current !== null) return;
        pid.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        game?.touch.activity();
        const R = radius();
        const p = local(e);
        // Keep the whole base on screen when the thumb lands near an edge.
        origin.current = { x: Math.max(R, Math.min(p.w - R, p.x)), y: Math.max(R, Math.min(p.h - R, p.y)) };
        update(e);
      }}
      onPointerMove={(e) => {
        if (e.pointerId === pid.current) update(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div
        className={`gx-stick${view ? "" : " is-ghost"}${aim ? " is-aim" : ""}`}
        style={view
          ? { left: view.ox, top: view.oy }
          : side === "left" ? { left: "7em", top: "calc(100% - 6.5em)" } : { left: "calc(100% - 8em)", top: "calc(100% - 6.5em)" }}
      >
        <div className="gx-stick-base" />
        <div className="gx-stick-knob" style={view ? { transform: `translate(${view.kx}px,${view.ky}px)` } : undefined} />
      </div>
    </div>
  );
}

interface BtnSpec {
  action: Action;
  bit: number;
  icon: ReactNode;
  label: string;
  fill?: number;
  badge?: number;
  hidden?: boolean;
  context?: boolean;
}

/** The player's touch options in force (stick side, button size); the defaults without a ControlsChoice. */
export function useTouchOptions(): TouchLayoutOptions {
  const { controls } = useHud();
  const [, bump] = useState(0);
  useEffect(() => controls?.subscribe(() => bump((n) => n + 1)), [controls]);
  return touchOptions(controls?.resolved().touch);
}

function TouchButton({ b, at, big, primary, touch }: { b: BtnSpec; at: [number, number]; big?: boolean; primary?: boolean; touch: TouchLayoutOptions }): ReactElement | null {
  const { game } = useHud();
  const [down, setDown] = useState(false);
  const downRef = useRef(false);
  const release = () => {
    if (!downRef.current) return;
    downRef.current = false;
    setDown(false);
    game?.touch.button(b.bit, false);
  };
  useEffect(() => release, []);
  useEffect(() => {
    if (b.hidden) release();
  }, [b.hidden]);
  if (b.hidden) return null;
  const fill = b.fill ?? 1;
  const cooling = fill < 0.999;
  return (
    <button
      type="button"
      className={`gx-tbtn${big ? " is-big" : ""}${primary ? " is-primary" : ""}${down ? " is-down" : ""}${cooling ? " is-cool" : ""}${b.context ? " is-context" : ""}`}
      style={fitStyle(touchButtonStyle(at, !!big, touch), touch, !!game?.twinStick)}
      aria-label={b.label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        downRef.current = true;
        setDown(true);
        game?.touch.activity();
        game?.touch.button(b.bit, true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {cooling ? <span className="gx-tbtn-ring" style={{ ["--p" as string]: String(Math.max(0, fill)) }} /> : null}
      {b.icon}
      {b.badge !== undefined && b.badge > 1 ? <span className="gx-tbtn-badge">{b.badge}</span> : null}
      {!big ? <span className="gx-tbtn-label">{b.label}</span> : null}
    </button>
  );
}

/** A button's style with the font size that keeps large buttons on screen (`touchFitSize`); unchanged otherwise. */
export function fitStyle(style: Record<string, string>, touch: TouchLayoutOptions, twin: boolean): Record<string, string> {
  const fontSize = touchFitSize(touch, twin);
  return fontSize ? { ...style, fontSize } : style;
}

/** Slot centres in em from the bottom-right safe corner. Spaced so no two buttons overlap. */
export const BIG_SLOTS: [number, number][] = [[4.4, 4.4], [10.0, 2.9]];
export const SMALL_SLOTS: [number, number][] = [[3.0, 10.2], [7.9, 8.6], [12.6, 7.0], [15.3, 2.9], [17.2, 8.2]];
export const TWIN_SLOTS: [number, number][] = [[2.8, 12.6], [7.4, 11.6], [11.9, 10.4], [15.9, 8.4], [17.0, 3.6]];

export function TouchControls(): ReactElement | null {
  const { game, relevant, state, spec, view } = useHud();
  const touch = useTouchOptions();
  if (!game) return null;
  const sides = stickSides(touch);
  const p = state.player;
  const twin = game.twinStick;
  const has = (bit: number) => (relevant & bit) !== 0;
  const icon = (name: IconName) => <Icon name={name} />;
  const target = interactTarget(state, spec);
  const all: Record<Exclude<Action, "pause">, BtnSpec> = {
    jump: { action: "jump", bit: Button.Jump, icon: icon("jump"), label: "Jump" },
    attack: { action: "attack", bit: Button.Attack, icon: icon("sword"), label: actionName("attack", spec, p), fill: p.cooldowns.attack },
    secondary: { action: "secondary", bit: Button.Secondary, icon: icon("shot"), label: actionName("secondary", spec, p), fill: p.cooldowns.secondary },
    special: { action: "special", bit: Button.Special, icon: icon(p.weapons.special ? "star" : "shield"), label: actionName("special", spec, p), fill: p.cooldowns.special },
    dash: { action: "dash", bit: Button.Dash, icon: icon("dash"), label: actionName("dash", spec, p), fill: p.cooldowns.dash },
    interact: { action: "interact", bit: Button.Interact, icon: icon("hand"), label: target?.verb ?? "Use", hidden: !target, context: true },
    item: {
      action: "item", bit: Button.Item, icon: p.quickItem ? <ItemIcon item={p.quickItem} /> : icon("potion"),
      label: "Item", badge: p.quickItem ? p.inventory[p.quickItem] ?? 0 : 0, hidden: !p.quickItem,
    },
  };

  let bigs: BtnSpec[];
  let smalls: Action[];
  if (twin) {
    bigs = [];
    smalls = ["dash", "secondary", "special", "interact", "item"];
  } else if (view === "side") {
    bigs = [all.attack, all.jump].filter((b) => has(b.bit));
    smalls = ["secondary", "dash", "special", "interact", "item"];
  } else {
    bigs = [all.attack, all.dash].filter((b) => has(b.bit));
    // Open worlds with climbing (G2): Jump takes the first small slot, right above Attack,
    // so the thumb finds it without looking; top-view games without Jump keep the old order.
    smalls = ["jump", "secondary", "special", "interact", "item"];
  }
  const bigActions = new Set(bigs.map((b) => b.action));
  const smallSpecs = smalls
    .map((a) => all[a as Exclude<Action, "pause">])
    .filter((b) => !bigActions.has(b.action) && (has(b.bit) || b.action === "interact"));
  const slots = twin ? TWIN_SLOTS : SMALL_SLOTS;

  return (
    <div className="gx-touch" aria-label="Touch controls">
      <Stick side={sides.move} onChange={(x, y) => game.touch.move(x, y)} />
      {twin ? <Stick side={sides.aim} aim onChange={(x, y, active) => game.touch.aim(x, y, active)} /> : null}
      {bigs.map((b, i) => <TouchButton key={b.action} b={b} at={BIG_SLOTS[i]!} big primary={i === 0} touch={touch} />)}
      {smallSpecs.slice(0, slots.length).map((b, i) => <TouchButton key={b.action} b={b} at={slots[i]!} touch={touch} />)}
    </div>
  );
}
