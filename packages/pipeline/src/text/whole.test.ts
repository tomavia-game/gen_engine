import { describe, expect, it } from "vitest";
import { TEXT_RULES, parseSpec, type GameSpec } from "@gen/spec";
import { forEachActionList, staticCheck, textKinds } from "@gen/verify";
import { applyTextFixes, keyForPath, setText } from "./keys";
import { fallback } from "./stale";
import { enforcePlainText } from "./templates";
import { canLeaveOut, engineItemText, settleWhole, spareSlots } from "./whole";
import { isStandIn } from "./visits";
import { bundle, sampleGames, written } from "./written.testkit";

const whole = (spec: GameSpec, density: "lean" | "bare" = "lean"): GameSpec => {
  const s = written(spec, density);
  s.meta.text = { ...s.meta.text!, rules: TEXT_RULES };
  return s;
};

const reachable = (spec: GameSpec) => spec.dialogues.every((d) => {
  const ids = new Set(d.nodes.map((n) => n.id));
  const ok = (id: string) => id === "" || id === "end" || ids.has(id);
  return d.starts.every((s) => ids.has(s.node)) && d.nodes.every((n) => ok(n.next) && n.choices.every((c) => ok(c.next)));
});

describe("a game under the whole-sentence rules", () => {
  it.each(sampleGames())("%s still parses, keeps every conversation connected and says nothing empty", (_name, game) => {
    for (const density of ["lean", "bare"] as const) {
      const s = whole(game, density);
      enforcePlainText(s);
      expect(() => parseSpec(s)).not.toThrow();
      expect(reachable(s)).toBe(true);
      expect(s.dialogues.flatMap((d) => d.nodes.filter((n) => d.starts.some((x) => x.node === n.id) && !n.text.trim()))).toEqual([]);
      forEachActionList(s, (list) => { for (const a of list as { do: string; text?: string }[]) if (a.do === "toast" || a.do === "call") expect(a.text?.trim()).toBeTruthy(); });
      expect(s.text.intro.length).toBeLessThanOrEqual(density === "lean" ? 1 : 0);
    }
  });

  it.each(sampleGames())("%s raises no blocking issue it did not have before", (_name, game) => {
    const errors = (s: GameSpec) => new Set(staticCheck(s).issues.filter((i) => i.severity === "error").map((i) => i.code));
    const before = errors(game);
    for (const density of ["lean", "bare"] as const) {
      const s = whole(game, density);
      for (const l of textKinds(s)) if (canLeaveOut(s, l)) setText(s, l.path, "");
      s.objects.filter((o) => o.type === "sign").forEach((o) => { o.text = ""; });
      enforcePlainText(s);
      expect([...errors(s)].filter((c) => !before.has(c))).toEqual([]);
    }
  });

  it("settles once: a second pass changes nothing", () => {
    for (const [, game] of sampleGames()) {
      const s = whole(game);
      enforcePlainText(s);
      const once = structuredClone(s);
      settleWhole(s);
      expect(s).toEqual(once);
    }
  });

  it("never shortens a spoken line", () => {
    const game = bundle("2026-12-16/bundles/dry-gulch");
    const plain = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/\b(?:and|mr|wade|cutter)\b|[.,]/g, " ").replace(/\s+/g, " ").trim();
    const before = textKinds(game).map((l) => plain(l.text));
    const s = whole(game);
    settleWhole(s);
    for (const l of textKinds(s)) if (l.kind === "dialogue" && !/^Sorry|^Can we talk|^I won't keep/.test(l.text) ) expect(before.some((b) => b.includes(plain(l.text))), l.text).toBe(true);
  });

  it("keeps a passing line of somebody who has a conversation only as a reaction to a choice", () => {
    const s = whole(bundle("2026-12-16/bundles/dry-gulch"));
    settleWhole(s);
    const barks = s.npcs.filter((n) => n.dialogue).flatMap((n) => n.barks ?? []);
    expect(barks.length).toBeGreaterThan(0);
    for (const b of barks) expect(b.if.some((c) => c.test === "flag"), b.text).toBe(true);
  });

  it("writes what an item does from its rule and leaves a plain one empty", () => {
    const s = whole(bundle("2026-12-16/bundles/dry-gulch"));
    const text = (kind: string, name: string) => engineItemText(s, s.items.find((i) => i.kind === kind && i.name === name)!);
    expect(text("consumable", "Canteen")).toBe("Restores 30% of your health.");
    expect(text("ammo", "Dart Ammo")).toBe("Loads the Dart Revolver.");
    expect(text("currency", "Silver Dollars")).toBe("");
    expect(text("quest", "Rail Ledger")).toBeNull();
  });

  it("lets a line be left out by an empty fix, but not one the conversation needs", () => {
    const s = whole(bundle("2026-12-16/bundles/dry-gulch"));
    const di = s.dialogues.findIndex((d) => d.nodes.some((n) => n.choices.length));
    const ni = s.dialogues[di]!.nodes.findIndex((n) => n.choices.length);
    const asks = `dialogues[${di}].nodes[${ni}].text`;
    const pi = s.npcs.findIndex((n) => n.barks?.length);
    const bark = `npcs[${pi}].barks[0].text`;
    expect(applyTextFixes(s, { [keyForPath(s, asks)]: "" })).toBe(0);
    expect(applyTextFixes(s, { [keyForPath(s, bark)]: "" })).toBe(1);
  });

  it("never lets a person read out a step when their line is lost", () => {
    const s = whole(bundle("2026-12-16/bundles/dry-gulch"));
    const line = fallback(s, "dialogues[0].nodes[0].text");
    expect(isStandIn(line)).toBe(true);
    expect(fallback(s, "quests[0].desc")).toBe("");
  });
});

