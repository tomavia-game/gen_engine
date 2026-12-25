import { createContext, useContext } from "react";
import type { BuiltWorld, GameSpec, ResolvedAssets, SimState, UiCommand, View } from "@gen/spec";
import type { HudProps, HudStore, InputKind, InputSource, SaveAccess } from "../contracts";
import type { GameInput } from "../input/dom";
import type { Notices } from "./notices";
import type { KitRuntime } from "./kits/runtime";
import type { Director } from "./director";

export interface HudCtx {
  spec: GameSpec;
  assets: ResolvedAssets;
  state: SimState;
  input: InputSource;
  game: GameInput | null;
  kind: InputKind;
  view: View;
  notices: Notices;
  director?: Director;
  relevant: number;
  paused: boolean;
  send(cmd: UiCommand): void;
  store: HudStore;
  project?: HudProps["project"];
  drawnTop?: HudProps["drawnTop"];
  openHelp(): void;
  openBoard?(): void;
  sound(name: "ui_move" | "ui_select" | "ui_back" | "blip"): void;
  world?: BuiltWorld;
  camera?: HudProps["view"];
  saves?: SaveAccess;
  graphics?: HudProps["graphics"];
  cameraChoice?: HudProps["camera"];
  controls?: HudProps["controls"];
  kit?: KitRuntime;
}

export const HudContext = createContext<HudCtx | null>(null);

export function useHud(): HudCtx {
  const ctx = useContext(HudContext);
  if (!ctx) throw new Error("HUD component used outside <Hud>");
  return ctx;
}
