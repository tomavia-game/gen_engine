export interface Spot {
  x: number;
  y: number;
}

const EVERY = 0.05;
const KEEP = 160;
const NEAR = 0.6;

export class HeroTrail {
  private list: Spot[] = [];
  private t = 0;
  private area = "";
  private used: Spot[] = [];

  step(at: Spot | null, area: string, dt: number): void {
    if (area !== this.area) {
      this.area = area;
      this.list = [];
      this.used = [];
    }
    if (!at) return;
    const tip = this.list[this.list.length - 1];
    if (tip && Math.hypot(at.x - tip.x, at.y - tip.y) > 2.5) {
      this.used = this.list;
      this.list = [];
    }
    this.t -= dt;
    if (this.t > 0) return;
    this.t = EVERY;
    this.list.push({ x: at.x, y: at.y });
    if (this.list.length > KEEP) this.list.shift();
  }

  back(mark: Spot): Spot[] {
    return this.cut(this.list, mark);
  }

  last(mark: Spot): Spot[] {
    return this.used.length ? this.used : this.back(mark);
  }

  every(path: readonly Spot[], n: number): Spot[] {
    if (path.length <= n) return [...path];
    return Array.from({ length: n }, (_, i) => path[Math.floor((i / (n - 1)) * (path.length - 1))]!);
  }

  private cut(list: readonly Spot[], mark: Spot): Spot[] {
    let best = -1, d = NEAR;
    for (let i = list.length - 1; i >= 0; i--) {
      const q = Math.hypot(list[i]!.x - mark.x, list[i]!.y - mark.y);
      if (q < d) (best = i), (d = q);
    }
    return best < 0 ? [] : list.slice(best);
  }
}
