// The survival verbs of the live player (open worlds with crafting, building and needs): read the step
// from the guide as a person reads it, then craft, place, eat and warm up through the game's own screens.
//
// The decisions here are pure, and the three drivers (craftWith, placeWith, tendNeeds) act only through an
// `io` object, so the same code runs in the browser (act.mjs: real key presses and clicks on the HUD's
// buttons) and against the sim in Node (survive-check.ts: the UI commands those buttons send). Nothing
// here calls a sim method.

/** Below this share the HUD paints a need red ("Low"; runtime WildHud.tsx: below 34%): time to see to it. */
export const NEED_LOW = 0.34;
/** Warm enough to walk away from the fire again. */
export const WARM_ENOUGH = 0.7;
/** A placed block goes within this many tiles of the player (BLOCKS.reach 2.2 in @gen/spec tuning). */
export const PLACE_REACH = 2.1;
/** Walk to within this many tiles of a place step's marker before placing. */
export const PLACE_NEAR = 2.5;

const lc = (t) => String(t ?? "").toLowerCase();
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The forms of an item name a guide line can use: "Plank", "Planks", "Torches", "Berries", "Raw Fish". */
export function nameForms(name) {
  const n = lc(name).trim();
  const forms = new Set([n, `${n}s`, `${n}es`]);
  if (/[^aeiou]y$/.test(n)) forms.add(`${n.slice(0, -1)}ies`);
  return [...forms];
}

/** The item a line of text names: the longest item name (any form) in it, of the given kinds when set. */
export function itemNamed(items, text, kinds = null) {
  const t = ` ${lc(text).replace(/[^a-z0-9' ]+/g, " ")} `;
  let best = null;
  for (const it of items ?? []) {
    if (!it?.name || (kinds && !kinds.includes(it.kind))) continue;
    if (nameForms(it.name).some((f) => t.includes(` ${f} `)) && (!best || it.name.length > best.name.length)) best = it;
  }
  return best;
}

/**
 * The survival step the guide shows, or null. A person reads the instruction and the "how" line:
 *   craft  "Make 4 Planks." + "Press {craft} to open crafting, pick a Plank and make it."
 *   place  "Place 4 Plank Walls at Camp Clearing." / "Place the Workbench here." + "Press {build}, ..."
 *          and the night line "Place a Torch here and stay in its light until morning." (no how line)
 * `count` is the number the line asks for (items to make or blocks to place), 1 when it names none.
 */
export function survivalStep(guide, items) {
  if (!guide) return null;
  const text = guide.text ?? guide.instruction ?? "";
  const how = guide.how ?? "";
  const num = (re) => {
    const m = re.exec(text);
    return m ? Number(m[1]) : 1;
  };
  if (/\{craft\}/.test(how) && /open crafting/i.test(how)) {
    const picked = /pick (?:an? |the |your )?(.+?) and make it/i.exec(how)?.[1] ?? "";
    const item = itemNamed(items, picked) ?? itemNamed(items, text);
    if (!item) return { verb: "craft", item: "", name: picked, count: 1 };
    return { verb: "craft", item: item.id, name: item.name, count: num(/^Make (\d+)\b/i) };
  }
  // "Place ... on" an object is a press of {interact}; placing a block is build mode.
  if (/^Place\b/i.test(text) && !/\{interact\}/.test(how)) {
    const item = itemNamed(items, text, ["block"]);
    if (item) {
      // "Place 4 Plank Walls (2 so far)": the ones still to place.
      const asked = num(/^Place (\d+)\b/i);
      const left = guide.progress?.of ? guide.progress.of - (guide.progress.n ?? 0) : asked;
      return { verb: "place", item: item.id, name: item.name, count: Math.max(1, Math.min(asked, left)), here: /\bhere\b/i.test(text) };
    }
  }
  return null;
}

/** How many times to press Make for `count` items when one make gives `per`. */
export function craftsFor(count, per) {
  return Math.max(1, Math.ceil(Math.max(1, count) / Math.max(1, per || 1)));
}

