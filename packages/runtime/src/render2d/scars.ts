import { Sprite, Texture } from "pixi.js";
import type { ScarGround } from "../scars/ground";
import { T } from "./context";

export function scarSprite(ground: ScarGround): Sprite {
  const tex = Texture.from(ground.canvas, true);
  tex.source.autoGenerateMipmaps = true;
  const s = new Sprite(tex);
  s.scale.set(T / ground.px);
  s.once("destroyed", () => tex.destroy(true));
  return s;
}
