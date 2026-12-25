import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const LIVE_SITE = "https://gen-engine-ten.vercel.app";

export function apiBase(site, explicit) {
  const strip = (u) => u.replace(/\/+$/, "");
  if (explicit) return strip(explicit);
  if (process.env.STUDY_API) return strip(process.env.STUDY_API);
  if (strip(site) === LIVE_SITE) {
    const f = join(ROOT, "infra/outputs.json");
    try {
      const url = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).apiUrl : null;
      if (url) return strip(url);
    } catch { }
  }
  return strip(site);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const pace = () => sleep(3000 + Math.floor(Math.random() * 3000));

export class CheckpointError extends Error {
  constructor(reason) {
    super(`the site's security checkpoint (or a block) answered instead of the app: ${reason}. Stopping; do not retry from this machine now.`);
    this.exit = 6;
  }
}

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
