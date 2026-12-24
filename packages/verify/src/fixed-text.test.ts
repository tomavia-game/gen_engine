import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { signsIn, signsMessage, type Sign } from "./signs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const PLACES = {
  "the simulation": ["packages/sim/src"],
  "the design sheet": ["packages/design/src/onboarding.ts", "packages/design/src/voices.ts", "packages/design/src/hud.ts", "packages/spec/src/hud.ts", "packages/spec/src/feel.ts", "packages/spec/src/feel2d.ts"],
  "the player": [
    "packages/runtime/src/ui", "packages/runtime/src/input", "packages/runtime/src/player", "packages/spec/src/controls.ts",
  ],
  "the site": ["apps/web/app", "apps/web/components", "apps/web/lib", "packages/server/src/jobs/stages.ts", "packages/server/src/guards.ts"],
};
const FINE_ON_A_SCREEN: ReadonlySet<Sign> = new Set(["screen", "label", "triad", "dropped"]);
const NEEDS_THE_NAMES: ReadonlySet<Sign> = new Set(["clipped", "splice", "quip"]);
const RANGE = /\w–Name|“–”/;
const READ_BY_BOTS = new Set(["Walk over them. {interact} opens containers."]);
const NOT_READ = /^(?:className|style|d|viewBox|href|rel|type|id|key|transform|points|stroke|fill)$/;

function files(path: string): string[] {
  if (statSync(path).isFile()) return [path];
  return readdirSync(path).filter((n) => n !== "node_modules").sort().flatMap((n) => {
    const at = join(path, n);
    return statSync(at).isDirectory() ? files(at) : /\.tsx?$/.test(n) && !/\.(?:test|d)\.ts$|test-?(?:kit|layer|helpers)/.test(n) ? [at] : [];
  });
}

const ofThePrompt = (n: ts.Node): boolean => ts.isPropertyAssignment(n) && /^(?:why|when|note)$/.test(n.name.getText());
const styleSheet = (text: string): boolean => /[{;]\s*-{0,2}[\w-]+:[^ ]|\{[^}]*;/.test(text);

const forDevelopers = (n: ts.Node): boolean =>
  (ts.isNewExpression(n) && n.expression.getText() === "Error") ||
  (ts.isCallExpression(n) && /(?:warn|warnOnce|console\.\w+)$/.test(n.expression.getText()));

function sentences(file: string): { line: number; text: string }[] {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const out: { line: number; text: string }[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || forDevelopers(n) || (/design/.test(file) && ofThePrompt(n))) return;
    if (ts.isJsxAttribute(n) && NOT_READ.test(n.name.getText())) return;
    let text = "";
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isJsxText(n)) text = n.text;
    else if (ts.isTemplateExpression(n)) text = n.head.text + n.templateSpans.map((s) => `Name${s.literal.text}`).join("");
    text = text.replace(/\s+/g, " ").trim();
    if (/^[A-Za-z{]+[^/]* [A-Za-z{]/.test(text) && !styleSheet(text) && !READ_BY_BOTS.has(text)) out.push({ line: source.getLineAndCharacterOfPosition(n.getStart()).line + 1, text });
    ts.forEachChild(n, visit);
  };
  visit(source);
  return out;
}

describe("the words fixed in code have no signs of machine writing", () => {
  for (const [place, paths] of Object.entries(PLACES)) {
    it(place, () => {
      const found = paths.flatMap((p) => files(join(ROOT, p))).flatMap((file) => sentences(file).flatMap(({ line, text }) => {
        const hits = signsIn(text, { spoken: false }).filter((h) => !FINE_ON_A_SCREEN.has(h.sign) && !(NEEDS_THE_NAMES.has(h.sign) && text.includes("Name")) && !(h.sign === "dash" && RANGE.test(text)));
        return hits.length ? [`${relative(ROOT, file)}:${line} "${text}" ${signsMessage(hits)}`] : [];
      }));
      expect(found).toEqual([]);
    });
  }
});