/**
 * The crafting screen's row for the item, from rows as the screen shows them:
 * { name, per (the ×n after the name, 1 when none), ready, status, five (Make 5 enabled) }.
 */
export function pickRecipe(rows, name) {
  const n = lc(name).trim();
  return rows.find((r) => lc(r.name).trim() === n) ?? rows.find((r) => nameForms(r.name).includes(n)) ?? null;
}

/**
 * Open crafting, find the row for the step's item, press Make as often as the step asks, close.
 * io: { menu() -> string, open(), close(), rows() -> rows, make(row, five) -> bool, have(item) -> number,
 *       settle() (let the screen catch up), log(rec) }.
 * Returns { made, presses, why } (why is the screen's own status line when it could not make it).
 */
export async function craftWith(io, step) {
  if ((await io.menu()) !== "craft") await io.open();
  for (let i = 0; i < 6 && (await io.menu()) !== "craft"; i++) await io.settle();
  if ((await io.menu()) !== "craft") return { made: 0, presses: 0, why: "the crafting screen did not open" };
  let row = pickRecipe(await io.rows(), step.name);
  if (!row) {
    await io.close();
    return { made: 0, presses: 0, why: `no ${step.name} on the crafting screen` };
  }
  const want = craftsFor(step.count, row.per);
  const before = await io.have(step.item);
  let presses = 0, done = 0, why = "";
  while (done < want && presses < want + 2) {
    if (!row.ready) {
      why = row.status || "not ready";
      break;
    }
    const five = want - done >= 5 && row.five;
    presses++;
    const ok = await io.make(row, five);
    if (!ok) {
      why = "the Make button did nothing";
      break;
    }
    done += five ? 5 : 1;
    row = pickRecipe(await io.rows(), step.name) ?? row;
  }
  const made = (await io.have(step.item)) - before;
  await io.close();
  io.log?.({ kind: "craft", item: step.item, asked: step.count, per: row.per, presses, made, why });
  return { made, presses, why };
}

/**
 * Cells to try for a block, nearest first, leaning toward `toward` (the marker or where the player faces):
 * whole cells whose centre is between 0.9 and PLACE_REACH tiles from the player, never the player's own.
 */
export function placeCells(px, py, toward = null, skip = new Set()) {
  const out = [];
  const fx = Math.floor(px), fy = Math.floor(py);
  const tx = toward ? toward.x - px : 0, ty = toward ? toward.y - py : 0;
  const tl = Math.hypot(tx, ty) || 1;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const x = fx + dx, y = fy + dy;
    if (x === fx && y === fy) continue;
    const cx = x + 0.5 - px, cy = y + 0.5 - py, d = Math.hypot(cx, cy);
    if (d < 0.9 || d > PLACE_REACH) continue;
    if (skip.has(`${x},${y}`)) continue;
    // Toward the marker first (cos 1), then sideways, away last; nearer before farther.
    const cos = toward ? (cx * tx + cy * ty) / (d * tl) : 0;
    out.push({ x, y, score: d - cos * 0.8 });
  }
  return out.sort((a, b) => a.score - b.score).map(({ x, y }) => ({ x, y }));
}

/**
 * Build mode as a person uses it: press {build}, pick the block on the hotbar, point at a cell next to the
 * player and read the status line ("Place the Torch" or "Can't place here: Too far."), press {attack} where
 * it says yes, until the step's count is placed or the bag is empty; then leave build mode.
 * When no cell in reach takes it (on a road, in a doorway), step a couple of tiles aside and look again, as a
 * person would, up to `moves` times.
 * io: { build() -> { item, ok, why, x, y } | null, enter(), select(item, name) -> bool, aim(cell), click(),
 *       have(item) -> number, player() -> { x, y }, move(dx, dy) (walk about that far), leave(), log(rec) }.
 * Returns { placed, tried, why, cells }.
 */
