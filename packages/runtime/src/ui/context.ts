import { createContext, useContext } from "react";
import type { BuiltWorld, GameSpec, ResolvedAssets, SimState, UiCommand, View } from "@gen/spec";
import type { HudProps, HudStore, InputKind, InputSource, SaveAccess } from "../contracts";
import type { GameInput } from "../input/dom";
import type { Notices } from "./notices";

export interface HudCtx {
  spec: GameSpec;
  assets: ResolvedAssets;
  /** Latest state; re-read on every store notification. */
  state: SimState;
  input: InputSource;
  /** The same input when it supports menus and touch feeds, else null. */
  game: GameInput | null;
  kind: InputKind;
  view: View;
  notices: Notices;
  /** Button bits this game uses right now. */
  relevant: number;
  paused: boolean;
  send(cmd: UiCommand): void;
  /** The store, for widgets that follow the game every frame (the waypoint). */
  store: HudStore;
  /** World point to HUD coordinates, when the shell has a renderer. */
  project?: HudProps["project"];
  /** The drawn top of an entity, for the waypoint pin (absent: the collider height). */
  drawnTop?: HudProps["drawnTop"];
  /** Open the "What now?" panel. */
  openHelp(): void;
  /** UI sound hook for the shell's audio (optional, no-op by default). */
  sound(name: "ui_move" | "ui_select" | "ui_back" | "blip"): void;
  /** Open world: the built world (minimap and map), the camera heading and the save slot. */
  world?: BuiltWorld;
  camera?: HudProps["view"];
  saves?: SaveAccess;
  /** Open world: the 3D or 2D setting in the pause menu. */
  graphics?: HudProps["graphics"];
  /** F1: the camera mode setting in the pause menu (3D open worlds). */
  cameraChoice?: HudProps["camera"];
  /** The bindings in force and how to change them (Pause, Controls). */
  controls?: HudProps["controls"];
}

export const HudContext = createContext<HudCtx | null>(null);

export function useHud(): HudCtx {
  const ctx = useContext(HudContext);
  if (!ctx) throw new Error("HUD component used outside <Hud>");
  return ctx;
}
