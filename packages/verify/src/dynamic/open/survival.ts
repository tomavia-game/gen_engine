/**
 * Gathering, crafting and building (docs/OPENWORLD.md, "Playtest bots": gathering,
 * crafting, building).
 *
 * What the bot knows is what a player can see: the blocks on the map (the world's
 * block layer, checked live with `Sim.blockAt`), the recipes in the crafting menu
 * (`state.open.recipes`), its own inventory and tools, and the stations it placed.
 *
 * - `need(item, n)` plans a recipe tree: craft when the recipe's inputs are held
 *   (at its station), else work on the first missing input; an item no recipe makes
 *   is mined from the nearest block that drops it and that the tools held can break;
 *   a station the recipe needs and that does not exist is crafted and placed at home.
 * - Mining: stand next to the block and swing at it until it breaks.
 * - Building: place on free tiles of a sparse grid around home (every third tile, so
 *   no two placed blocks touch and nothing ever walls the bot in), within reach.
 */
import { BLOCKS, type GameSpec, type Recipe, type Block } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";
import { fishSource, wildSource } from "./wild";

type B = Block;

export class Survival {
  readonly blocks = new Map<string, B>();
  /** Natural cells (area cell index) per block id, from the built layer. */
  private cells = new Map<string, number[]>();
  private idsByIndex: string[];
  /** Cells the bot could not get at, with the tick. */
  readonly bad = new Map<number, number>();
  private commit: { item: string; area: string; x: number; y: number; block: string } | null = null;
  /** Cells refused for placing. */
  readonly badPlace = new Map<number, number>();
  /** Where a station is being put down away from home (see stationGoal). */
  private field: { item: string; area: string; x: number; y: number } | null = null;

  constructor(readonly bot: OpenBot) {
    const spec = bot.spec;
    for (const b of spec.blocks ?? []) this.blocks.set(b.id, b);
    const listed = bot.real.world.blocks ?? [""];
    this.idsByIndex = [...listed, ...(spec.blocks ?? []).map((b) => b.id).filter((id) => !listed.includes(id))];
    const open = Object.values(bot.real.world.areas).find((a) => a.open);
    const layer = open?.open?.block ?? [];
    for (let i = 0; i < layer.length; i++) {
      const k = layer[i]!;
      if (!k) continue;
      const id = this.idsByIndex[k] ?? "";
      if (!id) continue;
      let l = this.cells.get(id);
      if (!l) this.cells.set(id, (l = []));
      l.push(i);
    }
  }

  private get spec(): GameSpec {
    return this.bot.spec;
  }
  have(item: string): number {
    return this.bot.state.player.inventory[item] ?? 0;
  }
  /** Best tier held of a tool kind (0: hands). */
  toolTier(kind: string): number {
    let t = 0;
    for (const it of this.spec.items) if (it.kind === "tool" && it.ref === kind && this.have(it.id) > 0) t = Math.max(t, it.n ?? 1);
    return t;
  }
  canMine(b: B): boolean {
    if (!b.tool || b.tool === "hand") return true;
    return (b.tier ?? 0) <= this.toolTier(b.tool);
  }
  /** The tool item that would let the bot mine this block, lowest tier. */
  toolFor(b: B): string {
    const t = this.spec.items.filter((i) => i.kind === "tool" && i.ref === b.tool && (i.n ?? 1) >= (b.tier ?? 0)).sort((x, y) => (x.n ?? 1) - (y.n ?? 1))[0];
    return t?.id ?? "";
  }
  recipeFor(item: string): Recipe | undefined {
    const known = new Set((this.bot.state.open?.recipes ?? []).map((r) => r.id));
    const all = (this.spec.recipes ?? []).filter((r) => r.item === item);
    return all.find((r) => known.has(r.id)) ?? undefined;
  }
  home(): { x: number; y: number } | null {
    const open = Object.values(this.bot.real.world.areas).find((a) => a.open);
    const h = this.spec.open?.home;
    const poi = open?.open?.pois.find((p) => p.id === h);
    return poi ? { x: poi.x, y: poi.y } : open ? open.anchors.start ?? null : null;
  }
  blockAt(x: number, y: number): string {
    return this.bot.real.blockAt?.(x, y) ?? "";
  }

