import path from "path";
import fs from "fs";
import { DATA_DIR } from "@/lib/data-dir";

const DB_PATH = path.join(DATA_DIR, "links.json");

export interface LinkRow {
  id: number;
  code: string;
  path: string;
  created_at: string;
  download_count: number;
  expires_at: string | null;
  max_downloads: number | null;
}

interface LinksData {
  nextId: number;
  links: LinkRow[];
}

function ensureDbDir() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readDb(): LinksData {
  ensureDbDir();
  if (!fs.existsSync(DB_PATH)) {
    return { nextId: 1, links: [] };
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return { nextId: 1, links: [] };
  }
}

function writeDb(data: LinksData): void {
  ensureDbDir();
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export function findLinkByPath(filePath: string): LinkRow | undefined {
  const data = readDb();
  return data.links.find((l) => l.path === filePath);
}

export function findLinkByCode(code: string): LinkRow | undefined {
  const data = readDb();
  return data.links.find((l) => l.code === code);
}

export function createLink(
  code: string,
  filePath: string,
  options?: { expiresInDays?: number; maxDownloads?: number }
): LinkRow {
  const data = readDb();
  let expires_at: string | null = null;
  if (options?.expiresInDays) {
    const d = new Date();
    d.setDate(d.getDate() + options.expiresInDays);
    expires_at = d.toISOString();
  }
  const link: LinkRow = {
    id: data.nextId++,
    code,
    path: filePath,
    created_at: new Date().toISOString(),
    download_count: 0,
    expires_at,
    max_downloads: options?.maxDownloads ?? null,
  };
  data.links.push(link);
  writeDb(data);
  return link;
}

export function isLinkExpired(link: LinkRow): boolean {
  if (link.expires_at && new Date(link.expires_at) < new Date()) return true;
  if (link.max_downloads !== null && link.download_count >= link.max_downloads) return true;
  return false;
}

export function getAllLinks(): LinkRow[] {
  const data = readDb();
  return [...data.links].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function incrementDownloadCount(code: string): void {
  const data = readDb();
  const link = data.links.find((l) => l.code === code);
  if (link) {
    link.download_count++;
    writeDb(data);
  }
}

export function updateLinkPaths(oldPath: string, newPath: string, isDirectory: boolean): void {
  const data = readDb();
  let changed = false;
  for (const link of data.links) {
    if (isDirectory) {
      // Update all links under this directory
      if (link.path === oldPath || link.path.startsWith(oldPath + "/")) {
        link.path = newPath + link.path.slice(oldPath.length);
        changed = true;
      }
    } else {
      if (link.path === oldPath) {
        link.path = newPath;
        changed = true;
      }
    }
  }
  if (changed) writeDb(data);
}

export function deleteLinksByPathPrefix(pathPrefix: string): void {
  const data = readDb();
  const before = data.links.length;
  data.links = data.links.filter(
    (l) => l.path !== pathPrefix && !l.path.startsWith(pathPrefix + "/")
  );
  if (data.links.length !== before) writeDb(data);
}
