"use client";

/**
 * Client-only boundary around the runtime's GamePlayer. The runtime touches
 * canvas, WebGL and audio, so it is never rendered on the server and its code
 * is split out of the rest of the app.
 */
import dynamic from "next/dynamic";
import type { GamePlayerProps } from "@gen/runtime";

export const Player = dynamic<GamePlayerProps>(() => import("@gen/runtime").then((m) => m.GamePlayer), {
  ssr: false,
  loading: () => null,
});
