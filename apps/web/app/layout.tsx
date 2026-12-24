import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/instrument-sans/index.css";
import "./globals.css";
import { siteUrl } from "../lib/site";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "gen_engine · make a browser game from a description", template: "%s · gen_engine" },
  description: "Write one or two sentences about a game, and play it in your browser a few minutes later. Anyone with the link can play it too.",
  openGraph: { siteName: "gen_engine", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0d1526",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
