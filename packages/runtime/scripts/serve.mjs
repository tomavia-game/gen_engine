// Static server for the dev harness: / -> packages/runtime/dev, /library -> repo library.
// Usage: node scripts/serve.mjs [port]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, extname, join, normalize } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const devDir = normalize(join(here, "../dev"));
const libDir = normalize(join(here, "../../../library"));
const types = {
  ".html": "text/html", ".js": "text/javascript", ".map": "application/json", ".json": "application/json",
  ".webp": "image/webp", ".png": "image/png", ".css": "text/css",
};

export function serve(port = 5178) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://x");
      let path = decodeURIComponent(url.pathname);
      const lib = path.startsWith("/library/");
      const base = lib ? libDir : devDir;
      if (lib) path = path.slice("/library".length);
      if (path.endsWith("/")) path += "index.html";
      const file = normalize(join(base, path));
      if (!file.startsWith(base)) throw new Error("outside root");
      const s = await stat(file);
      if (!s.isFile()) throw new Error("not a file");
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? 5178);
  await serve(port);
  console.log(`harness at http://localhost:${port}/`);
}
