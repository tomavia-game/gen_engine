import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameSpec, type ScarKind } from "@gen/spec";
import { OPEN_FIXTURES, OPEN_SHAPE_FIXTURES } from "@gen/spec/fixtures";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [game = "open_saltmarrow", name = "scars", kinds = "burned"] = process.argv.slice(2);
const base = { ...OPEN_FIXTURES, ...OPEN_SHAPE_FIXTURES }[game]!;
const set = (kind: string) => ({ id: `shot_${kind}`, on: "flag_set", ref: `shot_${kind}`, if: [], do: [{ do: "scar", ref: `scar_${kind}` }], once: true });
const districts = base.regions.filter((r) => r.layout === "top_open");
const list = kinds.split(",") as ScarKind[];
const spec: GameSpec = parseSpec({
  ...base, scars: list.map((kind, i) => ({ id: `scar_${kind}`, region: districts[i % districts.length]!.id, kind, text: "" })), rules: [...base.rules, ...list.map(set)],
});
const file = join(root, `dev/dist/${name}.spec.json`);
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify({ spec }));
execFileSync("npx", ["tsx", "scripts/build-open3d.ts", "--spec", file, name], { cwd: root, stdio: "inherit" });
