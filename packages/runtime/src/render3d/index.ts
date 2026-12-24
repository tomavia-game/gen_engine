import type { Renderer } from "../contracts";
import { Renderer3D } from "./Renderer3D";

export function createRenderer3D(): Renderer {
  return new Renderer3D();
}

export { Renderer3D };
