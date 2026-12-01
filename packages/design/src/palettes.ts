/**
 * Region palettes.
 *
 * A palette is the colour script of a place: sky, haze, light and the tints
 * applied to backdrop layers. It is what makes library art from different
 * sheets sit together as one world. Models pick a palette id per region; the
 * renderer applies it as sky gradient, atmospheric perspective and a final
 * colour grade.
 */
export interface Palette {
  id: string;
  /** Shown to the model. */
  desc: string;
  /** Sky gradient, top then horizon. */
  sky: [string, string];
  /** Distance haze laid over far layers. */
  haze: string;
  /** Tints for far, mid and near backdrop silhouettes. */
  far: string;
  mid: string;
  near: string;
  /** Colour of ambient light multiplied over the world. White means untouched. */
  ambient: string;
  /** Key light colour for glows, rim light and god rays. */
  key: string;
  /** Shadow tint used by the grade's lift. */
  shadow: string;
  /** Accent for pickups, UI highlights and telegraphs that must pop. */
  accent: string;
  /** Final grade: saturation and contrast multipliers. */
  saturation: number;
  contrast: number;
}

const p = (
  id: string, desc: string, sky: [string, string], haze: string, far: string, mid: string, near: string,
  ambient: string, key: string, shadow: string, accent: string, saturation = 1, contrast = 1,
): Palette => ({ id, desc, sky, haze, far, mid, near, ambient, key, shadow, accent, saturation, contrast });

