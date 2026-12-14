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
// `next dev` serves the API in process unless API_ORIGIN is set explicitly, so local work never
// writes to the deployed backend just because infra/outputs.json is checked in. API_ORIGIN=local
// forces in-process serving for a production build as well.
const isDev = process.env.NODE_ENV === "development";
const explicitOrigin = process.env.API_ORIGIN === "local" ? "" : process.env.API_ORIGIN;
const apiOrigin = mock || process.env.API_ORIGIN === "local"
  ? ""
  : trimSlash(explicitOrigin || (isDev ? undefined : pickUrl(outputs, /api/i)));
const cdnBase = trimSlash(process.env.NEXT_PUBLIC_CDN_BASE || pickUrl(outputs, /cdn|cloudfront|distribution/i));

/**
 * A short id of this build, sent with play telemetry so data from a broken build can be set
 * aside: the commit prefix when the host provides it, else the build time as b<yyyymmddhhmm>
 * (UTC). Deploys upload a git archive, so the commit is usually not known at build time.
 */
function buildId(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (sha && /^[0-9a-f]{7,40}$/i.test(sha)) return sha.slice(0, 7);
  return `b${new Date().toISOString().slice(0, 16).replace(/[-T:]/g, "")}`;
}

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
    // The /evals pages import only its pure record schemas (`@gen/evals/record`).
    "@gen/evals",
    "@gen/telemetry",
  ],
  env: {
    API_ORIGIN: apiOrigin,
    NEXT_PUBLIC_CDN_BASE: cdnBase,
    NEXT_PUBLIC_GEN_BUILD: process.env.NEXT_PUBLIC_GEN_BUILD || buildId(),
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
