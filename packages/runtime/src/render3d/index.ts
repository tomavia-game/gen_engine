import type { Renderer } from "../contracts";
import { Renderer3D } from "./Renderer3D";

/** 3D diorama renderer (three.js) for top-view games. */
export function createRenderer3D(): Renderer {
  return new Renderer3D();
}

export { Renderer3D };