export const PALETTES: readonly Palette[] = [
  p("verdant_dawn", "Fresh greens under a pale gold morning sky.", ["#8fd3e8", "#fbe7b5"], "#e8f2d0", "#9cc6b0", "#5f9f7a", "#2f6b4f", "#fff6e0", "#ffe9a8", "#23405a", "#ffd24a"),
  p("sunny_meadow", "Bright midday blues and warm grass.", ["#4fb3f0", "#cdeeff"], "#e6f6ff", "#a8d6ea", "#74b98a", "#3f8a55", "#ffffff", "#fff3c4", "#2a4a6b", "#ff8a3d", 1.05),
  p("golden_hour", "Low orange sun, long warm shadows.", ["#f59a5a", "#ffe2a6"], "#ffd9a0", "#d99a6c", "#a8663f", "#5e3724", "#ffe4c0", "#ffc46b", "#4a2a4f", "#fff17a"),
  p("ember_dusk", "Red-violet dusk with glowing embers.", ["#3a2148", "#e2664a"], "#b3523f", "#7a3a4a", "#4f2438", "#2a1422", "#ffcfb0", "#ff8a4a", "#1d1030", "#ffb347", 1.05, 1.05),
  p("misty_morning", "Soft grey-green fog, muted and quiet.", ["#b9c9cf", "#e9eee6"], "#e3ebe6", "#b6c7c2", "#869f98", "#4f6b66", "#f1f5f0", "#ffffff", "#34474f", "#f2c14e", 0.85, 0.95),
  p("autumn_rust", "Russet leaves, amber light, smoky sky.", ["#c9a27a", "#f7dcae"], "#f0cf9e", "#c98f5a", "#a05a32", "#5c2f1f", "#ffeacc", "#ffcf7a", "#3b2640", "#ff6b3d"),
  p("frost_moon", "Blue snow light under a pale moon.", ["#1c2a4f", "#7fa6d6"], "#a9c6e8", "#6f8fbf", "#48689a", "#27406b", "#cfe4ff", "#e8f4ff", "#131b3a", "#8ff0ff"),
  p("snow_day", "White overcast and crisp cool shadows.", ["#cfdff0", "#f4f8fc"], "#f1f6fb", "#c3d4e6", "#93abc6", "#5b7696", "#f4f9ff", "#ffffff", "#3a4f70", "#ff5c5c", 0.95),
  p("desert_gold", "Bleached sand, hard sun, turquoise sky.", ["#39b6d9", "#ffe9b0"], "#ffe6ad", "#e6b877", "#c98a4b", "#8a5530", "#fff3d6", "#fff1a8", "#5a3655", "#2ee6c8", 1.05, 1.05),
  p("deep_cave", "Cold dark stone lit by small warm lights.", ["#0b1020", "#1a2238"], "#1c2740", "#222c47", "#1a2138", "#0f1424", "#8fa3c8", "#ffb86b", "#05070f", "#6bf0c0", 1, 1.1),
  p("crystal_glow", "Dark cavern washed in magenta and cyan crystal light.", ["#120a2a", "#2a1650"], "#3a2470", "#3a2a7a", "#2a1a5a", "#170d36", "#b9a8ff", "#7ff5ff", "#080418", "#ff7ae0", 1.15, 1.05),
  p("lava_core", "Black basalt and burning orange from below.", ["#150806", "#5a160a"], "#7a2410", "#4a1810", "#2e0f0a", "#180706", "#ffb08a", "#ff6a1f", "#0a0303", "#ffd23d", 1.1, 1.1),
  p("toxic_swamp", "Sickly greens, brown water, yellow haze.", ["#3d4a2a", "#a8b06a"], "#a3ab6b", "#6f7d47", "#4a5a33", "#2a3520", "#e4f0b5", "#d7ff7a", "#1c2416", "#b6ff3a", 0.95),
  p("haunted_violet", "Purple night, green witch-light, heavy fog.", ["#140f2e", "#4a3570"], "#5a4a85", "#3d2f66", "#2a2050", "#161032", "#b7a8e8", "#8dffb0", "#0a0718", "#b2ff59", 1, 1.05),
  p("storm_teal", "Dark teal clouds, rain light, flashes of white.", ["#12303a", "#3f7f86"], "#4f8f93", "#2f666e", "#1f4a55", "#12303a", "#b9e2e0", "#e6ffff", "#081a20", "#ffe14a"),
  p("coral_reef", "Sunlit aqua water, coral pinks and yellows.", ["#0e6fa6", "#5fd6d0"], "#7ae0d8", "#3fa9c0", "#2a82a8", "#185a82", "#c8fff5", "#f6ffd0", "#0a2f55", "#ff7a8a", 1.1),
  p("moonlit_town", "Deep blue night with warm window light.", ["#101a3a", "#3a4f8a"], "#4a5f9a", "#2f3f72", "#202c55", "#141c3a", "#a9bdf0", "#ffcf7a", "#080d20", "#ffb347"),
  p("royal_hall", "Stone greys, crimson banners, candle gold.", ["#2a2630", "#5a4f58"], "#6a5d62", "#4f454e", "#3a323b", "#241f27", "#ffe2c0", "#ffc978", "#120f16", "#e23b4a"),
  p("library_candle", "Brown wood and paper under candlelight.", ["#2b1d14", "#6a4a30"], "#7a5838", "#5a3f28", "#3f2b1c", "#281a11", "#ffdcae", "#ffbf66", "#140c07", "#5fd0c0"),
  p("neon_night", "Black city, magenta and cyan signs, wet reflections.", ["#07040f", "#1b0f3a"], "#2a1650", "#1f1245", "#150c30", "#0c071c", "#9f8cff", "#ff3df0", "#030208", "#22f0ff", 1.2, 1.1),
  p("clean_lab", "White panels, pale teal light, sterile.", ["#cfe6ea", "#f2fbfc"], "#e8f7f8", "#bcdde2", "#8cbcc6", "#5a8c99", "#f3ffff", "#ffffff", "#2c4a55", "#00c2a8", 0.9),
  p("rust_works", "Oily browns, sodium orange lamps, steam.", ["#2a211c", "#7a5a3c"], "#8a6a48", "#5f4632", "#433124", "#2a1e17", "#ffd9aa", "#ff9d3d", "#150f0b", "#ffd23d"),
  p("starfield", "Black space, cold white light, blue rim.", ["#03040a", "#0c1430"], "#141f45", "#101a3a", "#0b1228", "#070b1a", "#c4d4ff", "#ffffff", "#020308", "#5ad1ff", 1, 1.1),
  p("alien_bloom", "Teal ground, violet sky, bioluminescent pinks.", ["#2a0f4a", "#0fa3a0"], "#3fbfb0", "#2a8a96", "#1f6680", "#153f5a", "#c0fff0", "#ff8ae8", "#0f0828", "#ffe14a", 1.15),
  p("candy_pop", "Pastel pinks and mints, sugar-bright.", ["#ffb3d9", "#fff0c9"], "#ffe6f2", "#ffc2e0", "#ff9ccb", "#e2609f", "#fff7fb", "#ffffff", "#7a3f8a", "#3de0c0", 1.1),
  p("sky_blue", "High altitude: deep blue above, white cloud below.", ["#2a6fd6", "#bfe4ff"], "#e6f5ff", "#a8d3f5", "#7ab3e6", "#4a86c6", "#ffffff", "#fff6d6", "#1f3f7a", "#ff9f3d"),
  p("ashen_ruin", "Grey stone, dead grass, a washed-out sky.", ["#8a8f96", "#c9cbc6"], "#c5c7c0", "#9a9d99", "#74777a", "#4a4d55", "#eeeeea", "#fff8e6", "#2a2c36", "#e0a23a", 0.8, 1.05),
  p("sunlit_shore", "White sand, turquoise shallows and a hazy bright sky.", ["#5cc8f0", "#e8f8ff"], "#eaf7fb", "#a9dbe6", "#6fbfc8", "#2f8a8f", "#fffaf0", "#fff4cc", "#2a5470", "#ff7a59", 1.05),
  p("blossom_spring", "Pale pink blossom, fresh green and soft morning light.", ["#bfe3f5", "#fde8ef"], "#fbeef2", "#e7c3d3", "#a9cf9a", "#5f9a63", "#fff8fa", "#fff0d6", "#4a3a5f", "#ff6fa8", 1.0, 0.95),
  p("jungle_canopy", "Saturated greens with shafts of yellow light.", ["#1f7a5a", "#bfe88a"], "#b6e08a", "#5fae6a", "#2f8a4f", "#165a35", "#f2ffd6", "#f6ff9a", "#0f3028", "#ff5c8a", 1.1),
];

export const PALETTE_IDS = PALETTES.map((x) => x.id);
export const paletteById = (id: string): Palette => PALETTES.find((x) => x.id === id) ?? PALETTES[0]!;
