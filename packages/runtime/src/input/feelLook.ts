import { FEEL_VIEW, type CameraFeel } from "@gen/spec";

export class LookShaper {
  private x = 0;
  private y = 0;
  private full = 0;

  constructor(readonly look: CameraFeel["look"]) {}

  scale(aim: number): number {
    return this.look.mouse * (1 + (this.look.aim - 1) * Math.max(0, Math.min(1, aim)));
  }

  stick(sx: number, sy: number, dt: number, aim = 0): { x: number; y: number } {
    const L = this.look;
    const mag = Math.min(1, Math.hypot(sx, sy));
    let tx = 0, ty = 0;
    if (mag > 0) {
      this.full = mag >= FEEL_VIEW.stickFull ? this.full + dt : 0;
      const boost = 1 + (L.accel - 1) * (L.ramp > 0 ? Math.min(1, this.full / L.ramp) : 1);
      const k = (Math.pow(mag, L.curve) / mag) * boost * (1 + (L.aim - 1) * Math.max(0, Math.min(1, aim)));
      tx = sx * k;
      ty = sy * k;
    } else this.full = 0;
    const a = L.smooth > 0 ? 1 - Math.exp(-dt / L.smooth) : 1;
    this.x += (tx - this.x) * a;
    this.y += (ty - this.y) * a;
    if (mag === 0 && Math.abs(this.x) < 1e-3 && Math.abs(this.y) < 1e-3) this.x = this.y = 0;
    return { x: this.x, y: this.y };
  }
}
