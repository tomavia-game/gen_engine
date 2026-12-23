export interface Vec {
  x: number;
  y: number;
}

export function radialDeadZone(x: number, y: number, inner: number, outer = 1): Vec {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
  const mag = Math.hypot(x, y);
  if (mag <= inner || mag === 0) return { x: 0, y: 0 };
  const span = Math.max(1e-6, outer - inner);
  const scaled = Math.min(1, (mag - inner) / span);
  return { x: (x / mag) * scaled, y: (y / mag) * scaled };
}

export function clampUnit(x: number, y: number): Vec {
  const mag = Math.hypot(x, y);
  if (mag <= 1) return { x, y };
  return { x: x / mag, y: y / mag };
}

export function stickDir(x: number, y: number, threshold: number): "up" | "down" | "left" | "right" | null {
  if (Math.hypot(x, y) < threshold) return null;
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? "left" : "right";
  return y < 0 ? "up" : "down";
}
