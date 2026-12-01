/**
 * Player-facing text: required strings, length limits, duplicate names, hint
 * topics, and the protected-names hook.
 */
import type { GameSpec, Issue, LookRef } from "@gen/spec";
import type { Ctx, TextFinder } from "./context";
import { BASIC_MECHANICS } from "./refs";
import { forEachActionList } from "./view";

export interface TextString {
  path: string;
  text: string;
  /** Must be non-empty. */
  required: boolean;
  max: number;
}

/** Every player-facing string in the spec, with its limit. Mirrors the schema's Text(max). */
export function collectText(spec: GameSpec): TextString[] {
  const out: TextString[] = [];
  const t = (path: string, text: string | undefined, max: number, required = false) => out.push({ path, text: text ?? "", required, max });
  const look = (path: string, l: LookRef | undefined) => { if (l) t(`${path}.tags`, l.tags, 160, true); };

  t("meta.title", spec.meta.title, 60, true);
  t("meta.tagline", spec.meta.tagline, 120, true);
  t("meta.synopsis", spec.meta.synopsis, 400, true);
  t("meta.tone", spec.meta.tone, 80, true);
  t("brief.loop", spec.brief.loop, 300, true);
  t("brief.fantasy", spec.brief.fantasy, 200, true);
  t("brief.twist", spec.brief.twist, 200, true);
  spec.brief.checklist.forEach((c, i) => t(`brief.checklist[${i}].text`, c.text, 160, true));
  t("player.name", spec.player.name, 40, true);
  look("player.look", spec.player.look);
  spec.weapons.forEach((w, i) => { t(`weapons[${i}].name`, w.name, 40, true); look(`weapons[${i}].look`, w.look); });
  spec.enemies.forEach((e, i) => { t(`enemies[${i}].name`, e.name, 40, true); look(`enemies[${i}].look`, e.look); });
  spec.bosses.forEach((b, i) => {
    const p = `bosses[${i}]`;
    t(`${p}.name`, b.name, 40, true); t(`${p}.title`, b.title, 60); t(`${p}.intro`, b.intro, 160); t(`${p}.defeat`, b.defeat, 160);
    look(`${p}.look`, b.look);
    b.phases.forEach((ph, pi) => t(`${p}.phases[${pi}].bark`, ph.bark, 120));
  });
  spec.npcs.forEach((n, i) => {
    const p = `npcs[${i}]`;
    t(`${p}.name`, n.name, 40, true); t(`${p}.role`, n.role, 60, true); look(`${p}.look`, n.look);
    t(`${p}.bible.personality`, n.bible.personality, 200, true); t(`${p}.bible.voice`, n.bible.voice, 200, true); t(`${p}.bible.wants`, n.bible.wants, 200, true);
  });
  spec.items.forEach((it, i) => { t(`items[${i}].name`, it.name, 40, true); t(`items[${i}].desc`, it.desc, 140); look(`items[${i}].look`, it.look); });
  spec.upgrades.forEach((u, i) => { t(`upgrades[${i}].name`, u.name, 40, true); t(`upgrades[${i}].desc`, u.desc, 120, true); });
  spec.objects.forEach((o, i) => {
    t(`objects[${i}].name`, o.name, 40);
    if (o.type !== "portal") t(`objects[${i}].text`, o.text, 240, o.type === "sign");
    look(`objects[${i}].look`, o.look);
  });
  spec.regions.forEach((r, i) => {
    t(`regions[${i}].name`, r.name, 40, true); t(`regions[${i}].intro`, r.intro, 80);
    r.landmarks.forEach((l, li) => { t(`regions[${i}].landmarks[${li}].name`, l.name, 40, true); t(`regions[${i}].landmarks[${li}].tags`, l.tags, 120, true); });
  });
  spec.quests.forEach((q, i) => {
    t(`quests[${i}].title`, q.title, 50, true); t(`quests[${i}].desc`, q.desc, 200);
    q.stages.forEach((s, si) => t(`quests[${i}].stages[${si}].text`, s.text, 80, true));
  });
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    t(`dialogues[${di}].nodes[${ni}].text`, n.text, 280, true);
    n.choices.forEach((c, ci) => t(`dialogues[${di}].nodes[${ni}].choices[${ci}].text`, c.text, 80, true));
  }));
  forEachActionList(spec, (arr, path) => (arr as { do: string; text?: string }[]).forEach((a, i) => {
    const needs = a.do === "toast" || a.do === "banner" || a.do === "hint";
    if (needs || a.text) t(`${path}[${i}].text`, a.text, 240, needs);
  }));
  spec.behaviors.forEach((b, bi) => b.states.forEach((s, si) => [...s.enter, ...s.tick].forEach((st, i) => {
    if (st.do === "say") t(`behaviors[${bi}].states[${si}].steps[${i}].text`, st.text, 120, true);
  })));
  t("win.text", spec.win.text, 240, true);
  t("lose.text", spec.lose.text, 240, true);
  spec.text.intro.forEach((s, i) => t(`text.intro[${i}]`, s, 200, true));
  spec.text.hints.forEach((h, i) => t(`text.hints[${i}].text`, h.text, 120, true));
  return out;
}