  /** The nearest live block that drops `item` and that the bot can mine now (or null), and whether a better tool would find one. */
  nearestSource(item: string): { x: number; y: number; block: string } | { tool: string } | null {
    const st = this.bot.state;
    if (!this.bot.area().open) return null;
    const area = this.bot.area();
    const p = this.bot.me();
    let best: { x: number; y: number; block: string } | null = null;
    let bd = Infinity;
    let needTool = "";
    const ok = this.bot.nav().reachable();
    const nav = this.bot.nav();
    // Blocks beyond the planning window: the nearest few in straight line, one per 8-tile cell, ranked by
    // road distance below (the nearest in straight line is often across a district border).
    const far = new Map<number, { x: number; y: number; block: string; d: number }>();
    for (const b of this.blocks.values()) {
      // Crops are planted, not found: one taken down unripe gives only its seed back.
      if (b.kind === "built" || b.kind === "station" || b.kind === "light" || b.kind === "seal" || b.kind === "crop") continue;
      if (!b.drops?.some((d) => d.item === item)) continue;
      if (!this.canMine(b)) {
        needTool ||= this.toolFor(b);
        continue;
      }
      for (const c of this.cells.get(b.id) ?? []) {
        const x = (c % area.w) + 0.5;
        const y = Math.floor(c / area.w) + 0.5;
        const d = Math.hypot(x - p.x, y - p.y);
        const inWin = nav.inWindow(x, y);
        if (inWin && d >= bd) continue;
        const bt = this.bad.get(c);
        if (bt !== undefined && st.tick - bt < 90 * 60) continue;
        if (this.blockAt(x, y) !== b.id) continue;
        if (!inWin) {
          const k = Math.floor(y / 8) * 1024 + Math.floor(x / 8);
          const cur = far.get(k);
          if (!cur || d < cur.d) far.set(k, { x, y, block: b.id, d });
          continue;
        }
        // Inside the planning window a block must have a face the bot can walk to.
        if (!ok(x, y) && !ok(x + 1, y) && !ok(x - 1, y) && !ok(x, y + 1) && !ok(x, y - 1)) continue;
        bd = d;
        best = { x, y, block: b.id };
      }
    }
    if (best) return best;
    const cands = [...far.values()].sort((u, v) => u.d - v.d).slice(0, 8);
    const roads = nav.roads;
    let rb = Infinity;
    for (const c of cands) {
      const d = roads ? roads.distance(p.x, p.y, c.x, c.y, "foot") : c.d;
      if (d < rb) (rb = d), (best = { x: c.x, y: c.y, block: c.block });
    }
    // No road route to any (roads missing there): the nearest in straight line.
    if (!best && cands[0]) best = { x: cands[0].x, y: cands[0].y, block: cands[0].block };
    if (best) return best;
    return needTool ? { tool: needTool } : null;
  }

  /** A cell the bot gave up on lately (no hit landed, or it could not get within reach). */
  gaveUp(x: number, y: number): boolean {
    const bt = this.bad.get(Math.floor(y) * this.bot.area().w + Math.floor(x));
    return bt !== undefined && this.bot.tick - bt < 90 * 60;
  }

