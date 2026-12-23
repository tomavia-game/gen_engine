import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

function readInfraOutputs(): Record<string, unknown> {
  const file = resolve(process.cwd(), "../../infra/outputs.json");
  if (!existsSync(file)) return {};
  try {
    const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (Array.isArray(raw)) {
      return Object.fromEntries(
        raw.map((o: { OutputKey?: string; OutputValue?: string }) => [o.OutputKey ?? "", o.OutputValue]),
      );
    }
    return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function pickUrl(outputs: Record<string, unknown>, pattern: RegExp): string | undefined {
  for (const [key, value] of Object.entries(outputs)) {
    if (pattern.test(key) && typeof value === "string" && /^https?:\/\//.test(value)) return value;
  }
  return undefined;
}

const trimSlash = (s: string | undefined) => (s ? s.replace(/\/+$/, "") : "");

const outputs = readInfraOutputs();
const mock = process.env.NEXT_PUBLIC_MOCK_API === "1";
const isDev = process.env.NODE_ENV === "development";
const explicitOrigin = process.env.API_ORIGIN === "local" ? "" : process.env.API_ORIGIN;
const apiOrigin = mock || process.env.API_ORIGIN === "local"
  ? ""
  : trimSlash(explicitOrigin || (isDev ? undefined : pickUrl(outputs, /api/i)));
const cdnBase = trimSlash(process.env.NEXT_PUBLIC_CDN_BASE || pickUrl(outputs, /cdn|cloudfront|distribution/i));

function buildId(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (sha && /^[0-9a-f]{7,40}$/i.test(sha)) return sha.slice(0, 7);
  return `b${new Date().toISOString().slice(0, 16).replace(/[-T:]/g, "")}`;
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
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
    "@gen/evals",
    "@gen/telemetry",
  ],
  env: {
    API_ORIGIN: apiOrigin,
    NEXT_PUBLIC_CDN_BASE: cdnBase,
    NEXT_PUBLIC_GEN_BUILD: process.env.NEXT_PUBLIC_GEN_BUILD || buildId(),
  },
  outputFileTracingIncludes: {
    "/g/[id]/opengraph-image": ["./assets/fonts/**"],
  },
  async rewrites() {
    if (!apiOrigin) return [];
    return { beforeFiles: [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }], afterFiles: [], fallback: [] };
  },
};

export default nextConfig;