/** The protected-names hook: every hit is an error the repair stage must rewrite. */
export function checkText(strings: readonly { path: string; text: string }[], finder: TextFinder): Issue[] {
  const out: Issue[] = [];
  for (const s of strings) {
    if (!s.text) continue;
    for (const hit of finder(s.text)) {
      out.push({
        code: "text.protected_name", severity: "error", path: s.path,
        message: `This text names "${hit.match}", which belongs to an existing game or franchise${hit.note ? ` (${hit.note})` : ""}.`,
        hint: `Replace "${hit.match}" with an original name that fits the game.`,
      });
    }
  }
  return out;
}

export function checkTextRules(ctx: Ctx): void {
  const spec = ctx.spec;
  const strings = collectText(spec);
  for (const s of strings) {
    if (s.required && !s.text.trim()) ctx.add("text.empty", s.path, `This text is required but empty.`, `Write it (at most ${s.max} characters).`);
    if (s.text.length > s.max) ctx.add("text.too_long", s.path, `This text is ${s.text.length} characters; the limit is ${s.max}.`, `Shorten it to ${s.max} characters or fewer.`);
  }

  const tables: [string, { name: string }[]][] = [
    ["weapons", spec.weapons], ["enemies", spec.enemies], ["bosses", spec.bosses], ["npcs", spec.npcs],
    ["items", spec.items], ["upgrades", spec.upgrades], ["regions", spec.regions],
    ["quests", spec.quests.map((q) => ({ name: q.title }))],
  ];
  for (const [table, rows] of tables) {
    const seen = new Map<string, number>();
    rows.forEach((r, i) => {
      const k = r.name.trim().toLowerCase();
      if (!k) return;
      if (seen.has(k)) {
        ctx.add("text.duplicate_name", `${table}[${i}].${table === "quests" ? "title" : "name"}`,
          `"${r.name}" is also the name of ${table}[${seen.get(k)}]; players cannot tell them apart.`, `Give this entry a distinct name.`);
      } else seen.set(k, i);
    });
  }

  const abilities = new Set([...spec.player.abilities, ...spec.items.filter((i) => i.kind === "ability").map((i) => i.ref)]);
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "grant_ability") abilities.add(a.ref); }));
  spec.text.hints.forEach((h, i) => {
    if (BASIC_MECHANICS.has(h.about) || abilities.has(h.about)) return;
    ctx.add("text.hint_about", `text.hints[${i}].about`, `Hint about "${h.about}", which the player never has.`,
      `Use one of move, jump, attack, dash, interact, or an ability the player gets: ${[...abilities].join(", ") || "(none)"}.`);
  });

  if (ctx.options.textFinder) ctx.issues.push(...checkText(strings, ctx.options.textFinder));
}
