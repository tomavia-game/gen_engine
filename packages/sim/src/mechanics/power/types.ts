import type { PowerId, PowerNumbers, PowerView, Signature, SignatureTwist, SubstanceId } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export interface PowerData {
  power: PowerId;
  on: boolean;
  t: number;
  fill: number;
  charges: number;
  again: number;
  wait: number;
  rest: number;
  beat: number;
  warned: boolean;
  held: boolean;
  jumped: boolean;
  struck: boolean;
  uses: number;
  dark: number;
  second: boolean;
  dry: boolean;
  bag: Record<string, unknown>;
}

export interface PowerContext {
  g: Game;
  d: PowerData;
  signature: Signature;
  substance?: SubstanceId;
  strength: number;
  twist: SignatureTwist | "";
  numbers: PowerNumbers;
  auto: boolean;
}

export interface PowerImpl {
  id: PowerId;
  mode: "switch" | "pulse";
  lasts?: boolean;
  can?(c: PowerContext): boolean;
  on(c: PowerContext): boolean | void;
  off?(c: PowerContext): boolean | void;
  tick?(c: PowerContext): void;
  afterPlayer?(c: PowerContext): void;
  load?(c: PowerContext, fromSave: boolean): void;
  settle?(c: PowerContext): void;
  frozen?(g: Game, d: PowerData, e: Entity): boolean;
  view?(c: PowerContext, v: PowerView): void;
}
