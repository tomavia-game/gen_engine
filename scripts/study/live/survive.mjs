export const NEED_LOW = 0.34;
export const WARM_ENOUGH = 0.7;
export const PLACE_REACH = 2.1;
export const PLACE_NEAR = 2.5;

const lc = (t) => String(t ?? "").toLowerCase();
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function nameForms(name) {
  const n = lc(name).trim();
  const forms = new Set([n, `${n}s`, `${n}es`]);
  if (/[^aeiou]y$/.test(n)) forms.add(`${n.slice(0, -1)}ies`);
  return [...forms];
}

export function itemNamed(items, text, kinds = null) {
  const t = ` ${lc(text).replace(/[^a-z0-9' ]+/g, " ")} `;
  let best = null;
  for (const it of items ?? []) {
    if (!it?.name || (kinds && !kinds.includes(it.kind))) continue;
    if (nameForms(it.name).some((f) => t.includes(` ${f} `)) && (!best || it.name.length > best.name.length)) best = it;
  }
  return best;
}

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
  if (/^Place\b/i.test(text) && !/\{interact\}/.test(how)) {
    const item = itemNamed(items, text, ["block"]);
    if (item) {
      const asked = num(/^Place (\d+)\b/i);
      const left = guide.progress?.of ? guide.progress.of - (guide.progress.n ?? 0) : asked;
      return { verb: "place", item: item.id, name: item.name, count: Math.max(1, Math.min(asked, left)), here: /\bhere\b/i.test(text) };
    }
  }
  return null;
}

export function craftsFor(count, per) {
  return Math.max(1, Math.ceil(Math.max(1, count) / Math.max(1, per || 1)));
}

export function pickRecipe(rows, name) {
  const n = lc(name).trim();
  return rows.find((r) => lc(r.name).trim() === n) ?? rows.find((r) => nameForms(r.name).includes(n)) ?? null;
}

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
    const cos = toward ? (cx * tx + cy * ty) / (d * tl) : 0;
    out.push({ x, y, score: d - cos * 0.8 });
  }
  return out.sort((a, b) => a.score - b.score).map(({ x, y }) => ({ x, y }));
}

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

export function needAction({ hunger, warmth, foods = 0, warming = false }) {
  if (hunger !== undefined && hunger !== null && hunger < NEED_LOW && foods > 0) return "eat";
  if (warmth !== undefined && warmth !== null && (warmth < NEED_LOW || (warming && warmth < WARM_ENOUGH))) return "warm";
  return null;
}

export function carriedLight(items, blocks, inv) {
  for (const b of blocks ?? []) {
    if (b.kind !== "light" || !b.item || !((inv?.[b.item] ?? 0) > 0)) continue;
    const it = (items ?? []).find((i) => i.id === b.item);
    return { item: b.item, name: it?.name ?? b.name };
  }
  return null;
}

export function lightItems(items, blocks) {
  return (blocks ?? []).filter((b) => b.kind === "light" && b.item).map((b) => ({ item: b.item, name: (items ?? []).find((i) => i.id === b.item)?.name ?? b.name }));
}

export function nearestLight(lights, x, y, max = 30) {
  let best = null, bd = max;
  for (const l of lights) {
    const d = Math.hypot(l.x + 0.5 - x, l.y + 0.5 - y);
    if (d < bd) (bd = d), (best = l);
  }
  return best;
}

export const AT_SIDE = 1.0;

export const STATION_REACH = 2.4;

export function approachPoint(solid, tgt, from, prefer = null) {
  if (!solid?.[4]) return null;
  const cx = Math.floor(tgt.x), cy = Math.floor(tgt.y);
  if (prefer) {
    const i = (Math.floor(prefer.y) - cy + 1) * 3 + (Math.floor(prefer.x) - cx + 1);
    if (i >= 0 && i < 9 && i !== 4 && Math.abs(Math.floor(prefer.x) - cx) <= 1 && Math.abs(Math.floor(prefer.y) - cy) <= 1 && !solid[i]) return prefer;
  }
  let best = null, bd = Infinity;
  for (let i = 0; i < 9; i++) {
    if (i === 4 || solid[i]) continue;
    const x = cx + (i % 3) - 1 + 0.5, y = cy + Math.floor(i / 3) - 1 + 0.5;
    const diag = i % 2 === 0;
    if (diag && solid[i % 3 === 0 ? i + 1 : i - 1] && solid[i < 4 ? i + 3 : i - 3]) continue;
    const d = Math.hypot(x - from.x, y - from.y) + (diag ? 0.3 : 0);
    if (d < bd) (bd = d), (best = { x, y });
  }
  return best;
}

export function solidAround([x, y]) {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const sim = c?.sim;
  const s = c?.state;
  const area = c?.builtWorld?.areas?.[s?.areaId];
  if (!sim?.solidAt || !area) return null;
  const swim = (s.player.abilities || []).includes("swim");
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const tx = Math.floor(x) + dx, ty = Math.floor(y) + dy;
    const t = area.tiles && tx >= 0 && ty >= 0 && tx < area.w && ty < area.h ? area.tiles[ty * area.w + tx] : 1;
    out.push(t === 1 || t === 7 || t === 6 || t === 8 || (t === 5 && !swim) || !!sim.solidAt(tx + 0.5, ty + 0.5));
  }
  return out;
}
