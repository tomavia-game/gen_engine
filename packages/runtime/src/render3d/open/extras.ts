import type * as THREE from "three";
import type { EntityView, SimEvent, SimState } from "@gen/spec";
import type { OpenInit } from "./OpenWorld3D";
import { cityExtra } from "./flesh/city";
import { clarityExtra } from "./flesh/clarity";
import { exploreExtra } from "./flesh/explore";
import { itemsExtra } from "./flesh/items";
import { lifeExtra } from "./flesh/life";
import { storyExtra } from "./flesh/story";
import { wildExtra } from "./flesh/wild";

export interface OpenExtraCtx {
  init: OpenInit;
  group: THREE.Group;
  ground(x: number, y: number): number;
  stand(x: number, y: number): number;
  solid?(x: number, h: number, y: number): boolean;
  view(): ExtraView;
}

export interface ExtraView {
  x: number;
  y: number;
  yaw: number;
  camera: THREE.Camera;
  pitch?: number;
  mode?: "overhead" | "chase" | "first";
  fade?: { x: number; y: number; inner: number; outer: number } | null;
  lift?: number;
}

export interface OpenExtra {
  prepare?(state: SimState, events: readonly SimEvent[], alpha: number, dt: number): void;
  finish?(state: SimState, dt: number, px: number, py: number): void;
  claims?(e: EntityView): boolean;
  dispose(): void;
}

export type OpenExtraFactory = (ctx: OpenExtraCtx) => OpenExtra | null;

export const OPEN_EXTRAS: readonly OpenExtraFactory[] = [exploreExtra, wildExtra, cityExtra, lifeExtra, storyExtra, clarityExtra, itemsExtra];