export async function placeWith(io, step, toward = null, maxTries = 18, moves = 4) {
  if (!(await io.build())) await io.enter();
  let b = await io.build();
  if (!b) return { placed: 0, tried: 0, why: "build mode did not open", cells: [] };
  if (b.item !== step.item) {
    await io.select(step.item, step.name);
    b = await io.build();
  }
  if (!b || b.item !== step.item) {
    await io.leave();
    return { placed: 0, tried: 0, why: `no ${step.name} on the build bar`, cells: [] };
  }
  const want = Math.max(1, step.count);
  const skip = new Set();
  const cells = [];
  const whys = {};
  let placed = 0, tried = 0, why = "", moved = 0, sinceMove = 0;
  const shifts = [];
  while (placed < want && tried < maxTries + moved * 12) {
    if ((await io.have(step.item)) <= 0) {
      why = `no ${step.name} left in the bag`;
      break;
    }
    const p = await io.player();
    const next = placeCells(p.x, p.y, toward, skip)[0];
    if ((!next || sinceMove >= 12) && moved < moves && io.move) {
      // Nothing here takes it: a couple of tiles aside (nearest the marker first), and try the cells there.
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
        .filter(([dx, dy]) => !shifts.some((s) => s[0] === dx && s[1] === dy))
        .sort((a, z) => (toward ? Math.hypot(p.x + a[0] * 2 - toward.x, p.y + a[1] * 2 - toward.y) - Math.hypot(p.x + z[0] * 2 - toward.x, p.y + z[1] * 2 - toward.y) : 0));
      const dir = dirs[0];
      if (dir) {
        shifts.push(dir);
        moved++;
        sinceMove = 0;
        await io.move(dir[0] * 2.5, dir[1] * 2.5);
        skip.clear();
        continue;
      }
    }
    if (!next) {
      why = `no free cell in reach${Object.keys(whys).length ? ` (${Object.entries(whys).map(([w, n]) => `${w} x${n}`).join(", ")})` : ""}`;
      break;
    }
    skip.add(`${next.x},${next.y}`);
    tried++;
    sinceMove++;
    await io.aim(next);
    b = await io.build();
    if (!b?.ok) {
      why = b?.why || "can't place here";
      whys[why] = (whys[why] ?? 0) + 1;
      continue;
    }
    const before = await io.have(step.item);
    await io.click();
    if ((await io.have(step.item)) < before) {
      placed++;
      cells.push({ x: b.x ?? next.x, y: b.y ?? next.y });
      why = "";
    } else why = "the click placed nothing";
  }
  await io.leave();
  io.log?.({ kind: "place", item: step.item, asked: want, placed, tried, moved, why, cells });
  return { placed, tried, moved, why, cells };
}

/**
 * What a need asks for now, from the bars the HUD shows (0..1) and what is in the bag:
 *   "eat"  the Food bar is red and there is something to eat (the food row's first Eat button);
 *   "warm" the Warmth bar is red (or still filling after being red), and it is cold here;
 *   null   nothing.
 */
export function needAction({ hunger, warmth, foods = 0, warming = false }) {
  if (hunger !== undefined && hunger !== null && hunger < NEED_LOW && foods > 0) return "eat";
  if (warmth !== undefined && warmth !== null && (warmth < NEED_LOW || (warming && warmth < WARM_ENOUGH))) return "warm";
  return null;
}

/** A light block the player carries (a torch): placed where the player stands, it warms the spot. */
export function carriedLight(items, blocks, inv) {
  for (const b of blocks ?? []) {
    if (b.kind !== "light" || !b.item || !((inv?.[b.item] ?? 0) > 0)) continue;
    const it = (items ?? []).find((i) => i.id === b.item);
    return { item: b.item, name: it?.name ?? b.name };
  }
  return null;
}

/** Light blocks the game lets a player place (torches, lamps), as items with their names. */
export function lightItems(items, blocks) {
  return (blocks ?? []).filter((b) => b.kind === "light" && b.item).map((b) => ({ item: b.item, name: (items ?? []).find((i) => i.id === b.item)?.name ?? b.name }));
}

/** The nearest remembered light within `max` tiles, or null. */
export function nearestLight(lights, x, y, max = 30) {
  let best = null, bd = max;
  for (const l of lights) {
    const d = Math.hypot(l.x + 0.5 - x, l.y + 0.5 - y);
    if (d < bd) (bd = d), (best = l);
  }
  return best;
}
