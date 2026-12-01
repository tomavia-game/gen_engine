#!/usr/bin/env node
/**
 * Builds one bundle per Lambda function:
 *   dist/lambda/api/index.mjs      handler: index.handler
 *   dist/lambda/worker/index.mjs   handler: index.handler
 *
 * `sharp` is a native module, so it stays external. When a bundle imports it,
 * a Linux x64 (glibc) build of sharp is installed next to that bundle with:
 *
 *   npm install --no-save --no-package-lock --omit=dev --os=linux --cpu=x64 --libc=glibc sharp@<version>
 *
 * which matches the functions' x86_64 architecture on the nodejs22.x runtime,
 * whatever machine runs the build (CI runs on Linux x64). The version is the
 * one the workspace resolved for @gen/assets, so dev and Lambda agree.
 *
 * Env: SKIP_SHARP=1 skips the sharp install (for CI checks that only bundle);
 * FORCE_SHARP=1 installs it next to every bundle even if none imports it.
 */
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pkgDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(pkgDir, "../..");
const outRoot = join(pkgDir, "dist/lambda");
const functions = { api: "src/lambda/api.ts", worker: "src/lambda/worker.ts" };

rmSync(outRoot, { recursive: true, force: true });

const usesSharp = [];
for (const [name, entry] of Object.entries(functions)) {
  const outfile = join(outRoot, name, "index.mjs");
  const result = await build({
    entryPoints: [join(pkgDir, entry)],
    outfile,
    bundle: true,
    platform: "node",
    target: "node22",
    format: "esm",
    mainFields: ["module", "main"],
    external: ["sharp"],
    sourcemap: true,
    legalComments: "none",
    metafile: true,
    logLevel: "warning",
    // Some CommonJS dependencies call require() for Node built-ins; give ESM output a real require.
    banner: { js: "import { createRequire as __genCreateRequire } from 'node:module'; const require = __genCreateRequire(import.meta.url);" },
  });
  const imports = Object.values(result.metafile.inputs).flatMap((i) => i.imports.map((x) => x.path));
  if (imports.includes("sharp")) usesSharp.push(name);
  const kb = Math.round(readFileSync(outfile).length / 1024);
  console.log(`built ${name}: ${outfile} (${kb} KB)${imports.includes("sharp") ? ", needs sharp" : ""}`);
}

function sharpVersion() {
  // sharp is a dependency of @gen/assets (pulled in by @gen/pipeline); resolve it from there.
  for (const from of ["packages/assets", "packages/pipeline", "packages/server"]) {
    // Read the package.json through the workspace symlink: sharp's exports map hides it from require.resolve.
    const file = join(repoRoot, from, "node_modules/sharp/package.json");
    try {
      return JSON.parse(readFileSync(file, "utf8")).version;
    } catch {
      /* try the next package */
    }
  }
  throw new Error("Could not resolve sharp's version from the workspace");
}

if (process.env.FORCE_SHARP === "1") usesSharp.splice(0, usesSharp.length, ...Object.keys(functions));
if (usesSharp.length && process.env.SKIP_SHARP !== "1") {
  const version = sharpVersion();
  const stage = join(outRoot, ".sharp");
  mkdirSync(stage, { recursive: true });
  writeFileSync(join(stage, "package.json"), JSON.stringify({ private: true }));
  console.log(`installing sharp@${version} for linux-x64 (glibc)`);
  execFileSync(
    "npm",
    ["install", "--no-save", "--no-package-lock", "--omit=dev", "--no-audit", "--no-fund", "--os=linux", "--cpu=x64", "--libc=glibc", `sharp@${version}`],
    { cwd: stage, stdio: "inherit" },
  );
  if (!existsSync(join(stage, "node_modules/@img/sharp-linux-x64"))) {
    throw new Error("sharp's linux-x64 binary was not installed; check the npm version supports --os/--cpu/--libc");
  }
  for (const name of usesSharp) {
    const dest = join(outRoot, name, "node_modules");
    cpSync(join(stage, "node_modules"), dest, { recursive: true, dereference: true });
    // npm's .bin links point back into the staging folder, which is removed below. A dangling
    // link makes `aws cloudformation package` fail while zipping, and nothing at runtime needs them.
    rmSync(join(dest, ".bin"), { recursive: true, force: true });
  }
  rmSync(stage, { recursive: true, force: true });
} else if (usesSharp.length) {
  console.log("SKIP_SHARP=1: not installing sharp; these bundles will not run on Lambda");
}

// Marks the folders as ESM for Node even if a tool renames index.mjs.
for (const name of Object.keys(functions)) writeFileSync(join(outRoot, name, "package.json"), JSON.stringify({ type: "module" }));
