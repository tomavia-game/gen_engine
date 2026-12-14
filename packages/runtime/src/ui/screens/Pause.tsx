/** Pause menu: resume, restart, volume, and the controls for the current device. */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactElement } from "react";
import type { CameraMode } from "@gen/spec";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { Glyph, GlyphFor, ACTION_ICON, type GlyphAction } from "../Glyph";
import { OpenControls } from "../open/Controls";
import { Icon, type IconName } from "../icons";
import { actionName } from "../labels";
import { ObjectivesSummary } from "./Summary";
import { ControlsScreen } from "./Controls";
import { ACTION_BUTTON, type Action } from "../../input/bindings";
import type { TelemetryChoice } from "../../contracts";
import { TelemetryRow } from "./TelemetryRow";

const VOLUME_KEY = "gx.volume";

export interface Volume {
  music: number;
  sfx: number;
}

export function loadVolume(): Volume | null {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Volume>;
    const ok = (n: unknown) => typeof n === "number" && n >= 0 && n <= 1;
    return ok(v.music) && ok(v.sfx) ? { music: v.music!, sfx: v.sfx! } : null;
  } catch {
    return null;
  }
}

function saveVolume(v: Volume): void {
  try {
    localStorage.setItem(VOLUME_KEY, JSON.stringify(v));
  } catch {
    /* storage blocked: the setting lasts for this session only */
  }
}

function Slider({ label, icon, value, onChange }: { label: string; icon: IconName; value: number; onChange(v: number): void }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onStep = (e: Event) => {
      const d = (e as CustomEvent<number>).detail;
      onChange(Math.max(0, Math.min(1, Math.round((valueRef.current + d * 0.1) * 10) / 10)));
    };
    el.addEventListener("gx-step", onStep);
    return () => el.removeEventListener("gx-step", onStep);
  }, [onChange]);
  const fromPointer = (e: RPointerEvent) => {
    const track = ref.current?.querySelector(".gx-slider-track");
    if (!track) return;
    const r = track.getBoundingClientRect();
    onChange(Math.max(0, Math.min(1, Math.round(((e.clientX - r.left) / r.width) * 20) / 20)));
  };
  const pct = Math.round(value * 100);
  return (
    <div
      ref={ref}
      className="gx-slider"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      data-gx-slider=""
      {...{ [NAV_ATTR]: "" }}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        (e.currentTarget as HTMLElement).focus({ preventScroll: true });
        fromPointer(e);
      }}
      onPointerMove={(e) => {
        if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) fromPointer(e);
      }}
    >
      <span className="gx-slider-label">{label}</span>
      <Icon name={icon} />
      <div className="gx-slider-track">
        <div className="gx-slider-fill" style={{ width: `${pct}%` }} />
        <div className="gx-slider-thumb" style={{ left: `${pct}%` }} />
      </div>
      <span className="gx-slider-val">{pct}</span>
    </div>
  );
}

const ORDER: Action[] = ["jump", "attack", "secondary", "special", "dash", "interact", "item"];

