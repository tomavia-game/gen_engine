import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/instrument-sans/index.css";
import "./globals.css";
import { siteUrl } from "../lib/site";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "gen_engine · the game workshop", template: "%s · gen_engine" },
  description: "Describe a game in a sentence or two. Play it in your browser a few minutes later, and share it with a link.",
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
