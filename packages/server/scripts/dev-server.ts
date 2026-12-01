/**
 * Standalone dev server for manual testing: `pnpm --filter @gen/server dev`.
 * Serves handleApi on node:http with local storage (.data/ at the repo root).
 * Env: PORT (default 8787), PIPELINE (auto|fake|real), plus everything in src/config.ts.
 *
 *   curl -s localhost:8787/api/jobs -d '{"prompt":"a fox who delivers letters"}'
 */
import { createServer } from "node:http";
import { Readable } from "node:stream";

process.env.STORAGE ??= "local";
process.env.PORT ??= "8787";
process.env.ALLOWED_ORIGIN ??= "*";

const { handleApi } = await import("../src/index");
const port = Number(process.env.PORT);

const server = createServer(async (req, res) => {
  try {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
      else if (v !== undefined) headers.set(k, v);
    }
    const method = req.method ?? "GET";
    const hasBody = method !== "GET" && method !== "HEAD";
    const request = new Request(`http://localhost:${port}${req.url ?? "/"}`, {
      method,
      headers,
      body: hasBody ? (Readable.toWeb(req) as ReadableStream<Uint8Array>) : undefined,
      // Node's fetch needs this for a streamed request body.
      ...(hasBody ? { duplex: "half" } : {}),
    } as RequestInit);
    const response = await handleApi(request, { clientIp: req.socket.remoteAddress });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
    console.log(`${method} ${req.url} -> ${response.status}`);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});

server.listen(port, () => console.log(`gen_engine API on http://localhost:${port}/api (storage: ${process.env.STORAGE})`));
