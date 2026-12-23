import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { ExportFs } from "../src/aggregate/export";

const orWhenMissing = async <T>(work: Promise<T>, instead: T): Promise<T> => {
  try {
    return await work;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return instead;
    throw err;
  }
};

export const diskFs: ExportFs = {
  read: (path) => orWhenMissing<string | null>(readFile(path, "utf8"), null),
  list: (path) => orWhenMissing(readdir(path), []),
  remove: (path) => rm(path, { force: true }),
  async write(path, text) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text, "utf8");
  },
};
