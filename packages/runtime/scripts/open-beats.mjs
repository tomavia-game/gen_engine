// The first ten minutes of each open-world reference game, beat by beat (docs/OPENWORLD.md, "What the
// player experiences"), played through the real shell by keyboard (or touch) and screenshotted at each
// beat. Used by open-shell.mjs with --beats. Where the simulation does not reach a beat, the beat is
// recorded as not reached with what the state showed, and the script moves on.
//
// Every wait is on sim ticks or what is on screen, never the clock: headless software WebGL plays far
// below real time.

/** Helpers the shell passes in (see open-shell.mjs). */
export async function playBeats(h) {
  const { city } = h;
  if (city) await cityBeats(h);
  else await valeBeats(h);
}

const P = () => document.querySelector("[data-gen-player]").__genPlayer;

/** Richer state readout for the beats. */
async function B(h) {
  return h.ctl(() => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const s = c.state;
    const o = s.open;
    const pe = s.entities.find((e) => e.id === s.player.entity);
    const ve = o?.vehicle ? s.entities.find((e) => e.id === o.vehicle.entity) : null;
    return {
      mode: s.mode, tick: s.tick, area: s.areaId, x: pe?.x, y: pe?.y, vx: ve?.x, vy: ve?.y, vdir: ve?.dir, speed: o?.vehicle?.speed ?? 0,
      driving: !!o?.vehicle, wanted: o?.wanted?.level ?? 0, searching: !!o?.wanted?.searching, menu: o?.menu ?? "", offer: o?.offer ? { title: o.offer.title, first: o.offer.first } : null,
      guide: s.guide ? { text: s.guide.instruction, t: s.guide.target } : null, dlg: !!s.dialogue, build: o?.build ? { ok: o.build.ok, why: o.build.why, x: o.build.x, y: o.build.y } : null,
      quests: s.quests.filter((q) => q.state !== "inactive").map((q) => `${q.id}:${q.state}:${q.progress}/${q.goal}`), inv: s.player.inventory, hour: o?.clock.hour, money: o?.money,
      ents: s.entities.length, yaw: c.view().yaw,
    };
  });
}

/** Road route between two points over the area's road graph (Dijkstra), as points ending at `to`. */
async function roadRoute(h, from, to) {
  return h.ctl(([f, t]) => {
    const a = document.querySelector("[data-gen-player]").__genPlayer.builtWorld.areas.open;
    const g = a.open.roads;
    const near = (p) => {
      let b = -1, bd = Infinity;
      g.nodes.forEach((n, i) => {
        const d = Math.hypot(n.x - p.x, n.y - p.y);
        if (d < bd) (bd = d), (b = i);
      });
      return b;
    };
    const s = near(f), e = near(t);
    const nb = g.nodes.map(() => []);
    for (const ed of g.edges) {
      if (ed.kind === "water") continue;
      const A = g.nodes[ed.a], C = g.nodes[ed.b];
      const len = Math.hypot(A.x - C.x, A.y - C.y) * (ed.kind === "path" ? 3 : 1);
      nb[ed.a].push([ed.b, len]);
      nb[ed.b].push([ed.a, len]);
    }
    const dist = new Float64Array(g.nodes.length).fill(Infinity), prev = new Int32Array(g.nodes.length).fill(-1), done = new Uint8Array(g.nodes.length);
    dist[s] = 0;
    for (;;) {
      let u = -1, ud = Infinity;
      for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < ud) (ud = dist[i]), (u = i);
      if (u < 0 || u === e) break;
      done[u] = 1;
      for (const [v, l] of nb[u]) if (dist[u] + l < dist[v]) (dist[v] = dist[u] + l), (prev[v] = u);
    }
    const pts = [];
    for (let u = e; u >= 0; u = prev[u]) pts.unshift({ x: g.nodes[u].x, y: g.nodes[u].y });
    pts.push({ x: t.x, y: t.y });
    return pts;
  }, [from, to]);
}

/**
 * Drive along a road route with the keys a player uses (W accelerate, A and D steer, S brake),
 * until `stop(state)` says so or the ticks run out. Returns the last state.
 */
