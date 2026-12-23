import { existsSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = resolve(join(dirname(fileURLToPath(import.meta.url)), "..", "..", ".."));

export class Args {
  readonly words: string[] = [];
  private readonly named = new Map<string, string | true>();

  constructor(argv: readonly string[], flags: readonly string[], options: readonly string[]) {
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i]!;
      if (a === "--") continue;
      if (!a.startsWith("--")) {
        this.words.push(a);
        continue;
      }
      const name = a.slice(2);
      if (flags.includes(name)) this.named.set(name, true);
      else if (options.includes(name)) {
        const v = argv[++i];
        if (v === undefined || v.startsWith("--")) throw new Error(`--${name} needs a value`);
        this.named.set(name, v);
      } else throw new Error(`unknown option ${a}`);
    }
  }

  has(name: string): boolean {
    return this.named.has(name);
  }
  get(name: string): string | undefined {
    const v = this.named.get(name);
    return typeof v === "string" ? v : undefined;
  }
  int(name: string): number | undefined {
    const v = this.get(name);
    if (v === undefined) return undefined;
    if (!/^\d{1,9}$/.test(v)) throw new Error(`--${name} takes a whole number, not "${v}"`);
    return Number(v);
  }
  path(name: string): string | undefined {
    const v = this.get(name);
    return v === undefined ? undefined : fromCaller(v);
  }
}

export function fromCaller(path: string): string {
  if (isAbsolute(path)) return path;
  const here = resolve(process.env.INIT_CWD ?? process.cwd(), path);
  return existsSync(here) ? here : resolve(REPO, path);
}

export async function main(usage: string, run: () => Promise<number>): Promise<void> {
  try {
    process.exitCode = await run();
  } catch (err) {
    console.error(`${err instanceof Error ? err.message : String(err)}\n\n${usage}`);
    process.exitCode = 2;
  }
}
