import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { checkProbe, sendProbe, type ProbeFiles } from "../src/telemetryProbe";
import { sleep } from "../src/util";

const USAGE = "usage: telemetry:probe send --base <url> [--game <id>] [--ledger <path>] | telemetry:probe check --dir <telemetry dir>";

const { values, positionals } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== "--"),
  allowPositionals: true,
  options: { base: { type: "string" }, game: { type: "string" }, ledger: { type: "string" }, dir: { type: "string" } },
});

const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);

const files: ProbeFiles = {
  async read(path) {
    try {
      return await readFile(path, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  },
  async write(path, text) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  },
};

const log = (line: string) => console.log(line);
const now = () => Date.now();

async function run(): Promise<boolean> {
  if (positionals[0] === "send" && values.base) {
    return sendProbe({
      base: values.base,
      ...(values.game ? { game: values.game } : {}),
      ...(values.ledger ? { ledger: fromCaller(values.ledger) } : {}),
      fetch: (url, init) => fetch(url, init),
      now,
      sleep,
      files,
      log,
    });
  }
  if (positionals[0] === "check" && values.dir) return checkProbe({ dir: fromCaller(values.dir), now, files, log });
  log(`warning: ${USAGE}`);
  return false;
}

if (!(await run())) process.exitCode = 1;