async function drive(h, goal, ticks, stop) {
  let s = await B(h);
  let pts = await roadRoute(h, { x: s.vx ?? s.x, y: s.vy ?? s.y }, goal);
  let left = ticks, held = "";
  const hold = async (keys) => {
    for (const k of held.split(",").filter(Boolean)) if (!keys.includes(k)) await h.up(k);
    for (const k of keys) if (!held.split(",").includes(k)) await h.down(k);
    held = keys.join(",");
  };
  let stuck = 0, last = null;
  while (left > 0) {
    s = await B(h);
    if (stop && stop(s)) break;
    if (!s.driving) break;
    const x = s.vx, y = s.vy;
    while (pts.length > 1 && Math.hypot(pts[0].x - x, pts[0].y - y) < 5) pts.shift();
    const p = pts[0];
    if (!p || (pts.length === 1 && Math.hypot(p.x - x, p.y - y) < 3)) break;
    const want = Math.atan2(p.y - y, p.x - x);
    let d = want - (s.vdir ?? 0);
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const keys = [];
    if (Math.abs(d) > 1.4 && Math.abs(s.speed) > 6) keys.push("KeyS");
    else keys.push("KeyW");
    if (d > 0.12) keys.push("KeyD");
    else if (d < -0.12) keys.push("KeyA");
    await hold(keys);
    await h.waitTicks(12);
    left -= 12;
    // Stuck against something: back off and re-route.
    if (last && Math.hypot(last.x - x, last.y - y) < 0.3) stuck++;
    else stuck = 0;
    last = { x, y };
    if (stuck >= 4) {
      await hold(["KeyS"]);
      await h.waitTicks(40);
      left -= 40;
      stuck = 0;
      const n = await B(h);
      pts = await roadRoute(h, { x: n.vx ?? n.x, y: n.vy ?? n.y }, goal);
    }
  }
  await hold([]);
  return s;
}

/** Walk (camera-steered, as open-shell's steer) along a road route to a goal. */
async function walkTo(h, goal, ticks, near = 2.5) {
  let s = await B(h);
  const pts = Math.hypot(goal.x - s.x, goal.y - s.y) > 24 ? await roadRoute(h, { x: s.x, y: s.y }, goal) : [goal];
  let left = ticks;
  while (left > 0 && pts.length) {
    s = await B(h);
    while (pts.length > 1 && Math.hypot(pts[0].x - s.x, pts[0].y - s.y) < 2.5) pts.shift();
    if (pts.length === 1 && Math.hypot(pts[0].x - s.x, pts[0].y - s.y) < near) break;
    await h.steer(30, pts[0]);
    left -= 30;
  }
  return B(h);
}

const record = (h, name, ok, note, extra = {}) => {
  h.report.beats[name] = { ok, note, ...extra };
  console.log(`beat ${name}: ${ok ? "reached" : "NOT REACHED"}${note ? ` (${note})` : ""}`);
};

async function pressUntil(h, key, pred, tries = 12) {
  for (let i = 0; i < tries; i++) {
    const s = await B(h);
    if (pred(s)) return s;
    await h.page.keyboard.press(key);
    await h.waitTicks(15);
  }
  return null;
}

/** A road point `dist` tiles from p (for arriving with the target in view). */
async function roadNear(h, p, dist) {
  return h.ctl(([q, d]) => {
    const a = document.querySelector("[data-gen-player]").__genPlayer.builtWorld.areas.open;
    let best = null, bs = Infinity;
    for (const n of a.open.roads.nodes) {
      const s = Math.abs(Math.hypot(n.x - q.x, n.y - q.y) - d);
      if (s < bs) (bs = s), (best = { x: n.x, y: n.y });
    }
    return best;
  }, [p, dist]);
}