export function ControlsReference(): ReactElement {
  const { kind, view, relevant, spec, state, game } = useHud();
  // Open worlds list their controls by situation (on foot, driving, building, menus).
  if (spec.open) return <OpenControls />;
  const twin = !!game?.twinStick || (view === "top" && spec.player.aim === "twin_stick");
  const actions = ORDER.filter((a) => (relevant & ACTION_BUTTON[a as Exclude<Action, "pause">]) !== 0);
  const rows: { action: GlyphAction; name: string }[] = [
    { action: "move", name: "Move" },
    ...(twin ? [{ action: "aim" as const, name: kind === "touch" ? "Aim and attack" : "Aim" }] : []),
    ...actions
      .filter((a) => !(kind === "touch" && twin && a === "attack"))
      .map((a) => ({ action: a, name: actionName(a, spec, state.player) })),
    ...(kind !== "touch" ? [{ action: "pause" as const, name: "Pause" }] : []),
  ];
  const device = kind === "gamepad" ? "Controller" : kind === "touch" ? "Touch" : "Keyboard and mouse";
  return (
    <div className="gx-controls" aria-label="Controls">
      <div className="gx-controls-head"><Icon name={kind === "touch" ? "hand" : kind === "gamepad" ? "crit" : "sparkle"} />{device}</div>
      {rows.map((r) => (
        <div key={r.action} className="gx-ctrl-row">
          <span>{r.name}</span>
          <span className="gx-ctrl-keys">
            {kind === "touch" ? (
              r.action === "move" ? <em>left side, drag</em>
                : r.action === "aim" ? <em>right side, drag</em>
                : <span className="gx-tapicon" style={{ background: "var(--gx-accent-soft)", color: "inherit", borderColor: "currentColor" }}><Icon name={ACTION_ICON[r.action]} /></span>
            ) : (
              <GlyphFor action={r.action} kind={kind} view={view} all />
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

/** F1: the camera modes as the pause menu names them. */
export const CAMERA_NAMES: Record<CameraMode, string> = { overhead: "From above", chase: "Behind", first: "First person" };

export function PauseMenu({ onResume, onRestart, onVolume, telemetry }: { onResume(): void; onRestart(): void; onVolume(m: number, s: number): void; telemetry?: TelemetryChoice }): ReactElement {
  const { sound, graphics, cameraChoice, controls } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const [gfx, setGfx] = useState<"2d" | "3d">(() => graphics?.current() ?? "3d");
  const [cam, setCam] = useState<CameraMode>(() => cameraChoice?.current() ?? "overhead");
  const camModes = cameraChoice?.modes() ?? [];
  const [vol, setVol] = useState<Volume>(() => loadVolume() ?? { music: 0.8, sfx: 0.8 });
  const [confirming, setConfirming] = useState(false);
  // Pause, Controls (only when the shell offers a ControlsChoice): a screen of its own over the pause menu.
  const [sub, setSub] = useState<"controls" | null>(null);
  const [fromControls, setFromControls] = useState(false);
  useMenu(ref, { onBack: () => { sound("ui_back"); onResume(); }, onMove: () => sound("ui_move"), active: sub === null });
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 3000);
    return () => clearTimeout(t);
  }, [confirming]);
  const update = (v: Volume) => {
    setVol(v);
    saveVolume(v);
    onVolume(v.music, v.sfx);
  };
  if (sub === "controls" && controls) return <ControlsScreen onBack={() => { setFromControls(true); setSub(null); }} />;
  return (
    <div className="gx-screen gx-scrim" style={{ zIndex: 3 }}>
      <div className="gx-panel gx-modal gx-pause" ref={ref} role="dialog" aria-label="Paused">
        <div className="gx-modal-head">
          <h2 className="gx-modal-title gx-display">Paused</h2>
          <span className="gx-modal-sub" style={{ display: "inline-flex", alignItems: "center", gap: ".4em" }}>
            <Glyph action="back" /> resume
          </span>
        </div>
        <ObjectivesSummary compact />
        <div className="gx-pause-cols">
          <div className="gx-menu">
            <button type="button" className="gx-btn" {...(fromControls ? {} : { "data-gx-autofocus": "" })} {...{ [NAV_ATTR]: "" }} onClick={() => { sound("ui_select"); onResume(); }}>
              <Icon name="play" /> Resume
            </button>
            <button
              type="button"
              className={`gx-btn${confirming ? " gx-confirm" : ""}`}
              {...{ [NAV_ATTR]: "" }}
              onClick={() => {
                if (!confirming) {
                  setConfirming(true);
                  return;
                }
                sound("ui_select");
                onRestart();
              }}
            >
              <Icon name="restart" /> {confirming ? "Restart? Press again" : "Restart"}
            </button>
            <Slider label="Music" icon="music" value={vol.music} onChange={(m) => update({ ...vol, music: m })} />
            <Slider label="Effects" icon="sound" value={vol.sfx} onChange={(s) => update({ ...vol, sfx: s })} />
            {graphics && (
              <button
                type="button"
                className="gx-btn"
                data-gx-graphics={gfx}
                {...{ [NAV_ATTR]: "" }}
                onClick={() => {
                  sound("ui_select");
                  const next = gfx === "3d" ? "2d" : "3d";
                  graphics.set(next);
                  setGfx(next);
                }}
              >
                <Icon name="sparkle" /> Graphics: {gfx === "3d" ? "3D" : "2D"} <span style={{ opacity: 0.7, fontWeight: 400 }}>(switch to {gfx === "3d" ? "2D" : "3D"})</span>
              </button>
            )}
            {cameraChoice && camModes.length > 1 && (!graphics || gfx === "3d") && (
              <button
                type="button"
                className="gx-btn"
                data-gx-camera={cam}
                {...{ [NAV_ATTR]: "" }}
                onClick={() => {
                  sound("ui_select");
                  const next = camModes[(camModes.indexOf(cam) + 1) % camModes.length] ?? "overhead";
                  cameraChoice.set(next);
                  setCam(next);
                }}
              >
                <Icon name="route" /> Camera: {CAMERA_NAMES[cam]} <span style={{ opacity: 0.7, fontWeight: 400 }}>(switch to {CAMERA_NAMES[camModes[(camModes.indexOf(cam) + 1) % camModes.length] ?? "overhead"]})</span>
              </button>
            )}
            {controls && (
              <button
                type="button"
                className="gx-btn"
                data-gx-controls-open=""
                {...(fromControls ? { "data-gx-autofocus": "" } : {})}
                {...{ [NAV_ATTR]: "" }}
                onClick={() => { sound("ui_select"); setSub("controls"); }}
              >
                <Icon name="key" /> Controls <span style={{ opacity: 0.7, fontWeight: 400 }}>(change keys and buttons)</span>
              </button>
            )}
            {telemetry && <TelemetryRow choice={telemetry} />}
          </div>
          <ControlsReference />
        </div>
      </div>
    </div>
  );
}

