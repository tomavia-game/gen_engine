import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

/**
 * Where the API and CDN live.
 *
 * Production on Vercel holds no secrets: it only needs to know the public URL
 * of the API Lambda and of the CDN. Both come from the environment, or from
 * `infra/outputs.json` (written by the deploy workflow) when that file exists
 * at build time. With no API origin configured, `/api/*` is served in process
 * by `app/api/[...path]/route.ts` (local mode, or the mock).
 */
function readInfraOutputs(): Record<string, unknown> {
  const file = resolve(process.cwd(), "../../infra/outputs.json");
  if (!existsSync(file)) return {};
  try {
    const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (Array.isArray(raw)) {
      // CloudFormation describe-stacks style: [{ OutputKey, OutputValue }]
      return Object.fromEntries(
        raw.map((o: { OutputKey?: string; OutputValue?: string }) => [o.OutputKey ?? "", o.OutputValue]),
      );
    }
    return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** First URL-looking value whose key matches, so small naming changes in infra do not break the build. */
function pickUrl(outputs: Record<string, unknown>, pattern: RegExp): string | undefined {
  for (const [key, value] of Object.entries(outputs)) {
    if (pattern.test(key) && typeof value === "string" && /^https?:\/\//.test(value)) return value;
  }
  return undefined;
}

const trimSlash = (s: string | undefined) => (s ? s.replace(/\/+$/, "") : "");

const outputs = readInfraOutputs();
const mock = process.env.NEXT_PUBLIC_MOCK_API === "1";
const apiOrigin = mock ? "" : trimSlash(process.env.API_ORIGIN || pickUrl(outputs, /api/i));
const cdnBase = trimSlash(process.env.NEXT_PUBLIC_CDN_BASE || pickUrl(outputs, /cdn|cloudfront|distribution/i));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The repo keeps its own AGENTS.md; do not let `next dev` write one into apps/web.
  agentRules: false,
  transpilePackages: [
    "@gen/spec",
    "@gen/design",
    "@gen/runtime",
    "@gen/server",
    "@gen/sim",
    "@gen/worldgen",
    "@gen/verify",
    "@gen/assets",
    "@gen/pipeline",
  ],
  env: {
    API_ORIGIN: apiOrigin,
    NEXT_PUBLIC_CDN_BASE: cdnBase,
  },
  // The share-image route reads its fonts from disk at request time.
  outputFileTracingIncludes: {
    "/g/[id]/opengraph-image": ["./assets/fonts/**"],
  },
  async rewrites() {
    if (!apiOrigin) return [];
    // beforeFiles so the rewrite wins over the in-process catch-all route.
    return { beforeFiles: [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }], afterFiles: [], fallback: [] };
  },
};

export default nextConfig;
