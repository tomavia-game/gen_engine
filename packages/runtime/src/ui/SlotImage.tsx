import type { CSSProperties, ReactElement } from "react";
import { cropCss, portraitCrop, type SlotImg } from "./assets";

/** A sprite (its idle frame) fitted inside the element, keeping its aspect ratio. */
export function SpriteImg({ img, className, crop }: { img: SlotImg; className?: string; crop?: "frame" | "portrait" }): ReactElement {
  const rect = img.frame ? (crop === "portrait" ? portraitCrop(img.frame, img.facing) : img.frame) : null;
  const css = cropCss(img, rect);
  const filter = img.hue ? `hue-rotate(${img.hue}deg)` : undefined;
  if (!rect) {
    return <div className={`gx-img ${className ?? ""}`} style={{ ...css, filter }} aria-hidden />;
  }
  const wide = rect.w >= rect.h;
  const inner: CSSProperties = {
    ...css,
    filter,
    aspectRatio: `${rect.w} / ${rect.h}`,
    width: wide ? "100%" : "auto",
    height: wide ? "auto" : "100%",
    maxWidth: "100%",
    maxHeight: "100%",
  };
  return (
    <div className={`gx-img ${className ?? ""}`} style={{ display: "flex", alignItems: "center", justifyContent: "center" }} aria-hidden>
      <div className="gx-img" style={inner} />
    </div>
  );
}
