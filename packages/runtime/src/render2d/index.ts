import type { Renderer } from "../contracts";
import { Renderer2D } from "./Renderer2D";

export function createRenderer2D(): Renderer {
  return new Renderer2D();
}

export { Renderer2D, areaSlotKeys } from "./Renderer2D";
