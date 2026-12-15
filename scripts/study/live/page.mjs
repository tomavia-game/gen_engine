// Page-side functions for play-live.mjs. Each runs inside the live play page through
// page.evaluate or addInitScript, so each must be self-contained (no closures over Node values).
// They read the player the web app mounts: `[data-gen-player].__genPlayer` is the runtime's
// PlayerController (state, sim, builtWorld, spec, renderer, view(), project(), kind).

/**
 * Init script: put the creator's edit token where the play page looks for it (apps/web/lib/creator.ts,
 * `gen.games.v1` maps game id to token), set the player's remembered renderer and camera choices, and tap
 * the sim's events: the controller drains them every frame, so a wrapper keeps a copy for the script.
 */
export function initScript(o) {
  try {
    if (o.gameId && o.token) {
      const games = JSON.parse(localStorage.getItem("gen.games.v1") || "{}");
      games[o.gameId] = o.token;
      localStorage.setItem("gen.games.v1", JSON.stringify(games));
    }
    if (o.renderer) localStorage.setItem("gx.renderer", o.renderer);
  } catch {
    /* storage blocked: the page says the game is private, and the run records it */
  }
  // The camera choice is remembered per game (runtime/src/player/camera.ts); answer every game's key.
  if (o.camera) {
    const g = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) {
      return String(k).startsWith("gx.camera:") ? o.camera : g.call(this, k);
    };
  }
  // Events too frequent to log one by one are counted instead.
  const NOISY = new Set(["move_fx", "shake", "hitstop", "flash", "attack", "shoot", "tell", "spawn", "hit", "blocked", "ambience", "crash", "block", "weapon", "say", "save", "clock_tick"]);
  const st = (window.__study = { events: [], counts: {}, taps: 0, fps: 0, frames: 0, fight: !!o.fight });
  // Frames per second of the page (the renderer draws once per animation frame).
  let frames = 0, since = performance.now();
  const count = (t) => {
    frames++;
    st.frames++; // every frame drawn since the page opened: the --play-size clock (live/size.mjs)
    if (t - since >= 2000) {
      st.fps = +((frames * 1000) / (t - since)).toFixed(1);
      frames = 0;
      since = t;
    }
    requestAnimationFrame(count);
  };
  requestAnimationFrame(count);
  setInterval(() => {
    const c = document.querySelector("[data-gen-player]")?.__genPlayer;
    const sim = c?.sim;
    if (!sim || sim.__studyTap) return;
    const orig = sim.drainEvents.bind(sim);
    // The wreck scenario's blast hold (live/wreck.mjs): armed with a vehicle id (st.wreckArm), the tick its
    // destruct event says "wreck" freezes the sim right there (st.hold): the player's frame loop is held
    // (switching) and further steps of the loop's batch do nothing, so the script finds the sim at the blast
    // tick however late it looks, and steps on from there itself with __realStep.
    const realStep = sim.step.bind(sim);
    sim.__realStep = realStep;
    sim.step = (f) => (st.hold ? undefined : realStep(f));
    sim.drainEvents = () => {
      const ev = orig();
      for (const e of ev) {
        st.counts[e.t] = (st.counts[e.t] || 0) + 1;
        if (e.t === "destruct" && e.stage === "wreck" && st.wreckArm && !st.hold && (st.wreckArm.id < 0 || e.id === st.wreckArm.id)) {
          st.hold = { tick: sim.state.tick, id: e.id, ref: e.ref, x: e.x, y: e.y, dir: e.dir, cause: e.cause };
          c.switching = true;
        }
        // The game ended: from this moment no key or click of the script reaches the page, so nothing can
        // land on the end card's focused "Play again" (the run records the card and stops).
        if (e.t === "end" && !st.ended) {
          st.ended = { tick: sim.state.tick, result: e.result, text: e.text, title: e.title ?? "" };
          const stop = (x) => {
            if (!x.isTrusted) return;
            x.stopImmediatePropagation();
            x.preventDefault();
          };
          for (const type of ["keydown", "keyup", "keypress", "mousedown", "mouseup", "click", "pointerdown", "pointerup"]) window.addEventListener(type, stop, true);
        }
        // Fight log: who was attacking when the player was hurt (the sim's hurt event carries no source).
        let extra = null;
        if (e.t === "player_hurt" && st.fight) {
          try {
            const vs = c.state, pl = vs?.entities?.find((x) => x.id === vs.player.entity);
            extra = { hpAfter: vs?.player?.hp, bossHp: vs?.boss ? `${vs.boss.hp}/${vs.boss.maxHp}` : undefined };
            extra.near = (vs?.entities ?? []).filter((x) => x.hp > 0 && pl && x.id !== pl.id && (x.kind === "boss" || x.kind === "enemy" || x.kind === "projectile" || x.kind === "zone") && Math.hypot(x.x - pl.x, x.y - pl.y) < 6)
              .sort((x, y) => Math.hypot(x.x - pl.x, x.y - pl.y) - Math.hypot(y.x - pl.x, y.y - pl.y)).slice(0, 4)
              .map((x) => ({ ref: x.ref, kind: x.kind, d: Math.round(Math.hypot(x.x - pl.x, x.y - pl.y) * 100) / 100, anim: x.anim, animT: x.animT, tels: (x.telegraphs ?? []).map((t) => t.kind ?? t.shape ?? "tel") }));
          } catch (err) { extra = { nearErr: String(err).slice(0, 80) }; }
        }
        const foeAct = (e.t === "tell" || e.t === "attack" || e.t === "shoot") && e.id !== c.state?.player?.entity;
        if (NOISY.has(e.t) && !(e.t === "hit" && e.killed) && !(foeAct && st.fight)) continue;
        if (st.events.length < 5000) st.events.push({ tick: sim.state.tick, ...e, ...(extra ?? {}) });
      }
      return ev;
    };
    sim.__studyTap = true;
    st.taps++;
  }, 100);
}

