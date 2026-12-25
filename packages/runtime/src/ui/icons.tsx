import type { ReactElement } from "react";

const PATHS = {
  sword: "M19 4l-9.5 9.5M19 4h-4M19 4v4M7 11.5l5.5 5.5M9.2 14.8L4.5 19.5",
  shot: "M4 12h12M13 8l4 4-4 4M20 12h.01",
  bomb: "M10.5 20a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM14.5 9.5L17 7M18 4.5l1.5-1.5M20 7h1.5M17 3V1.5",
  boomerang: "M5 5c5 0 10 2 14 14-5-6-9-8-14-8z",
  star: "M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.4l-5.1 2.9 1.1-5.8-4.3-4 5.8-.7z",
  dash: "M5 6l6 6-6 6M12 6l6 6-6 6",
  jump: "M12 19V6M6.5 11.5L12 6l5.5 5.5M7 21h10",
  talk: "M4 5h16v10.5H10L5.5 19.5V15.5H4z",
  hand: "M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5M14 10.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 4 16.5L3 13a1.5 1.5 0 0 1 2.7-1.2L8 15",
  potion: "M9 3h6M10 3v5.2L5.4 16a3 3 0 0 0 2.6 4.5h8a3 3 0 0 0 2.6-4.5L14 8.2V3M7 14h10",
  coin: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v9M9.5 10c0-1.5 5-1.5 5 0s-5 1.5-5 3 5 1.5 5 0",
  key: "M7.5 15a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM11.5 11H21M18 11v3.5M15 11v2.5",
  gem: "M6.5 4h11l3.5 5-9 11L3 9zM3 9h18M9.5 4L12 20M14.5 4L12 20",
  scroll: "M8 4h10.5v12.5A3.5 3.5 0 0 1 15 20H6.5A3.5 3.5 0 0 1 3 16.5V16h11.5v.5A3.5 3.5 0 0 0 18 20M8 4a3 3 0 0 0-3 3v9M11 8h4.5M11 11.5h4.5",
  heart: "M12 20s-7.5-4.5-8.8-9.3C2.2 7.2 4.3 4.5 7.3 4.5c2 0 3.5 1.1 4.7 2.8 1.2-1.7 2.7-2.8 4.7-2.8 3 0 5.1 2.7 4.1 6.2C19.5 15.5 12 20 12 20z",
  shield: "M12 3l8 3v6c0 5-3.6 8.2-8 9.5C7.6 20.2 4 17 4 12V6z",
  wind: "M3 8.5h10.5a3 3 0 1 0-3-3M3 12.5h15a3 3 0 1 1-3 3M3 16.5h7",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.2l3.2 2",
  crit: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5",
  multi: "M4 12h9M4 7h6M4 17h6M14 8l5 4-5 4",
  pierce: "M3 12h17M16 8l4 4-4 4M9 5v14",
  area: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  magnet: "M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4",
  plus: "M12 5v14M5 12h14",
  drop: "M12 3.5s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z",
  sparkle: "M12 3v5M12 16v5M3 12h5M16 12h5M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5",
  pause: "M9 5.5v13M15 5.5v13",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  check: "M5 12.5l4.5 4.5L19 7",
  flag: "M5.5 21V4M5.5 4.5H17l-2.2 4 2.2 4H5.5",
  music: "M9 18V5.5l11-2V16M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  sound: "M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11",
  restart: "M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9",
  play: "M8 5.5l11 6.5-11 6.5z",
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  hourglass: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9",
  waves: "M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0",
  down: "M12 5v13M6 12.5l6 6 6-6",
  chevron: "M6 9.5l6 6 6-6",
  phone: "M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2",
  light: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  door: "M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M3.5 21h17M14.5 12.5h.01",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.4 9.3a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.3-2.6 4M12 17.3h.01",
  route: "M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16",
  flip: "M8 3.5v17M4.5 7L8 3.5 11.5 7M16 20.5v-17M12.5 17l3.5 3.5 3.5-3.5",
  halt: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.8 8.5v7M14.2 8.5v7",
  recall: "M3.5 12a8.5 8.5 0 1 1 2.6 6.1M3.5 19v-5h5M12 8v4.4l3 1.8",
  split: "M12 3v18M9 6.5H4v11h5M15 6.5h5v11h-5",
  scale: "M4 20h6v-6H4zM13 11V4h7v7zM11.5 12.5L13 11",
  pour: "M4 5h9l-1.5 8h-6zM13 6.5l4.5 2M18 12s2.5 3 2.5 5a2.5 2.5 0 0 1-5 0c0-2 2.5-5 2.5-5z",
  plan: "M3.5 5.5l5.5-2 6 2 5.5-2v15l-5.5 2-6-2-5.5 2zM9 3.5v15M15 5.5v15",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  person: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.6-4 3.5-6 7.5-6s6.9 2 7.5 6",
  wall: "M3.5 5.5h17v13h-17zM3.5 10h17M3.5 14.3h17M9 5.5V10M15 10v4.3M9 14.3v4.2",
  campfire: "M5 20l14-4M5 16l14 4M12 3c3 3 4 5.5 4 7.5a4 4 0 0 1-8 0c0-1.5.6-2.6 1.5-3.5 0 1.5.7 2.5 1.5 2.5 0-2.5.5-4.5 1-6.5z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className, title }: { name: IconName; className?: string; title?: string }): ReactElement {
  const filled = name === "play";
  return (
    <svg
      className={className ? `gx-icon ${className}` : "gx-icon"}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title ? <title>{title}</title> : null}
      <path d={PATHS[name]} />
    </svg>
  );
}

export function itemKindIcon(kind: string | undefined): IconName {
  switch (kind) {
    case "currency": return "coin";
    case "key": return "key";
    case "heal": return "heart";
    case "consumable": return "potion";
    case "collectible": return "gem";
    case "quest": return "scroll";
    case "ability": return "sparkle";
    case "upgrade": return "plus";
    case "weapon": return "sword";
    default: return "gem";
  }
}

export function weaponKindIcon(kind: string | undefined): IconName {
  switch (kind) {
    case "melee_swing":
    case "melee_thrust":
    case "melee_spin": return "sword";
    case "thrown_bomb": return "bomb";
    case "boomerang": return "boomerang";
    case "heal_pulse": return "heart";
    case "orbit":
    case "aura": return "area";
    default: return "shot";
  }
}

export function statIcon(stat: string): IconName {
  switch (stat) {
    case "max_hp": return "heart";
    case "damage": return "sword";
    case "move_speed": return "wind";
    case "attack_speed": return "clock";
    case "crit": return "crit";
    case "dash_cooldown": return "dash";
    case "projectile_count": return "multi";
    case "pierce": return "pierce";
    case "area": return "area";
    case "pickup_range": return "magnet";
    case "regen": return "plus";
    case "armor": return "shield";
    case "lifesteal": return "drop";
    case "xp_gain": return "sparkle";
    default: return "star";
  }
}
