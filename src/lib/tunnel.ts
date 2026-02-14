import fs from "fs";
import path from "path";
import { DATA_DIR } from "@/lib/data-dir";

const LOG_PATH = process.env.TUNNEL_LOG_PATH || path.join(DATA_DIR, "cloudflared.log");

let cachedUrl: string | null = null;
let cacheTime = 0;
const CACHE_TTL = 60_000; // re-check log every 60s

export function getTunnelUrl(): string | null {
  const now = Date.now();
  if (cachedUrl && now - cacheTime < CACHE_TTL) return cachedUrl;

  try {
    const resolved = path.resolve(LOG_PATH);
    if (!fs.existsSync(resolved)) return null;

    const log = fs.readFileSync(resolved, "utf-8");
    const matches = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g);
    if (matches && matches.length > 0) {
      cachedUrl = matches[matches.length - 1]; // last = most recent
      cacheTime = now;
      return cachedUrl;
    }
  } catch {
    // ignore read errors
  }
  return null;
}

export function isTunnelAvailable(): boolean {
  return getTunnelUrl() !== null;
}
