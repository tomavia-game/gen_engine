import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { PlayClient } from "../../../components/play/PlayClient";
import { getGameRecord } from "../../../lib/server/data";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

/** The game owns the screen: no pinch zoom, draw under the notch, dark browser chrome. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#080d19",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const game = await getGameRecord(id);
  if (!game) return { title: "Game not found", robots: { index: false } };
  if (!game.published) {
    // An old draft (made before automatic publishing) stays private: say nothing about it to crawlers or link unfurlers.
    return { title: "A game in the workshop", robots: { index: false, follow: false } };
  }
  const image = { url: `/g/${encodeURIComponent(id)}/opengraph-image`, width: 1200, height: 630, alt: `${game.title}: ${game.tagline}` };
  return {
    title: game.title,
    description: `${game.tagline} ${game.synopsis}`.trim(),
    alternates: { canonical: `/g/${encodeURIComponent(id)}` },
    openGraph: {
      type: "website",
      title: game.title,
      description: game.tagline,
      url: `/g/${encodeURIComponent(id)}`,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: game.title,
      description: game.tagline,
      images: [image],
    },
  };
}

export default async function PlayPage({ params }: Props) {
  const { id } = await params;
  const game = await getGameRecord(id);
  if (!game) notFound();
  return <PlayClient initial={game} />;
}
