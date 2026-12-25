export type InkBlend = "saturation" | "multiply" | "screen" | "overlay";

export interface MapInk {
  back: [dark: string, light: string];
  fog: [dark: string, light: string];
  wash?: readonly { mode: InkBlend; color: string; alpha?: number }[];
  coarse?: number;
  grid?: number;
  rings?: boolean;
  ownFont?: boolean;
  caps?: boolean;
  labels: "all" | "few";
  marker?: "round" | "square";
  labelInk?: string;
  labelEdge?: string;
}

export const MAP_INKS = {
  plain: { back: ["#070a14", "#cbbd9e"], fog: ["rgba(14,18,30,.96)", "rgba(126,110,86,.92)"], labels: "all" },
  mist: {
    back: ["#0b0d12", "#0b0d12"], fog: ["rgba(11,13,18,.97)", "rgba(11,13,18,.97)"], ownFont: true, caps: true, labels: "few",
    wash: [{ mode: "saturation", color: "#808080", alpha: 0.82 }, { mode: "multiply", color: "#7d8697" }],
  },
  phosphor: {
    back: ["#04090c", "#04090c"], fog: ["rgba(4,9,12,.96)", "rgba(4,9,12,.96)"], ownFont: true, caps: true, labels: "few", rings: true,
    wash: [{ mode: "saturation", color: "#808080" }, { mode: "multiply", color: "accent" }, { mode: "multiply", color: "#9fb4b8" }],
  },
  poster: {
    back: ["#16161c", "#16161c"], fog: ["rgba(22,22,28,.95)", "rgba(22,22,28,.95)"], ownFont: true, caps: true, labels: "all",
    wash: [{ mode: "overlay", color: "#ffffff", alpha: 0.16 }],
  },
  glass: {
    back: ["#0a0e14", "#0a0e14"], fog: ["rgba(10,14,20,.94)", "rgba(10,14,20,.94)"], ownFont: true, labels: "few",
    wash: [{ mode: "saturation", color: "#808080", alpha: 0.45 }, { mode: "multiply", color: "#9db7d6" }],
  },
  sepia: {
    back: ["#d9c69c", "#d9c69c"], fog: ["rgba(190,168,122,.96)", "rgba(190,168,122,.96)"], ownFont: true, labels: "all", labelInk: "#3a2a18", labelEdge: "rgba(246,232,200,.9)",
    wash: [{ mode: "saturation", color: "#808080", alpha: 0.7 }, { mode: "screen", color: "#6b4f2a", alpha: 0.75 }, { mode: "multiply", color: "#f1dfb6" }],
  },
  dither: {
    back: ["#10142a", "#10142a"], fog: ["#10142a", "#10142a"], ownFont: true, caps: true, labels: "few", coarse: 4, grid: 16, marker: "square",
  },
} as const satisfies Record<string, MapInk>;

export type MapInkId = keyof typeof MAP_INKS;
