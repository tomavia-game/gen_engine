/**
 * How each map marker looks and what the legend calls it. `MapMarker.icon` is a POI
 * kind, a mission kind, or one of target, waypoint, vehicle, enemy, enforcer, race,
 * home, custom (packages/spec/src/sim.ts). Icons are 24 x 24 stroke paths, the same
 * format as ui/icons.tsx, so the canvas (Path2D) and the DOM legend share them.
 */

export interface MarkerStyle {
  /** Disc colour. */
  color: string;
  /** Stroke path drawn in white on the disc. */
  path: string;
  /** Legend wording. */
  name: string;
  /** Legend group and draw priority (higher draws on top). */
  group: "mission" | "you" | "place" | "danger";
  z: number;
}

const P = {
  star: "M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.4l-5.1 2.9 1.1-5.8-4.3-4 5.8-.7z",
  crown: "M3.5 8l4.5 4L12 5l4 7 4.5-4-2 11h-13z",
  bang: "M12 4.5v9.5M12 18.5v.5",
  flag: "M6 21V4M6 4.5h11l-2.2 4 2.2 4H6",
  target: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  pin: "M12 21s-6.5-6.3-6.5-11.5a6.5 6.5 0 0 1 13 0C18.5 14.7 12 21 12 21zM12 11.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  car: "M4.5 15.5V12l2-5h11l2 5v3.5M3.5 15.5h17v3h-17zM7 12h10",
  sword: "M19 4l-9.5 9.5M19 4h-4M19 4v4M7 11.5l5.5 5.5M9.2 14.8L4.5 19.5",
  shield: "M12 3l8 3v6c0 5-3.6 8.2-8 9.5C7.6 20.2 4 17 4 12V6z",
  house: "M3.5 11.5L12 4l8.5 7.5M6 10v10h12V10M10 20v-5h4v5",
  bag: "M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2",
  gun: "M3 9h15l2-2v4h-5l-3 3v5H8v-6H3z",
  wrench: "M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-.5-.5-2.5z",
  cross: "M12 5v14M5 12h14",
  talk: "M4 5h16v10.5H10L5.5 19.5V15.5H4z",
  fire: "M5 20l14-4M5 16l14 4M12 3c3 3 4 5.5 4 7.5a4 4 0 0 1-8 0c0-1.5.6-2.6 1.5-3.5 0 1.5.7 2.5 1.5 2.5 0-2.5.5-4.5 1-6.5z",
  cave: "M3 20c0-8 4-14 9-14s9 6 9 14M9 20c0-3 1.3-5 3-5s3 2 3 5",
  ruin: "M4 20h16M6 20V9M10 20V9M14 20v-7M18 20v-4M4 9h12",
  tower: "M9 21V8l3-5 3 5v13M7 21h10M9 12h6",
  anchor: "M12 7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M12 7.5V21M5 14a7 7 0 0 0 14 0M8.5 11h7",
  hammer: "M13 4.5l6.5 6.5-2.5 2.5L10.5 7zM12 9l-8 8 3 3 8-8",
  skull: "M12 3a7 7 0 0 0-7 7c0 2.6 1.3 4.2 3 5v3h8v-3c1.7-.8 3-2.4 3-5a7 7 0 0 0-7-7zM9.5 10.5h.01M14.5 10.5h.01M10.5 18v3M13.5 18v3",
  monument: "M12 3l3 5H9zM10 8h4v11h-4zM7 21h10",
  dot: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9.5h-13zM12 14.5v3",
  door: "M6 21V4h12v17M4 21h16M14.5 12.5v.5",
  check: "M5 12.5l4.5 4.5L19 7.5",
  person: "M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20.5c0-4 3.1-6.5 7-6.5s7 2.5 7 6.5",
  coin: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM14.5 9.5c-.5-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.9 2.5 2-1 2-2.5 2c-1.2 0-2.1-.5-2.6-1.5M12 6.5V8M12 16v1.5",
} as const;

const NEUTRAL = "#64748b";

