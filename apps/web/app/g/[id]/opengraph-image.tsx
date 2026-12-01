import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { fetchAsset, getGameRecord } from "../../../lib/server/data";

export const alt = "A game from the gen_engine workshop";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const C = {
  ink950: "#080d19",
  ink900: "#0d1526",
  ink700: "#1e2d4b",
  parchment: "#f6ecd6",
  sepia: "#5c4832",
  sepia900: "#2b2117",
  brass: "#d8b169",
  brassLight: "#f6e2b0",
  seal: "#c0432c",
};

async function fonts() {
  const dir = join(process.cwd(), "assets/fonts");
  const [display, italic] = await Promise.all([
    readFile(join(dir, "fraunces-latin-600-normal.woff")),
    readFile(join(dir, "fraunces-latin-400-italic.woff")),
  ]);
  return [
    { name: "Fraunces", data: display, weight: 600 as const, style: "normal" as const },
    { name: "Fraunces", data: italic, weight: 400 as const, style: "italic" as const },
  ];
}

async function asDataUrl(url: string): Promise<string | null> {
  const asset = await fetchAsset(url);
  if (!asset) return null;
  const type = asset.type.split(";")[0];
  if (!/^image\/(png|jpeg|svg\+xml|gif)$/.test(type)) return null; // satori cannot decode WebP/AVIF
  return `data:${type};base64,${Buffer.from(asset.bytes).toString("base64")}`;
}

function Star({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="17.5" fill="none" stroke={color} strokeWidth="1.4" />
      <path d="M20 8 L22.6 17.4 L32 20 L22.6 22.6 L20 32 L17.4 22.6 L8 20 L17.4 17.4 Z" fill={color} />
    </svg>
  );
}

function Wordmark({ color }: { color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 28, color }}>
      <Star size={34} color={C.brass} />
      <div style={{ display: "flex" }}>
        <span style={{ fontWeight: 600 }}>gen_</span>
        <span style={{ fontStyle: "italic", fontWeight: 400, color: C.brass }}>engine</span>
      </div>
      <span style={{ marginLeft: 16, fontSize: 22, fontStyle: "italic", opacity: 0.75 }}>· play it in your browser</span>
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [game, fontList] = await Promise.all([getGameRecord(id), fonts()]);
  const visible = game && game.published ? game : null;
  const card = visible?.thumbUrl ? await asDataUrl(visible.thumbUrl) : null;
  const title = visible?.title ?? "A game from the workshop";
  const tagline = visible?.tagline ?? "Described in a sentence, played in the browser.";
  const titleSize = title.length > 28 ? 68 : title.length > 18 ? 84 : 100;

  if (card) {
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: C.ink950, fontFamily: "Fraunces" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={card} width={1200} height={675} alt="" style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 675, objectFit: "cover" }} />
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: "flex",
              background: "linear-gradient(180deg, rgba(8,13,25,0) 30%, rgba(8,13,25,0.55) 58%, rgba(8,13,25,0.94) 100%)",
            }}
          />
          <div style={{ position: "absolute", top: 18, left: 18, right: 18, bottom: 18, display: "flex", border: `2px solid rgba(246,226,176,0.55)`, borderRadius: 6 }} />
          <div style={{ position: "absolute", left: 72, right: 72, bottom: 64, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ fontSize: titleSize, fontWeight: 600, color: C.parchment, lineHeight: 1, letterSpacing: -2 }}>{title}</div>
            <div style={{ fontSize: 36, fontStyle: "italic", color: C.brassLight, lineHeight: 1.25 }}>{tagline}</div>
            <div style={{ display: "flex", marginTop: 18 }}>
              <Wordmark color={C.parchment} />
            </div>
          </div>
        </div>
      ),
      { ...size, fonts: fontList },
    );
  }

  // Designed fallback: a parchment playbill on the night-blue workshop wall.
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: `radial-gradient(ellipse at 50% 0%, #2a3350 0%, ${C.ink900} 55%, ${C.ink950} 100%)`,
          fontFamily: "Fraunces",
          position: "relative",
        }}
      >
        {[
          [90, 80], [240, 520], [1080, 110], [1010, 540], [160, 300], [1130, 330], [600, 40], [700, 590],
        ].map(([x, y], i) => (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: 4, height: 4, borderRadius: 4, background: C.brassLight, opacity: 0.6 }} />
        ))}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: 900,
            padding: "56px 64px 48px",
            background: C.parchment,
            borderRadius: 14,
            boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
            position: "relative",
          }}
        >
          <div style={{ position: "absolute", top: 12, left: 12, right: 12, bottom: 12, display: "flex", border: `1.5px solid rgba(92,72,50,0.35)`, borderRadius: 8 }} />
          <Star size={64} color={C.seal} />
          <div style={{ marginTop: 18, fontSize: titleSize - 8, fontWeight: 600, color: C.sepia900, textAlign: "center", lineHeight: 1.02, letterSpacing: -1.5 }}>
            {title}
          </div>
          <div style={{ marginTop: 16, fontSize: 34, fontStyle: "italic", color: C.sepia, textAlign: "center", lineHeight: 1.25 }}>{tagline}</div>
          <div style={{ display: "flex", marginTop: 30 }}>
            <Wordmark color={C.sepia900} />
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: fontList },
  );
}