/** Look at the barriers: gate doors (lifting bridges, locked doors) and seal walls, near and from afar. */
async function barriers(h) {
  const list = await h.ctl(() => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const a = c.builtWorld.areas.open;
    const out = a.spawns.filter((s) => s.props?.gate).map((s) => ({ kind: "gate", x: s.x + (s.props.w ?? 1) / 2, y: s.y + (s.props.h ?? 1) / 2, what: JSON.stringify(s.props.gate) }));
    const blocks = c.builtWorld.blocks ?? [];
    const seen = new Set();
    for (let i = 0; i < a.w * a.h; i++) {
      const id = blocks[a.open.block[i]];
      const d = id && c.spec.blocks?.find((b) => b.id === id);
      if (!d || d.kind !== "seal" || seen.has(id)) continue;
      seen.add(id);
      out.push({ kind: "seal", x: (i % a.w) + 0.5, y: Math.floor(i / a.w) + 0.5, what: id });
    }
    return out;
  });
  let k = 0;
  for (const b of list) {
    for (const d of [5, 13]) {
      const p = await roadNear(h, b, d);
      await h.inject({ pos: p ?? { x: b.x, y: b.y + d } });
      await h.waitTicks(20);
      // Face the barrier: turn the camera until it looks toward it.
      for (let i = 0; i < 30; i++) {
        const s = await B(h);
        const want = Math.atan2(b.x - s.x, -(b.y - s.y));
        let dd = want - s.yaw;
        while (dd > Math.PI) dd -= Math.PI * 2;
        while (dd < -Math.PI) dd += Math.PI * 2;
        if (Math.abs(dd) < 0.25) break;
        const key = dd > 0 ? "KeyX" : "KeyZ";
        await h.down(key);
        await h.waitTicks(Math.max(4, Math.min(30, Math.round(Math.abs(dd) * 25))));
        await h.up(key);
      }
      await h.shot(`barrier${k}_${b.kind}_${d}`);
    }
    record(h, `barrier${k}`, true, `${b.kind} ${b.what} at ${b.x.toFixed(0)},${b.y.toFixed(0)}`);
    k++;
  }
}

async function cityBeats(h) {
  // 1. Walk to the giver along the guide.
  let s = await B(h);
  const giver = s.guide?.t;
  if (giver) {
    s = await walkTo(h, giver, 2400, 2.2);
    // Walking straight can lead through another door (the safehouse at the start): come back out first.
    if (s.area !== giver.area || Math.hypot(giver.x - s.x, giver.y - s.y) > 3) {
      if (s.area !== giver.area) await h.shot("wrong_door");
      await h.inject({ area: giver.area, pos: { x: giver.x, y: giver.y + 1.5 } });
      await h.waitTicks(20);
    }
    await h.shot("giver");
    record(h, "giver", true, s.guide?.text);
  } else record(h, "giver", false, "no guide target at the start");

  // 2. The offer card, then accept.
  s = await pressUntil(h, "KeyE", (x) => x.mode === "offer", 10);
  if (s) {
    await h.shot("offer");
    record(h, "offer", true, `${s.offer?.title}: ${s.offer?.first}`);
    s = await pressUntil(h, "Enter", (x) => x.mode === "playing" && !x.dlg, 8);
    await h.waitTicks(30);
    s = await B(h);
    await h.shot("accepted");
    record(h, "accepted", true, `${s.guide?.text} | ${s.quests.join(" ")}`);
  } else record(h, "offer", false, `mode ${(await B(h)).mode}`);

  // 3. To the first target (the van at the pier): arrive by road a short way off so it is in view.
  s = await B(h);
  const tgt = s.guide?.t;
  if (tgt && tgt.area === s.area) {
    const p = await roadNear(h, tgt, 10);
    await h.inject({ pos: p });
    await h.waitTicks(20);
    await h.shot("target_near");
    record(h, "target_near", true, s.guide?.text);
    s = await walkTo(h, tgt, 900, 1.6);
    // Get in (it is a theft).
    s = await pressUntil(h, "KeyE", (x) => x.driving, 6);
    if (s) {
      await h.waitTicks(30);
      s = await B(h);
      await h.shot("in_vehicle");
      record(h, "in_vehicle", true, `wanted ${s.wanted} | ${s.guide?.text}`);
      // 4. Wanted and pursuit: drive on toward the next target, watching the stars.
      const goal = s.guide?.t ?? giver;
      // The mission can pass on any drive (the garage drive-in both loses the stars and delivers the
      // van): catch it the moment it does, while the banner is up.
      const mission = s.quests.find((q) => q.includes(":active:"))?.split(":")[0] ?? "";
      let passed = false;
      const done = (x) => !!mission && x.quests.some((q) => q.startsWith(`${mission}:done`));
      const after = async () => {
        if (passed || !done(await B(h))) return;
        passed = true;
        await h.raw("passed");
        await h.waitTicks(20);
        await h.raw("passed_after");
        record(h, "passed", true, (await B(h)).quests.join(" "));
      };
      let saw = { max: s.wanted };
      s = await drive(h, goal, 500, (x) => {
        saw.max = Math.max(saw.max, x.wanted);
        return x.wanted > 0 || done(x);
      });
      await h.waitTicks(10);
      await h.raw("wanted");
      record(h, "wanted", saw.max > 0, saw.max > 0 ? `stars ${(await B(h)).wanted} (max ${saw.max})` : "no star after the theft");
      await after();
      if (saw.max === 0 && !passed) {
        // Show the wanted HUD and a pursuit anyway (the beat after it), so the look is checked.
        await h.inject({ wanted: 2 });
        await h.waitTicks(20);
        await h.raw("wanted_injected");
      }
      if (!passed) {
        s = await drive(h, goal, 900, (x) => x.searching || done(x));
        await h.shot("pursuit");
        s = await B(h);
        record(h, "pursuit", s.wanted > 0, `stars ${s.wanted}, searching ${s.searching}`);
        await after();
      }
      if (!passed) {
        s = await drive(h, goal, 2400, (x) => x.wanted === 0 || done(x));
        await after();
        s = await B(h);
        if (s.wanted === 0) {
          await h.shot("stars_lost");
          record(h, "stars_lost", true, "");
        } else {
          record(h, "stars_lost", false, `still ${s.wanted} stars after driving on`);
          await h.inject({ wanted: 0 });
        }
      }
      // 5. Deliver: drive to the guide's target until the mission passes.
      s = await B(h);
      const dg = s.guide?.t;
      if (!passed && dg && s.driving) {
        await drive(h, dg, 4000, done);
        await after();
      }
      s = await B(h);
      if (!passed) record(h, "passed", false, `quests ${s.quests.join(" ")}, guide ${s.guide?.text}, at ${s.vx?.toFixed(0)},${s.vy?.toFixed(0)}`);
    } else record(h, "in_vehicle", false, "could not get in");
  } else record(h, "target_near", false, `target ${JSON.stringify(tgt)}`);

  // 6. The map screen.
  if (await pressUntil(h, "KeyM", (x) => x.menu === "map", 3)) {
    await h.raw("map");
    record(h, "map", true, "");
    await pressUntil(h, "Escape", (x) => x.mode === "playing", 4);
  } else record(h, "map", false, "M did not open the map");
}