export const MARKER_STYLES: Record<string, MarkerStyle> = {
  story: { color: "#f5b82e", path: P.star, name: "Story mission", group: "mission", z: 9 },
  finale: { color: "#ef4444", path: P.crown, name: "Final mission", group: "mission", z: 9 },
  side: { color: "#38bdf8", path: P.bang, name: "Side job", group: "mission", z: 8 },
  activity: { color: "#22c55e", path: P.flag, name: "Activity", group: "mission", z: 8 },
  target: { color: "#ffd23f", path: P.target, name: "Your target", group: "you", z: 10 },
  waypoint: { color: "#d946ef", path: P.pin, name: "Your waypoint", group: "you", z: 10 },
  vehicle: { color: "#14b8a6", path: P.car, name: "Your vehicle", group: "you", z: 6 },
  race: { color: "#f8fafc", path: P.flag, name: "Race checkpoint", group: "mission", z: 9 },
  enemy: { color: "#dc2626", path: P.sword, name: "Enemy", group: "danger", z: 7 },
  enforcer: { color: "#2563eb", path: P.shield, name: "Police chasing you", group: "danger", z: 7 },
  home: { color: "#16a34a", path: P.house, name: "Home", group: "place", z: 5 },
  safehouse: { color: "#16a34a", path: P.house, name: "Safehouse (save, sleep)", group: "place", z: 5 },
  shop: { color: "#d97706", path: P.bag, name: "Shop", group: "place", z: 4 },
  armory: { color: "#d97706", path: P.gun, name: "Armory (weapons, ammo)", group: "place", z: 4 },
  garage: { color: "#0891b2", path: P.wrench, name: "Garage (repair, lose the police)", group: "place", z: 4 },
  clinic: { color: "#e11d48", path: P.cross, name: "Clinic", group: "place", z: 4 },
  station: { color: "#1d4ed8", path: P.shield, name: "Police station", group: "place", z: 3 },
  hangout: { color: NEUTRAL, path: P.talk, name: "Hangout", group: "place", z: 3 },
  race_start: { color: "#22c55e", path: P.flag, name: "Race start", group: "place", z: 3 },
  camp: { color: NEUTRAL, path: P.fire, name: "Camp", group: "place", z: 3 },
  cave: { color: NEUTRAL, path: P.cave, name: "Cave", group: "place", z: 3 },
  ruin: { color: NEUTRAL, path: P.ruin, name: "Ruin", group: "place", z: 3 },
  tower: { color: NEUTRAL, path: P.tower, name: "Lookout (reveals the map)", group: "place", z: 3 },
  dock: { color: NEUTRAL, path: P.anchor, name: "Dock", group: "place", z: 3 },
  workshop: { color: "#a16207", path: P.hammer, name: "Workshop (crafting)", group: "place", z: 3 },
  lair: { color: "#7f1d1d", path: P.skull, name: "Boss lair", group: "danger", z: 6 },
  locked: { color: "#b45309", path: P.lock, name: "Locked crossing (opens later)", group: "place", z: 5 },
  landmark: { color: NEUTRAL, path: P.monument, name: "Landmark", group: "place", z: 2 },
  // docs/FLESHOUT.md place kinds, on existing glyphs until the presentation pass draws their own.
  rooftop: { color: NEUTRAL, path: P.tower, name: "Rooftop (climb up)", group: "place", z: 3 },
  property: { color: "#0d9488", path: P.coin, name: "Property for sale", group: "place", z: 4 },
  owned: { color: "#16a34a", path: P.house, name: "Your property", group: "place", z: 4 },
  job: { color: "#ea580c", path: P.wrench, name: "Side job (pays per run)", group: "place", z: 4 },
  fishing: { color: NEUTRAL, path: P.anchor, name: "Fishing spot", group: "place", z: 3 },
  // G2: drawn by the HUD from the world and the state (fleshMarkers.ts).
  door: { color: "#78716c", path: P.door, name: "Door (walk in)", group: "place", z: 1 },
  secret_found: { color: "#a78bfa", path: P.check, name: "Secret found", group: "place", z: 1 },
  companion: { color: "#10b981", path: P.person, name: "Companion", group: "you", z: 6 },
  custom: { color: NEUTRAL, path: P.dot, name: "Point of interest", group: "place", z: 2 },
};

export function markerStyle(icon: string): MarkerStyle {
  return MARKER_STYLES[icon] ?? MARKER_STYLES.custom!;
}

/**
 * What the legend and the place list call a marker. Where the wording speaks of the law, a game with a
 * law faction (`lawName`: "Harbor Watch", "Spire Security") gets that name rather than "the police" (#103).
 */
export function markerName(icon: string, law: string): string {
  if (law) {
    if (icon === "enforcer") return `${law} chasing you`;
    if (icon === "station") return `${law} station`;
    if (icon === "garage") return `Garage (repair, lose ${law})`;
  }
  return markerStyle(icon).name;
}

/** Marker icons that stand for a mission the player can take. */
export const MISSION_ICONS: ReadonlySet<string> = new Set(["story", "side", "activity", "finale"]);
