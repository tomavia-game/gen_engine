// What the study scripts share about talking to a site without looking like a bot hammering it.
//
// The live site's pages sit behind Vercel's security checkpoint, which answered 403 to a machine
// that polled pages and /api with plain requests. So:
//   - reads and writes the scripts make THEMSELVES go to the API's own address (the Lambda
//     function URL, `apiUrl` in infra/outputs.json), not through the site's /api rewrite. The
//     pages a headless browser opens keep calling the site, as the product does.
//   - page loads are paced like a person's (`pace`), never looped;
//   - a 403 or 429 from a page, or a page that is not the app (the checkpoint's challenge), stops
//     the run with a clear message (`checkpoint`); it is never retried.
// The Lambda takes the client address from the connection when no forwarding header is present
// (packages/server/src/http.ts clientIp, lambda/api.ts sourceIp), which is this machine's real
// address, the same one the site forwards for its browser. No forwarding header is ever sent.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const LIVE_SITE = "https://gen-engine-ten.vercel.app";

/**
 * Base URL (no trailing slash) for the scripts' own API calls: `--api`, else STUDY_API, else for
 * the live site the API's own address from infra/outputs.json, else the site itself (a local
 * site serves its API in process).
 */
export function apiBase(site, explicit) {
  const strip = (u) => u.replace(/\/+$/, "");
  if (explicit) return strip(explicit);
  if (process.env.STUDY_API) return strip(process.env.STUDY_API);
  if (strip(site) === LIVE_SITE) {
    const f = join(ROOT, "infra/outputs.json");
    try {
      const url = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).apiUrl : null;
      if (url) return strip(url);
    } catch { /* fall through */ }
  }
  return strip(site);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A person's pause between two page loads: 3 to 6 s. */
export const pace = () => sleep(3000 + Math.floor(Math.random() * 3000));

export class CheckpointError extends Error {
  constructor(reason) {
    super(`the site's security checkpoint (or a block) answered instead of the app: ${reason}. Stopping; do not retry from this machine now.`);
    this.exit = 6;
  }
}

/**
 * After a navigation: throws CheckpointError when the page answered 403/429 itself, or when what
 * loaded is not the Next.js app (no /_next/ script: a challenge page).
 */
export async function checkpoint(page, response) {
  const status = response?.status?.();
  if (status === 403 || status === 429) throw new CheckpointError(`HTTP ${status} for ${page.url()}`);
  const app = await page
    .waitForFunction(() => !!document.querySelector('script[src*="/_next/"]'), null, { timeout: 15_000 })
    .then(() => true, () => false);
  if (!app) {
    const title = await page.title().catch(() => "");
    throw new CheckpointError(`no app on ${page.url()} (title "${title}")`);
  }
}

export function watchBlockedFiles(page) {
  let blocked = null;
  page.on("response", (r) => {
    if ((r.status() === 403 || r.status() === 429) && /\/_next\//.test(r.url())) blocked ??= { status: r.status(), url: r.url() };
  });
  return () => {
    if (blocked) throw new CheckpointError(`HTTP ${blocked.status} for the app's own file ${blocked.url}`);
  };
}