/** Everything the script reads from the live state at one moment, in plain JSON. */
export function snapshot() {
  const el = document.querySelector("[data-gen-player]");
  const c = el?.__genPlayer;
  const s = c?.state;
  if (!s) return null;
  const pe = s.entities.find((e) => e.id === s.player.entity);
  const o = s.open;
  const v = c.view ? c.view() : { yaw: 0 };
  const veh = o?.vehicle ? s.entities.find((e) => e.id === o.vehicle.entity) : null;
  const area = c.builtWorld?.areas?.[s.areaId];
  const near = [];
  if (pe) {
    for (const e of s.entities) {
      if (e.id === pe.id || e.hp <= 0) continue;
      if (e.kind !== "enemy" && e.kind !== "boss" && e.kind !== "npc" && e.kind !== "vehicle" && e.kind !== "creature" && e.kind !== "pickup" && e.kind !== "object") continue;
      const d = Math.hypot(e.x - pe.x, e.y - pe.y);
      // In sight: nothing solid on the straight line between (a foe behind a wall is not one to fight).
      let los = true;
      if (d < 14 && c.sim?.solidAt) {
        const n = Math.ceil(d / 0.3);
        const top = c.spec.meta.view !== "side";
        const py = top ? pe.y : pe.y - pe.h / 2, ey = top ? e.y : e.y - e.h / 2;
        for (let k = 1; k < n && los; k++) if (c.sim.solidAt(pe.x + ((e.x - pe.x) * k) / n, py + ((ey - py) * k) / n)) los = false;
      }
      if (d < 14) near.push({ w: e.w, h: e.h, los, id: e.id, kind: e.kind, ref: e.ref, x: +e.x.toFixed(2), y: +e.y.toFixed(2), d: +d.toFixed(2), hp: e.hp, flags: e.flags, tel: e.telegraphs?.length || 0, tels: (e.telegraphs || []).map((t) => ({ shape: t.shape, x: t.x, y: t.y, r: t.r, w: t.w, dir: t.dir, t: t.t })) });
    }
    near.sort((a, b) => a.d - b.d);
  }
  const r = c.renderer;
  return {
    mode: s.mode, tick: s.tick, area: s.areaId, room: s.roomId, view: c.spec.meta.view, open: !!o, family: c.spec.open?.family ?? "",
    kind: c.kind, paused: !!c.paused, cam: v.mode ?? "", yaw: v.yaw ?? 0,
    areaW: area?.w ?? 0, areaH: area?.h ?? 0,
    x: pe?.x, y: pe?.y, z: pe?.z ?? 0, vx: pe?.vx ?? 0, vy: pe?.vy ?? 0, facing: pe?.facing ?? 1, anim: pe?.anim ?? "", pw: pe?.w ?? 1, ph: pe?.h ?? 1,
    hp: s.player.hp, maxHp: s.player.maxHp, level: s.player.level, abilities: s.player.abilities, inv: s.player.inventory,
    weapons: s.player.weapons,
    guide: s.guide ? { text: s.guide.instruction, why: s.guide.reason, how: s.guide.how ?? "", t: s.guide.target, progress: s.guide.progress ?? null } : null,
    quests: s.quests.filter((q) => q.state !== "inactive").map((q) => ({ id: q.id, title: q.title, state: q.state, stage: q.stage, progress: q.progress, goal: q.goal, main: q.main, kind: q.kind ?? "", instruction: q.instruction, t: q.target, timeLeft: q.timeLeft ?? -1, steps: c.spec.quests?.find((x) => x.id === q.id)?.stages?.length ?? 0 })),
    dialogue: s.dialogue ? { id: s.dialogue.id, name: s.dialogue.name, text: s.dialogue.text, choices: s.dialogue.choices } : null,
    draft: s.draft, shop: s.shop, boss: s.boss, wave: s.wave, timeLeft: s.timeLeft, deathText: s.deathText ?? "", stats: s.stats,
    near: near.slice(0, 12),
    // Vehicles and mounts within reach of a walk (live/travel.mjs pickRide), with their kind.
    rides: o && pe ? s.entities.filter((e) => e.kind === "vehicle" && e.id !== o.vehicle?.entity && Math.hypot(e.x - pe.x, e.y - pe.y) < 32)
      .map((e) => ({ id: e.id, kind: "vehicle", ref: e.ref, vk: c.spec.vehicles?.find((v) => v.id === e.ref)?.kind ?? "", x: +e.x.toFixed(2), y: +e.y.toFixed(2), d: +Math.hypot(e.x - pe.x, e.y - pe.y).toFixed(2), hp: e.hp, flags: e.flags })) : [],
    // Foes keeping a shut room shut (SimState.sealFoes) and the wave's foes, wherever they are.
    seal: (s.sealFoes || s.wave?.ids || []).map((id) => s.entities.find((e) => e.id === id)).filter((e) => e && e.hp > 0)
      .map((e) => ({ id: e.id, kind: e.kind, ref: e.ref, x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: e.z ?? 0, hp: e.hp, d: pe ? +Math.hypot(e.x - pe.x, e.y - pe.y).toFixed(2) : 99 })),
    sealed: !!s.sealFoes?.length,
    // The player's main weapon: whether it fires by itself, and its reach in tiles (tuning.ts MELEE_REACH, RANGED_RANGE).
    wpn: (() => {
      const w = (c.spec.weapons || []).find((x) => x.id === s.player.weapons.primary);
      const t5 = (t, v) => t[Math.max(1, Math.min(5, Math.round(v || 3))) - 1];
      const kind = w?.kind ?? "";
      const ranged = /ranged|auto_shot|thrown|bomb/.test(kind);
      return { id: w?.id ?? "", kind, auto: c.spec.player.aim === "auto" || /auto_shot|orbit|aura/.test(kind), ranged, reach: ranged ? t5([6, 8, 10, 13, 16], w?.range) : t5([1.0, 1.3, 1.6, 2.0, 2.5], w?.range), aim: c.spec.player.aim };
    })(),
    second: (() => {
      const ids = [s.player.weapons.secondary, s.player.weapons.special].filter(Boolean);
      return ids.map((id) => (c.spec.weapons || []).find((x) => x.id === id)).filter((w) => w && /ranged|auto_shot|thrown|bomb|beam/.test(w.kind)).map((w) => w.id === s.player.weapons.secondary ? "KeyK" : "KeyL");
    })(),
    o: o ? {
      region: o.region, search: o.wanted?.search ?? null, hour: o.clock.hour, phase: o.clock.phase, day: o.clock.day, wanted: o.wanted?.level ?? 0, searching: !!o.wanted?.searching,
      vehicle: o.vehicle ? { entity: o.vehicle.entity, ref: o.vehicle.ref, name: o.vehicle.name, kind: o.vehicle.kind, speed: o.vehicle.speed ?? 0, maxSpeed: o.vehicle.maxSpeed ?? 10, hp: o.vehicle.hp, maxHp: o.vehicle.maxHp } : null,
      vx: veh?.x, vy: veh?.y, vdir: veh?.dir ?? 0,
      menu: o.menu ?? "", offer: o.offer ? { quest: o.offer.quest, title: o.offer.title, first: o.offer.first } : null, failed: o.failed,
      money: o.money, act: o.act ? { n: o.act.n, title: o.act.title } : null, tutorial: o.tutorial ? { about: o.tutorial.about, text: o.tutorial.text } : null,
      build: o.build ? { ok: o.build.ok, why: o.build.why, item: o.build.item, x: o.build.x, y: o.build.y } : null, nearby: o.nearby ?? null, needs: o.needs ?? null, job: o.job ?? null,
      call: o.call ? { name: o.call.name, text: o.call.text } : null, waypoint: o.waypoint,
    } : null,
    fallback: !!document.querySelector("[data-gen-fallback]"), fps: window.__study?.fps ?? 0,
    info: r?.info ? { calls: r.info.calls, tris: r.info.triangles, texMB: r.info.texMB } : null,
  };
}