describe("slots spared before a game is written again", () => {
  const talk = (over: Partial<ReturnType<typeof bundle>["dialogues"][number]>) => {
    const s = bundle("2026-12-16/bundles/tide-knight");
    const d = { ...structuredClone(s.dialogues[0]!), ...over };
    s.dialogues = [d, ...s.dialogues.slice(1)];
    return { s, d };
  };
  const node = (id: string, text: string, next = "end") => ({ id, who: "granny_kelpie", text, emote: "", next, choices: [], do: [] }) as unknown as ReturnType<typeof bundle>["dialogues"][number]["nodes"][number];
  const flag = (ref: string, op: "is" | "not") => [{ test: "flag", ref, op, n: 0 }] as ReturnType<typeof bundle>["dialogues"][number]["starts"][number]["if"];

  it("lets the first meeting answer again in place of a later visit", () => {
    const { s, d } = talk({ nodes: [node("first", "They took the light."), node("later", "Hello again.")], starts: [{ node: "first", if: flag("met_granny", "not") }, { node: "later", if: [] }] });
    spareSlots(s);
    expect(d.starts).toEqual([{ node: "first", if: [] }]);
    expect(d.nodes.map((n) => n.id)).toEqual(["first"]);
  });

  it("keeps a reaction to what the player chose, and drops a line for having met", () => {
    const { s, d } = talk({ nodes: [node("sorry", "You let him go."), node("again", "Hello again."), node("first", "They took the light.")], starts: [{ node: "sorry", if: flag("chose_mercy", "is") }, { node: "again", if: flag("met_granny", "is") }, { node: "first", if: [] }] });
    spareSlots(s);
    expect(d.nodes.map((n) => n.id)).toEqual(["sorry", "first"]);
  });

  it("keeps the line for a later visit when the first talk gives something or asks a question", () => {
    const s = whole(sampleGames()[0]![1]);
    const d = s.dialogues[0]!;
    const line = (id: string, over: object = {}) => ({ ...structuredClone(d.nodes[0]!), id, who: "npc" as const, text: "The mail is late again, and it is my fault.", choices: [], do: [], next: "end", ...over });
    const again = (first: ReturnType<typeof line>) => {
      d.nodes = [first, line("after")] as typeof d.nodes;
      d.starts = [{ if: [{ test: "flag", ref: "got_mail", op: "is", n: 1 }], node: "after" }, { if: [], node: first.id }] as typeof d.starts;
      return canLeaveOut(s, { path: "dialogues[0].nodes[1].text", text: d.nodes[1]!.text, kind: "dialogue" } as Parameters<typeof canLeaveOut>[1]);
    };
    expect(again(line("brief", { do: [{ do: "give_item", item: s.items[0]!.id, n: 1 }] }))).toBe(false);
    expect(again(line("brief", { choices: [{ text: "Yes.", next: "end", if: [], do: [] }] }))).toBe(false);
    expect(again(line("brief"))).toBe(true);
  });

  it("keeps a bear silent, lets a person speak, and takes the bracketed hint off a choice", () => {
    const s = whole(sampleGames().find(([, g]) => g.bosses.length > 0 && g.dialogues.some((d) => d.nodes.some((n) => n.choices.length > 0)))![1]);
    s.player.name = "Ines";
    s.player.look.tags = "polar researcher";
    const boss = s.bosses[0]!;
    const speak = (name: string) => {
      Object.assign(boss, { name, title: "", intro: "Get out of my home.", defeat: "Leave me alone." });
      settleWhole(s);
      return [boss.intro, boss.defeat];
    };
    expect(speak("Night Bear")).toEqual(["", ""]);
    expect(speak("Cornelius Vane")[0]).toBe("Get out of my home.");
    const node = s.dialogues.flatMap((d) => d.nodes).find((n) => n.choices.length > 0)!;
    node.choices[0]!.text = "Keep the fish (extra food, Tomas grows distant)";
    settleWhole(s);
    expect(node.choices[0]!.text).toBe("Keep the fish");
  });

  it("keeps the opponent to a few lines and the game to a few calls", () => {
    for (const [name, game] of sampleGames()) for (const density of ["lean", "bare"] as const) {
      const s = whole(game, density);
      enforcePlainText(s);
      const lines = textKinds(s);
      expect(lines.filter((l) => l.kind === "call").length, name).toBeLessThanOrEqual(density === "lean" ? 3 : 2);
      for (const b of s.bosses) {
        const said = lines.filter((l) => l.speaker === b.name && l.spoken && l.kind !== "choice");
        if (said.some((l) => canLeaveOut(s, l))) expect(said.length, `${name} ${b.name}`).toBeLessThanOrEqual(density === "lean" ? 4 : 3);
      }
    }
  });

  it("says what to do when a boss changes, what the button does in a hint, and the step's own number", () => {
    const s = whole(bundle("2026-12-16/bundles/tide-knight"));
    const boss = s.bosses.find((b) => b.phases.length > 1)!;
    const act = { do: "banner" as const, ref: "", n: 0, at: "", text: "Something old wakes in the deep." };
    s.rules.push({ id: "phase_two", on: "boss_phase", ref: boss.id, n: 2, if: [], do: [act], once: true });
    s.quests[0]!.title = "Eight Pearl Lanterns for Ana";
    s.text.hints = [{ about: "block", text: "Raise the shield. Something waits in the cold." }];
    settleWhole(s);
    const banner = s.rules.find((r) => r.id === "phase_two")!.do.find((a) => a.do === "banner")!;
    expect(banner.text).toBeTruthy();
    expect(banner.text).not.toContain("wakes");
    expect(s.text.hints[0]!.text).toBe("Raise the shield.");
    expect(s.quests[0]!.title).toBe("Three Pearl Lanterns for Ana");
  });
});