  /**
   * Does the wall of seal blocks a cell belongs to still part ground the bot can reach from ground it cannot?
   * A wall with a gap already cut through it (every open tile beside it can be walked to) is not in the way
   * of anything: when a goal behind it cannot be reached, the reason is elsewhere (a rock shut in by other
   * rocks), and mining the wall cell by cell gets the bot nowhere. Answers are kept per wall.
   */
  private partsGround(ok: (x: number, y: number) => boolean): (x: number, y: number) => boolean {
    const open = this.bot.nav().walkable();
    const area = this.bot.area();
    const known = new Map<number, boolean>();
    const isSeal = (x: number, y: number): boolean => this.blocks.get(this.blockAt(x, y))?.kind === "seal";
    return (x0, y0) => {
      const c0 = Math.floor(y0) * area.w + Math.floor(x0);
      const hit = known.get(c0);
      if (hit !== undefined) return hit;
      const wall = [c0];
      const seen = new Set(wall);
      let parts = false;
      for (let i = 0; i < wall.length && wall.length < 200; i++) {
        const cx = wall[i]! % area.w;
        const cy = Math.floor(wall[i]! / area.w);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = cx + dx + 0.5;
          const ny = cy + dy + 0.5;
          const c = (cy + dy) * area.w + cx + dx;
          if (seen.has(c)) continue;
          if (isSeal(nx, ny)) {
            seen.add(c);
            wall.push(c);
            continue;
          }
          // Open ground the bot cannot walk to, or ground the planner cannot see: the far side.
          const w = open(nx, ny);
          if (w === null || (w && !ok(nx, ny))) parts = true;
        }
      }
      // A wall too long to walk all of is taken to part something.
      if (wall.length >= 200) parts = true;
      for (const c of wall) known.set(c, parts);
      return parts;
    };
  }

  /**
   * A minable seal block within `within` tiles of the bot (or of `around`), the one nearest (gx, gy), in a wall
   * that still parts the ground the bot can reach from ground it cannot.
   */
  sealNear(gx: number, gy: number, around?: { x: number; y: number }, within = 12): { x: number; y: number; block: string } | null {
    const p = around ?? this.bot.me();
    const ok = this.bot.nav().reachable();
    const parts = this.partsGround(ok);
    let best: { x: number; y: number; block: string } | null = null;
    let bd = Infinity;
    for (let dy = -within; dy <= within; dy++)
      for (let dx = -within; dx <= within; dx++) {
        const x = Math.floor(p.x) + dx + 0.5;
        const y = Math.floor(p.y) + dy + 0.5;
        const id = this.blockAt(x, y);
        if (!id) continue;
        const b = this.blocks.get(id);
        if (!b || b.kind !== "seal" || !this.canMine(b) || this.gaveUp(x, y)) continue;
        // Only a face the bot can stand at: a walkable, reachable neighbour.
        if (!ok(x + 1, y) && !ok(x - 1, y) && !ok(x, y + 1) && !ok(x, y - 1)) continue;
        if (!parts(x, y)) continue;
        const d = Math.hypot(x - gx, y - gy) + Math.hypot(x - p.x, y - p.y) * 0.5;
        if (d < bd) {
          bd = d;
          best = { x, y, block: id };
        }
      }
    return best;
  }

  /** Placed station blocks of an id in the open area (from the edits), nearest first. */
  stations(id: string): { x: number; y: number }[] {
    const st = this.bot.state;
    const area = Object.values(this.bot.real.world.areas).find((a) => a.open);
    if (!area || st.areaId !== area.id) return [];
    const cells = st.open?.edits.cells ?? [];
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i + 2 < cells.length; i += 3) {
      const c = cells[i]!;
      const x = (c % area.w) + 0.5;
      const y = Math.floor(c / area.w) + 0.5;
      if (this.blockAt(x, y) === id && !out.some((o) => o.x === x && o.y === y)) out.push({ x, y });
    }
    const p = this.bot.me();
    return out.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  }

  /** A free tile near home on the sparse build grid, for placing `item` (null: none known to work). */
  placeSpot(near?: { x: number; y: number }): { x: number; y: number } | null {
    const h = near ?? this.home();
    if (!h) return null;
    const area = this.bot.area();
    if (!area.open) return null;
    const st = this.bot.state;
    const hx = Math.floor(h.x);
    const hy = Math.floor(h.y);
    const R = BLOCKS.homeRadius - 3;
    const cand: { x: number; y: number; d: number }[] = [];
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const x = hx + dx;
        const y = hy + dy;
        if (((x % 3) + 3) % 3 !== 0 || ((y % 3) + 3) % 3 !== 0) continue;
        const d = Math.hypot(dx, dy);
        if (d < 3 || d > R) continue;
        if (x < 1 || y < 1 || x >= area.w - 1 || y >= area.h - 1) continue;
        const c = y * area.w + x;
        const bt = this.badPlace.get(c);
        if (bt !== undefined && st.tick - bt < 300 * 60) continue;
        if (this.bot.real.solidAt(x + 0.5, y + 0.5) || this.blockAt(x + 0.5, y + 0.5)) continue;
        // The tile and its four neighbours must be open ground (keeps placed blocks apart and off narrow ways).
        let ok = true;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (this.bot.real.solidAt(x + ox + 0.5, y + oy + 0.5)) ok = false;
        if (!ok) continue;
        cand.push({ x: x + 0.5, y: y + 0.5, d });
      }
    cand.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    return cand[0] ?? null;
  }

  /**
   * The next goal toward holding `n` of `item` (null when held). `depth` stops loops.
   * `seen` collects items already being worked on up the tree.
   */
  need(item: string, n: number, why: string, depth = 0, seen = new Set<string>(), extra?: Map<string, number>): Goal | null {
    if (this.have(item) >= n) return null;
    if (depth > 8 || seen.has(item)) return { kind: "stuck", why, note: `no way to make ${item} without needing it first` };
    seen.add(item);
    const r = this.recipeFor(item);
    if (r) return this.make(r, Math.ceil((n - this.have(item)) / Math.max(1, r.n ?? 1)), why, depth, seen, extra);
    return this.mineFor(item, why, depth, seen);
  }

  /**
   * Crafting a recipe `times` times: a missing station first (made and placed), then the inputs, then the
   * craft. Station first, because the station is often made of the same inputs (an anvil of the ingots an
   * iron pick needs): gathering the inputs first would have the station eat them.
   */
  make(r: Recipe, times: number, why: string, depth = 0, seen = new Set<string>(), extra?: Map<string, number>): Goal | null {
    if (r.station && !this.stations(r.station).length) {
      const sb = this.blocks.get(r.station);
      const sitem = sb?.item ?? "";
      if (!sitem) return { kind: "stuck", why, note: `the station ${r.station} has no item to place` };
      // Gather for the station and for this recipe in one go: inputs they share are fetched once, in one trip.
      const after = new Map(r.inputs.map((i) => [i.item, i.n * Math.max(1, times)] as const));
      if (this.have(sitem) < 1) return this.need(sitem, 1, `${why}: a ${r.station} to craft at`, depth + 1, new Set(seen), after);
      return this.stationGoal(sitem, r.station, why);
    }
    for (const inp of r.inputs) {
      const want = inp.n * Math.max(1, times) + (extra?.get(inp.item) ?? 0);
      if (this.have(inp.item) < want) {
        const g = this.need(inp.item, want, `${why}: ${want} ${inp.item} for ${r.id}`, depth + 1, new Set(seen));
        if (g) return g;
      }
    }
    if (r.station) {
      const s = this.stations(r.station)[0];
      if (!s) {
        const sb = this.blocks.get(r.station);
        const sitem = sb?.item ?? "";
        if (!sitem) return { kind: "stuck", why, note: `the station ${r.station} has no item to place` };
        if (this.have(sitem) < 1) return this.need(sitem, 1, `${why}: a ${r.station} to craft at`, depth + 1, new Set(seen));
        return this.stationGoal(sitem, r.station, why);
      }
      return { kind: "craft", recipe: r.id, n: Math.max(1, times), why, station: s };
    }
    return { kind: "craft", recipe: r.id, n: Math.max(1, times), why };
  }

  mineFor(item: string, why: string, depth: number, seen: Set<string>): Goal | null {
    // Keep the block chosen for this item while it stands and is not given up on: re-picking the
    // nearest every decision makes the bot dither between blocks as it moves.
    const c = this.commit;
    if (c && c.item === item && this.bot.state.areaId === c.area && this.blockAt(c.x, c.y) === c.block) {
      const area = this.bot.area();
      const bt = this.bad.get(Math.floor(c.y) * area.w + Math.floor(c.x));
      if (bt === undefined || this.bot.tick - bt >= 90 * 60) return { kind: "mine", area: c.area, x: c.x, y: c.y, why: `${why}: mine ${c.block} for ${item}` };
    }
    this.commit = null;
    const src = this.nearestSource(item);
    // No block drops it: an animal may (raw meat, hide), or a fish.
    if (!src) return wildSource(this.bot, item, why) ?? fishSource(this.bot, item, why);
    if ("tool" in src) {
      if (!src.tool) return null;
      return this.need(src.tool, 1, `${why}: a ${src.tool} to mine ${item}`, depth + 1, seen);
    }
    this.commit = { item, area: this.bot.state.areaId, x: src.x, y: src.y, block: src.block };
    return { kind: "mine", area: this.bot.state.areaId, x: src.x, y: src.y, why: `${why}: mine ${src.block} for ${item}` };
  }

  /**
   * Where a station goes down: at home when home is near, else beside where the bot stood when it first
   * needed it (the guide says the same: "Place the Furnace here."). The spot is kept until the station
   * stands, or every decision would pick a new one around the walking bot.
   */
  private stationGoal(sitem: string, station: string, why: string): Goal {
    const h = this.home();
    const p = this.bot.me();
    const area = this.bot.state.areaId;
    const f = this.field;
    if (f && f.item === sitem && f.area === area) return this.placeGoal(sitem, `${why}: place a ${station} here`, f);
    if (!h || !this.bot.area().open || Math.hypot(h.x - p.x, h.y - p.y) <= BLOCKS.stationWalk) return this.placeGoal(sitem, `${why}: place a ${station} at home`);
    this.field = { item: sitem, area, x: p.x, y: p.y };
    return this.placeGoal(sitem, `${why}: place a ${station} here`, this.field);
  }

  placeGoal(item: string, why: string, near?: { x: number; y: number }): Goal {
    const s = this.placeSpot(near);
    if (!s) return { kind: "stuck", why, note: `no free tile near home to place ${item}` };
    return { kind: "place", area: this.bot.state.areaId, item, x: s.x, y: s.y, why };
  }
}
