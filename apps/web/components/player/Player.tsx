"use client";

import dynamic from "next/dynamic";
import type { GamePlayerProps } from "@gen/runtime";

export const Player = dynamic<GamePlayerProps>(() => import("@gen/runtime").then((m) => m.GamePlayer), {
  ssr: false,
  loading: () => null,
});
