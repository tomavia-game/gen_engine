import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const here = fileURLToPath(new URL(".", import.meta.url));
const files = (readdirSync(here, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
const css = files.map((f) => readFileSync(join(here, f), "utf8")).join("\n").replace(/\$\{[^}]*\}/g, "");

const sized = (cls: string): boolean =>
  [...css.matchAll(/([^{}\n]*\.gx-img[^{}\n]*)\{([^}]*)\}/g)].some(([, sel, body]) => sel!.split(",").some((x) => new RegExp(`\\.${cls}(?![\\w-])[^,]*\\.gx-img\\s*$`).test(x)) && /width:/.test(body!) && /height:/.test(body!));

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
            ok = [...attrs.matchAll(/\bgx-[a-z0-9-]+/g)].some(([c]) => sized(c)) || /style=\{\{[^}]*width:[^}]*height:/.test(attrs);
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