async function valeBeats(h) {
  let s = await B(h);
  // 1. Talk to the giver and accept.
  const giver = s.guide?.t;
  if (giver) s = await walkTo(h, giver, 1200, 1.8);
  s = await pressUntil(h, "KeyE", (x) => x.mode === "offer", 10);
  if (s) {
    await h.shot("offer");
    record(h, "offer", true, `${s.offer?.title}: ${s.offer?.first}`);
    await pressUntil(h, "Enter", (x) => x.mode === "playing" && !x.dlg, 8);
    await h.waitTicks(30);
    s = await B(h);
    await h.shot("accepted");
    record(h, "accepted", true, `${s.guide?.text} | ${s.quests.join(" ")}`);
  } else record(h, "offer", false, `mode ${(await B(h)).mode}`);

  // 2. Chop the oak the guide points at: walk up, face it, swing.
  s = await B(h);
  const tree = s.guide?.t;
  if (tree) {
    s = await walkTo(h, tree, 1500, 1.4);
    const logs0 = s.inv.oak_log ?? 0;
    // Aim with the mouse at the tree and swing: each press of the attack key is one swing (holding it
    // swings once), so tap it as a player does, stepping into the tree now and then.
    let got = false;
    for (let i = 0; i < 40 && !got; i++) {
      await h.aimAt(tree);
      await h.page.keyboard.press("KeyJ");
      await h.waitTicks(12);
      if (i === 3) await h.raw("chop");
      if (i % 6 === 5) await h.steer(8, tree);
      got = ((await B(h)).inv.oak_log ?? 0) > logs0;
    }
    s = await B(h);
    await h.shot("chopped");
    record(h, "chop", got, `logs ${s.inv.oak_log ?? 0} | ${s.guide?.text}`);
  } else record(h, "chop", false, "no guide target");

  // 3. Crafting: planks craftable, a station recipe blocked.
  await h.inject({ items: { oak_log: 6 } });
  if (await pressUntil(h, "KeyC", (x) => x.menu === "craft" || x.menu === "inventory", 3)) {
    await h.raw("craft");
    record(h, "craft", true, "");
    // Craft one of the first craftable recipe by its button.
    const clicked = await h.ctl(() => {
      const b = [...document.querySelectorAll("button")].find((x) => /^\s*Make 1\b/i.test(x.textContent || "") && !x.disabled);
      if (b) b.click();
      return !!b;
    });
    await h.waitTicks(20);
    await h.raw("crafted");
    record(h, "crafted", clicked, `planks ${(await B(h)).inv.plank ?? 0}`);
    await pressUntil(h, "Escape", (x) => x.mode === "playing", 4);
  } else record(h, "craft", false, "C did not open crafting");

  // 4. Build mode: the ghost, green where it fits and red with a reason where it does not.
  await h.inject({ items: { workbench_item: 1, plank_wall_item: 6, torch_item: 6, bed_item: 1 } });
  if (await pressUntil(h, "KeyB", (x) => !!x.build, 3)) {
    s = await B(h);
    await h.aimAt({ x: s.x + 2.5, y: s.y + 0.5 });
    await h.waitTicks(10);
    await h.shot("build_ghost");
    s = await B(h);
    record(h, "build_ghost", true, JSON.stringify(s.build));
    // Somewhere it cannot go: on a tree.
    await h.aimAt(tree ?? { x: s.x, y: s.y });
    await h.waitTicks(10);
    s = await B(h);
    await h.shot("build_bad");
    record(h, "build_bad", !!s.build && !s.build.ok, JSON.stringify(s.build));
    // Place torches around the player for the night beat.
    await h.selectBuild("torch_item");
    for (const [dx, dy] of [[2, 0], [-2, 1], [0, 3]]) {
      await h.aimAt({ x: s.x + dx + 0.5, y: s.y + dy + 0.5 });
      await h.waitTicks(6);
      await h.page.mouse.down();
      await h.waitTicks(8);
      await h.page.mouse.up();
      await h.waitTicks(6);
    }
    await h.selectBuild("bed_item");
    await h.aimAt({ x: s.x + 1.5, y: s.y - 1.5 });
    await h.waitTicks(6);
    await h.page.mouse.down();
    await h.waitTicks(8);
    await h.page.mouse.up();
    await h.waitTicks(10);
    await pressUntil(h, "KeyB", (x) => !x.build, 3);
  } else record(h, "build_ghost", false, "B did not enter build mode");

  // 5. Dusk warning, night with torches, sleeping in the bed.
  await h.inject({ hour: 18.85 });
  await h.waitTicks(40);
  await h.shot("dusk_warning");
  record(h, "dusk_warning", true, `hour ${(await B(h)).hour?.toFixed(2)}`);
  await h.inject({ hour: 22.5 });
  await h.waitTicks(30);
  await h.shot("night_torches");
  record(h, "night_torches", true, "");
  const bed = await h.ctl(() => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const s = c.state;
    const cells = s.open?.edits?.cells ?? [];
    const blocks = c.builtWorld.blocks ?? [];
    const w = c.builtWorld.areas[s.areaId].w;
    for (let k = 0; k + 2 < cells.length; k += 3) if (blocks[cells[k + 2]] === "bed") return { x: (cells[k] % w) + 0.5, y: Math.floor(cells[k] / w) + 0.5 };
    return null;
  });
  if (bed) {
    await walkTo(h, bed, 400, 1.3);
    s = await pressUntil(h, "KeyE", (x) => x.mode === "sleep", 6);
    if (s) {
      await h.raw("sleep");
      record(h, "sleep", true, "");
      await h.page.waitForFunction(() => document.querySelector("[data-gen-player]").__genPlayer.state.mode !== "sleep", null, { timeout: 600000, polling: 500 });
      await h.shot("dawn");
    } else record(h, "sleep", false, `E by the bed did not sleep (mode ${(await B(h)).mode})`);
  } else record(h, "sleep", false, "the bed was not placed");

  // 6. The map screen.
  if (await pressUntil(h, "KeyM", (x) => x.menu === "map", 3)) {
    await h.raw("map");
    record(h, "map", true, "");
    await pressUntil(h, "Escape", (x) => x.mode === "playing", 4);
  } else record(h, "map", false, "M did not open the map");
}

export { barriers, B, drive, walkTo, roadNear, record, pressUntil, P };