/** Drain what the event tap collected since the last call. */
export function drainTap() {
  const st = window.__study;
  if (!st) return { events: [], counts: {} };
  const events = st.events.splice(0);
  return { events, counts: { ...st.counts }, taps: st.taps };
}

/**
 * The HUD problems a person would see, read from the DOM: boxes that overlap, text that runs out of its
 * box, elements partly off screen, empty cards and buttons, images that did not load and text that looks
 * like a placeholder or a raw id. Returns findings with a key for deduplication.
 */
export function domCheck(ids) {
  const out = [];
  const W = innerWidth, H = innerHeight;
  const idSet = new Set(ids || []);
  const faded = (e) => {
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (Number(cs.opacity) < 0.05 || cs.visibility === "hidden" || cs.display === "none") return true;
    }
    return false;
  };
  const desc = (e) => {
    const cls = typeof e.className === "string" ? e.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join(".") : "";
    const label = e.getAttribute("aria-label");
    const text = (e.innerText || e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
    return `${e.tagName.toLowerCase()}${cls ? "." + cls : ""}${label ? `[${label}]` : ""}${text ? ` "${text}"` : ""}`;
  };
  const rect = (r) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  const root = document.querySelector(".gx-ui") || document.body;
  const all = [...root.querySelectorAll("*")];
  const visible = [];
  for (const e of all) {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (e.closest("svg") && e.tagName.toLowerCase() !== "svg") continue;
    visible.push({ e, r });
  }
  const vis = new Map();
  const isVis = (e) => {
    if (!vis.has(e)) vis.set(e, !faded(e));
    return vis.get(e);
  };
  // Widgets: positioned HUD elements (absolute or fixed), each with the boxes it paints itself (its own
  // background, border, text or image, and those of its descendants). Two widgets overlap when boxes they
  // paint overlap, so a transparent column holding cards does not count as a box. While a screen or
  // modal covers most of the view (the map, a card, the pause menu), only what is inside it counts:
  // the HUD under a modal is covered on purpose. The waypoint pins move with the world; one over a
  // HUD panel is reported separately ("marker").
  const alphaOf = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return 0;
    const p = m[1].split(",").map((x) => parseFloat(x));
    return p.length > 3 ? p[3] : 1;
  };
  const paintsSelf = (e, cs) => alphaOf(cs.backgroundColor) > 0.12 || cs.backgroundImage !== "none" || (parseFloat(cs.borderTopWidth) > 0 && alphaOf(cs.borderTopColor) > 0.2) || /^(IMG|CANVAS|svg)$/.test(e.tagName) || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  let scope = null;
  for (const { e, r } of visible) {
    if (r.width * r.height < W * H * 0.45 || !isVis(e)) continue;
    const cs = getComputedStyle(e);
    if ((cs.position === "absolute" || cs.position === "fixed") && (alphaOf(cs.backgroundColor) >= 0.45 || /gx-(screen|modal|map|ow-full)/.test(String(e.className)))) scope = e;
  }
  // An open screen of the HUD (title, cards, the pause menu, the map): its overlay holds a card.
  for (const e of document.querySelectorAll(".gx-ui .gx-screen, .gx-ui .gx-modal")) {
    const r = e.getBoundingClientRect();
    if (r.width > 40 && r.height > 40 && isVis(e)) scope = e.closest(".gx-screen") ?? e;
  }
  const widgets = [];
  for (const { e, r } of visible) {
    const cs = getComputedStyle(e);
    if (cs.position !== "absolute" && cs.position !== "fixed") continue;
    if (r.width * r.height > W * H * 0.45 || !isVis(e)) continue;
    if (scope && !scope.contains(e)) continue;
    const marker = !!e.closest(".gx-wp");
    if (!marker && e.closest("[class*='gx-wp-'], .gx-dmg, [class*='float']")) continue;
    if (marker && e.closest(".gx-wp") !== e) continue;
    const parts = [];
    for (const d of [e, ...e.querySelectorAll("*")]) {
      if (parts.length >= 40) break;
      const dr = d === e ? r : d.getBoundingClientRect();
      if (dr.width < 3 || dr.height < 3) continue;
      if (d !== e && d.closest("svg") && d.tagName.toLowerCase() !== "svg") continue;
      if (paintsSelf(d, d === e ? cs : getComputedStyle(d))) parts.push(dr);
    }
    if (parts.length) widgets.push({ e, r, parts, marker });
  }
  const boxes = widgets;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      if (a.marker && b.marker) continue;
      if (a.e.parentElement === b.e.parentElement) continue;
      // Layers of one widget (a bar's fill over its trail, a label on the minimap's rim): their nearest
      // common ancestor is hardly bigger than the two together.
      let lca = a.e.parentElement;
      while (lca && !lca.contains(b.e)) lca = lca.parentElement;
      if (lca && lca !== document.body) {
        const lr = lca.getBoundingClientRect();
        const ux = Math.max(a.r.right, b.r.right) - Math.min(a.r.left, b.r.left), uy = Math.max(a.r.bottom, b.r.bottom) - Math.min(a.r.top, b.r.top);
        if (lr.width * lr.height <= ux * uy * 1.6) continue;
      }
      let hit = null;
      for (const pa of a.parts) {
        for (const pb of b.parts) {
          const w = Math.min(pa.right, pb.right) - Math.max(pa.left, pb.left);
          const h = Math.min(pa.bottom, pb.bottom) - Math.max(pa.top, pb.top);
          if (w <= 4 || h <= 4) continue;
          const small = Math.min(pa.width * pa.height, pb.width * pb.height);
          if (w * h < 120 || w * h < small * 0.2) continue;
          if (!hit || w * h > hit.w * hit.h) hit = { w, h, pa, pb };
        }
      }
      if (!hit) continue;
      const kind = a.marker || b.marker ? "marker" : "overlap";
      out.push({ kind, key: `${kind}|${desc(a.e).slice(0, 40)}|${desc(b.e).slice(0, 40)}`, what: `${desc(a.e)} overlaps ${desc(b.e)} by ${Math.round(hit.w)}x${Math.round(hit.h)}`, rect: rect(hit.pa), rect2: rect(hit.pb) });
    }
    const r = boxes[i].r;
    if (boxes[i].marker) continue;
    if (r.left < -2 || r.top < -2 || r.right > W + 2 || r.bottom > H + 2) {
      out.push({ kind: "offscreen", key: `off|${desc(boxes[i].e).slice(0, 50)}`, what: `${desc(boxes[i].e)} is partly off screen`, rect: rect(r) });
    }
  }
  for (const { e, r } of visible) {
    const tag = e.tagName.toLowerCase();
    // Text that runs out of its box: an element holding text directly whose content is wider or taller than it.
    const ownText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (ownText && isVis(e)) {
      const cs = getComputedStyle(e);
      const scrolls = /(auto|scroll)/.test(cs.overflowX + cs.overflowY);
      if (!scrolls && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + Math.max(4, e.clientHeight * 0.2)) && e.clientWidth > 0 && cs.display !== "inline") {
        const ell = cs.textOverflow === "ellipsis" || (cs.webkitLineClamp && cs.webkitLineClamp !== "none");
        out.push({ kind: ell ? "truncated" : "overflow", key: `${ell ? "trunc" : "ovf"}|${desc(e).slice(0, 70)}`, what: `${desc(e)} ${ell ? "is cut short with an ellipsis" : "runs out of its box"} (${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight})`, rect: rect(r) });
      }
    }
    if ((tag === "button" || /(^|\s)gx-(btn|card|panel|chip|tbtn)\b/.test(typeof e.className === "string" ? e.className : "")) && isVis(e)) {
      const text = (e.innerText || "").trim();
      const cs = getComputedStyle(e);
      if (!text && !e.querySelector("img,svg,canvas") && cs.backgroundImage === "none" && !e.getAttribute("aria-label") && r.width > 10 && r.height > 10) {
        out.push({ kind: "empty", key: `empty|${desc(e)}`, what: `${desc(e)} is a visible box with nothing in it`, rect: rect(r) });
      }
    }
  }
  // HUD drawn over an open screen (z-order): sample points of each HUD widget outside the screen that
  // lie on the screen's cards; where the topmost element there belongs to the widget, it covers the card.
  // elementsFromPoint skips elements that take no pointer events, so for this moment every element does.
  if (scope) {
    const cards = [...scope.querySelectorAll(".gx-modal, .gx-panel, .gx-dlg-box, button")].filter((e) => isVis(e)).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 20 && r.height > 20);
    if (!cards.length) cards.push(scope.getBoundingClientRect());
    const outside = [];
    for (const { e, r } of visible) {
      const cs = getComputedStyle(e);
      if ((cs.position !== "absolute" && cs.position !== "fixed") || scope.contains(e) || e.contains(scope) || !isVis(e)) continue;
      if (r.width * r.height > W * H * 0.45) continue;
      outside.push({ e, r });
    }
    // The outermost widget only: a chip inside a column that covers the card is one finding.
    for (let i = outside.length - 1; i >= 0; i--) if (outside.some((o, j) => j !== i && o.e.contains(outside[i].e))) outside.splice(i, 1);
    if (outside.length) {
      const style = document.createElement("style");
      style.textContent = "*{pointer-events:auto !important}";
      document.head.appendChild(style);
      try {
        const done = new Set();
        for (const { e, r } of outside) {
          for (const c of cards) {
            const x0 = Math.max(r.left, c.left), x1 = Math.min(r.right, c.right), y0 = Math.max(r.top, c.top), y1 = Math.min(r.bottom, c.bottom);
            if (x1 - x0 < 4 || y1 - y0 < 4) continue;
            let hits = 0;
            for (const [fx, fy] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
              const px = x0 + (x1 - x0) * fx, py = y0 + (y1 - y0) * fy;
              const top = document.elementsFromPoint(px, py)[0];
              if (top && e.contains(top) && document.elementsFromPoint(px, py).some((u) => scope.contains(u))) hits++;
            }
            const key = `over|${desc(e).slice(0, 60)}`;
            if (hits && !done.has(key)) {
              done.add(key);
              out.push({ kind: "over-modal", key, what: `${desc(e)} is drawn over the open screen (${desc(scope).slice(0, 60)}) at ${hits} of 5 sample points`, rect: rect(r), rect2: rect(c) });
            }
          }
        }
      } finally {
        style.remove();
      }
    }
  }
  // The title's start, Continue and New game buttons: anything on the page drawn over them (a play-data
  // notice, a card, a banner) at any of five sample points, with every element taking pointer events for
  // the moment so elementsFromPoint sees it.
  const starts = [...document.querySelectorAll(".gx-prompt, .gx-ow-tbtn, .gx-title-start, [data-gx-start]")].filter((b) => {
    const r = b.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && isVis(b);
  });
  if (starts.length) {
    const style = document.createElement("style");
    style.textContent = "*{pointer-events:auto !important}";
    document.head.appendChild(style);
    try {
      for (const b of starts) {
        const r = b.getBoundingClientRect();
        const covers = new Map();
        for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.25], [0.85, 0.25], [0.15, 0.75], [0.85, 0.75]]) {
          const top = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
          if (!top || b.contains(top) || top.contains(b)) continue;
          // Name the covering widget: its outermost positioned ancestor below the page root.
          let w = top;
          for (let n = top; n && n !== document.body; n = n.parentElement) {
            const cs = getComputedStyle(n);
            if ((cs.position === "fixed" || cs.position === "absolute") && !n.contains(b)) w = n;
          }
          covers.set(w, (covers.get(w) ?? 0) + 1);
        }
        for (const [w, k] of covers) out.push({ kind: "covers-start", key: `covers|${desc(b).slice(0, 40)}|${desc(w).slice(0, 50)}`, what: `${desc(w)} is drawn over the button ${desc(b)} at ${k} of 5 sample points`, rect: rect(r), rect2: rect(w.getBoundingClientRect()) });
      }
    } finally {
      style.remove();
    }
  }
  for (const img of document.querySelectorAll("img")) {
    const r = img.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || !img.complete || img.naturalWidth > 0 || faded(img)) continue;
    out.push({ kind: "image", key: `img|${img.currentSrc || img.src}`, what: `image did not load: ${(img.currentSrc || img.src).slice(0, 160)}`, rect: rect(r) });
  }
  // Placeholder-looking text anywhere the player can read it (the HUD and the page around the game).
  const text = (document.querySelector(".gx-ui")?.innerText || "") + "\n" + (document.body.innerText || "");
  const seen = new Set();
  const flag = (kind, m, why) => {
    const k = `${kind}|${m}`;
    if (seen.has(k)) return;
    seen.add(k);
    const i = text.indexOf(m);
    out.push({ kind, key: k, what: `${why}: "${m}" in "${text.slice(Math.max(0, i - 40), i + m.length + 40).replace(/\s+/g, " ")}"` });
  };
  for (const m of text.match(/\bundefined\b|\[object Object\]|\bNaN\b|\bnull\b/g) || []) flag("placeholder", m, "placeholder text");
  for (const m of text.match(/\{\s*[a-z_]+\s*\}/g) || []) flag("placeholder", m, "unreplaced token");
  for (const m of text.match(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g) || []) flag(idSet.has(m) ? "raw-id" : "id-like", m, idSet.has(m) ? "a spec id shown to the player" : "id-like text shown to the player");
  return out;
}

/** Spec ids a player should never read (quests, items, people, places...), for the raw-id check. */
export function specIds() {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const s = c?.spec;
  if (!s) return [];
  const ids = [];
  for (const k of ["quests", "items", "npcs", "enemies", "regions", "objects", "bosses", "vehicles", "blocks", "upgrades", "abilities", "recipes", "factions", "jobs", "properties", "creatures"]) {
    const list = s[k];
    if (Array.isArray(list)) for (const x of list) if (x && typeof x.id === "string" && x.id.includes("_")) ids.push(x.id);
  }
  return ids;
}

/** The HUD's visible text in the order it is laid out, short, for the log at each beat. */
export function hudText() {
  const ui = document.querySelector(".gx-ui");
  return (ui?.innerText || "").replace(/\s*\n\s*/g, " | ").slice(0, 600);
}
