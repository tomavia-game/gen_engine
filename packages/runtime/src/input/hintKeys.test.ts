/**
 * #29: every key a tip or the controls list names is the key that does it. Tips name controls
 * with tokens ("Hold {handbrake} to drift"), drawn from `controlLabel`; the controls list in the
 * pause menu uses the same labels. This checks those labels against the tables the input layer
 * acts on (bindings.ts, openBindings.ts), and that the sim's tips render the same key as the
 * pause menu's row for the same control.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Button } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { KEY_MOVE, KEY_PAUSE, KEY_BUTTONS } from "./bindings";
import { OPEN_CONTROL_TOKENS, OPEN_KEY_BUTTONS, OPEN_KEY_INTENTS, OPEN_KEY_TURN, OPEN_MOUSE_BUTTONS, controlLabel, type OpenAction } from "./openBindings";
import { openControlGroups } from "./reference";
import { testState } from "../audio/testkit";
import { CONTROL_TOKENS, plainText } from "../ui/tokens";

type Token = (typeof CONTROL_TOKENS)[number] | OpenAction | "pause";

/** What a key code (or mouse button "M<n>") does in the open profile. */
function does(code: string): Set<string> {
  const out = new Set<string>();
  if (code.startsWith("M")) {
    const bit = OPEN_MOUSE_BUTTONS[Number(code.slice(1))] ?? 0;
    if (bit) out.add(`bit:${bit}`);
    return out;
  }
  const bit = OPEN_KEY_BUTTONS[code];
  if (bit) out.add(`bit:${bit}`);
  // Space is Jump while a prompt offers a climb or vault (core.ts, setPromptContext).
  if (code === "Space") out.add(`bit:${Button.Jump}`);
  if (bit === undefined && KEY_BUTTONS[code]) out.add(`bit:${KEY_BUTTONS[code]}`);
  if (OPEN_KEY_INTENTS[code]) out.add(`intent:${OPEN_KEY_INTENTS[code]}`);
  if (OPEN_KEY_TURN[code]) out.add("turn");
  if (KEY_MOVE[code]) out.add(`move:${KEY_MOVE[code]}`);
  if (KEY_PAUSE.has(code)) out.add("pause");
  return out;
}

/** The key codes a keyboard label names; null for labels that are not keys (the mouse, the wheel). */
function codes(label: string): string[] | null {
  const named: Record<string, string[]> = {
    Shift: ["ShiftLeft", "ShiftRight"], Space: ["Space"], Esc: ["Escape"], LMB: ["M0"], RMB: ["M2"], MMB: ["M1"],
    WASD: ["KeyW", "KeyA", "KeyS", "KeyD"], Arrows: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"],
    "1-9": ["Digit1", "Digit9"],
  };
  if (label === "Mouse" || label === "Wheel" || label === "Enter") return null;
  if (named[label]) return named[label]!;
  const bare = label.replace(/^Hold /, "");
  if (/^[A-Z]( [A-Z])*$/.test(bare)) return bare.split(" ").map((k) => `Key${k}`);
  throw new Error(`unknown key label "${label}"`);
}

/** What each token's keys must do. */
const WANT: Record<Token, string[]> = {
  move: ["move:up", "move:down", "move:left", "move:right"],
  jump: [`bit:${Button.Jump}`], attack: [`bit:${Button.Attack}`], secondary: [`bit:${Button.Secondary}`],
  special: [`bit:${Button.Special}`], dash: [`bit:${Button.Dash}`], interact: [`bit:${Button.Interact}`], item: [`bit:${Button.Item}`],
  reload: [`bit:${Button.Reload}`], next: [`bit:${Button.Next}`], prev: [`bit:${Button.Prev}`], wheel: [`bit:${Button.Next}`],
  map: ["intent:map"], craft: ["intent:craft"], inventory: ["intent:inventory"], build: ["intent:build"], view: ["intent:view"],
  sneak: ["intent:sneak"], option: ["intent:option:1"], option2: ["intent:option:2"], select: ["intent:select:0", "intent:select:8"],
  accelerate: ["move:up"], brake: ["move:down"], steer: ["move:left", "move:right"],
  handbrake: [`bit:${Button.Dash}`], horn: [`bit:${Button.Jump}`], exit: [`bit:${Button.Interact}`],
  camera: ["turn"], place: [`bit:${Button.Attack}`], mine: [`bit:${Button.Secondary}`], target: [], pause: ["pause"],
};

describe("keys named in tips and the controls list (#29)", () => {
  const tokens = [...CONTROL_TOKENS, ...OPEN_CONTROL_TOKENS, "select", "target", "pause"] as Token[];

  it("every keyboard key a label names does that action in the open profile", () => {
    for (const t of tokens) {
      for (const label of controlLabel(t, "keyboard", "top", "open")) {
        const cs = codes(label);
        if (!cs) continue;
        const want = WANT[t];
        // Each named key does one of the things the action needs (WASD: each key one direction).
        for (const c of cs) expect(want.some((w) => does(c).has(w)), `${t}: "${label}" (${c}) does ${[...does(c)].join(",") || "nothing"}`).toBe(true);
      }
    }
  });

  it("a tip that says Dash and one that says Handbrake name the same key, on every device", () => {
    for (const kind of ["keyboard", "gamepad"] as const) {
      expect(controlLabel("handbrake", kind, "top", "open")[0]).toBe(controlLabel("dash", kind, "top", "open")[0]);
    }
  });

  it("the sim's tips render the key the pause menu lists for the same control", () => {
    const SIM = join(dirname(fileURLToPath(import.meta.url)), "../../../sim/src");
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : f.endsWith(".ts") && !f.endsWith(".test.ts") ? [p] : [];
    });
    const spec = OPEN_FIXTURES.open_saltmarrow!;
    const groups = openControlGroups(spec, testState({}), "keyboard", "top", ~0, false);
    const rows = new Map<string, string[]>();
    for (const g of groups) for (const r of g.rows) if (!rows.has(r.action)) rows.set(r.action, r.labels);
    const used = new Set<string>();
    for (const f of files(SIM)) for (const m of readFileSync(f, "utf8").matchAll(/(?<![$\w])\{([a-z_0-9]+)\}/g)) used.add(m[1]!);
    for (const t of used) {
      const listed = rows.get(t);
      if (!listed) continue;
      expect(listed[0], `{${t}}`).toBe(plainText(`{${t}}`, "keyboard", "top", undefined, "open"));
    }
    // The drive tip names the handbrake, which the Driving group lists.
    const drive = readFileSync(join(SIM, "open/vehicles/player.ts"), "utf8");
    expect(drive).toContain("Hold {handbrake} to brake hard and drift.");
    expect(rows.get("handbrake")?.[0]).toBe(plainText("{handbrake}", "keyboard", "top", undefined, "open"));
  });
});
