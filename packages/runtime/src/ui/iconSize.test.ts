import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const here = fileURLToPath(new URL(".", import.meta.url));
const files = (readdirSync(here, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
const css = files.map((f) => readFileSync(join(here, f), "utf8")).join("\n").replace(/\$\{[^}]*\}/g, "");

const rules = css.split("}").flatMap((block) => {
  const at = block.lastIndexOf("{");
  if (at < 0 || !/width:/.test(block.slice(at)) || !/height:/.test(block.slice(at))) return [];
  return block.slice(0, at).split(/[{\n]/).at(-1)!.split(",").map((s) => s.trim());
});
const sized = (cls: string): boolean => rules.some((s) => s.endsWith(".gx-img") && new RegExp(`\\.${cls}(?![\\w-])`).test(s));
const boxed = (cls: string): boolean => rules.some((s) => s.endsWith(`.${cls}`)) && rules.some((s) => s.endsWith(`.${cls}>*`));

const HANDED_ON: Record<string, string> = {
  "TouchControls.tsx": "gx-tbtn",
  "play/Widgets.tsx": "gx-slot-ring",
  "open/icons.tsx": "",
};

describe("#350: every item picture in the HUD has a size", () => {
  it("each ItemIcon and OwItemIcon stands in an element with a size rule for its .gx-img", () => {
    const bad: string[] = [];
    let users = 0;
    for (const f of files.filter((x) => x.endsWith(".tsx"))) {
      const src = ts.createSourceFile(f, readFileSync(join(here, f), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (n: ts.Node): void => {
        if (ts.isJsxSelfClosingElement(n) && /^(Ow)?ItemIcon$/.test(n.tagName.getText())) {
          users++;
          let ok = false;
          for (let p: ts.Node = n.parent; p && !ok; p = p.parent) {
            if (!ts.isJsxElement(p)) continue;
            const attrs = p.openingElement.attributes.getText();
            ok = [...attrs.matchAll(/\bgx-[a-z0-9-]+/g)].some(([c]) => sized(c)) || [...attrs.matchAll(/\bgk-[a-z0-9-]+/g)].some(([c]) => boxed(c)) || /style=\{\{[^}]*width:[^}]*height:/.test(attrs);
          }
          const via = HANDED_ON[f];
          if (!ok && via !== undefined) ok = via === "" || sized(via);
          if (!ok) bad.push(`${f}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`);
        }
        ts.forEachChild(n, visit);
      };
      visit(src);
    }
    expect(users).toBeGreaterThan(10);
    expect(bad).toEqual([]);
  });
});
