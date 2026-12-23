import type { FontId } from "../types";

export interface FontFaceData {
  family: string;
  weight: string;
  style: string;
  data: string;
}

const LOADERS: Record<FontId, () => Promise<{ faces: FontFaceData[] }>> = {
  jost: () => import("./jost"),
  barlow: () => import("./barlow"),
  jetbrains: () => import("./jetbrains"),
  kanit: () => import("./kanit"),
  oxanium: () => import("./oxanium"),
  patrick: () => import("./patrick"),
  gochi: () => import("./gochi"),
  pixelify: () => import("./pixelify"),
  pressstart: () => import("./pressstart"),
};

const started = new Map<FontId, Promise<void>>();

export function loadFonts(ids: readonly FontId[]): Promise<void> {
  if (typeof document === "undefined" || typeof FontFace === "undefined") return Promise.resolve();
  return Promise.all(ids.map((id) => {
    let p = started.get(id);
    if (!p) {
      p = LOADERS[id]().then(async (m) => {
        for (const f of m.faces) {
          const face = new FontFace(f.family, `url(data:font/woff2;base64,${f.data}) format("woff2")`, { weight: f.weight, style: f.style, display: "swap" });
          document.fonts.add(face);
          await face.load().catch(() => undefined);
        }
      }).catch(() => undefined);
      started.set(id, p);
    }
    return p;
  })).then(() => undefined);
}
