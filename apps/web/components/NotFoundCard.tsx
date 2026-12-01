import Link from "next/link";
import { Emblem } from "./Emblem";

/** Friendly dead end shared by unknown games and unknown pages. */
export function NotFoundCard({ title, text }: { title: string; text: string }) {
  return (
    <div style={{ minHeight: "70dvh", display: "grid", placeItems: "center", padding: "48px 16px" }}>
      <div className="parchment ruled rise" style={{ display: "grid", justifyItems: "start", gap: 14, maxWidth: 540, padding: "clamp(28px, 6vw, 44px)" }}>
        <Emblem size={44} />
        <h1 style={{ fontSize: "clamp(1.8rem, 5vw, 2.4rem)" }}>{title}</h1>
        <p style={{ color: "var(--sepia-800)" }}>{text}</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 6 }}>
          <Link href="/gallery" className="btn btn-seal">
            Browse the gallery
          </Link>
          <Link href="/" className="btn btn-sepia">
            Make a game
          </Link>
        </div>
      </div>
    </div>
  );
}
