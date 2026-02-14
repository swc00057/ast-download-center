import path from "path";
import fs from "fs";
import type { UserRole } from "@/lib/auth";
import { DATA_DIR } from "@/lib/data-dir";

const HIDDEN_DIRS_PATH = path.join(DATA_DIR, "hidden-dirs.json");

export interface HiddenDir {
  path: string;
  ownerId: number;
  hidden: boolean;
  createdAt: string;
}

interface HiddenDirsData {
  hiddenDirs: HiddenDir[];
}

function ensureDir() {
  const dir = path.dirname(HIDDEN_DIRS_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readHiddenDirs(): HiddenDirsData {
  ensureDir();
  if (!fs.existsSync(HIDDEN_DIRS_PATH)) {
    return { hiddenDirs: [] };
  }
  try {
    const raw = fs.readFileSync(HIDDEN_DIRS_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return { hiddenDirs: [] };
  }
}

function writeHiddenDirs(data: HiddenDirsData): void {
  ensureDir();
  fs.writeFileSync(HIDDEN_DIRS_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export function markDirectoryHidden(dirPath: string, ownerId: number): HiddenDir {
  const data = readHiddenDirs();
  const normalized = dirPath.startsWith("/") ? dirPath : "/" + dirPath;
  const existing = data.hiddenDirs.find((d) => d.path === normalized);
  if (existing) {
    // Preserve original owner — only re-enable hidden flag
    existing.hidden = true;
    writeHiddenDirs(data);
    return existing;
  }

  const entry: HiddenDir = {
    path: normalized,
    ownerId,
    hidden: true,
    createdAt: new Date().toISOString(),
  };
  data.hiddenDirs.push(entry);
  writeHiddenDirs(data);
  return entry;
}

export function unmarkDirectoryHidden(dirPath: string): boolean {
  const data = readHiddenDirs();
  const normalized = dirPath.startsWith("/") ? dirPath : "/" + dirPath;
  const entry = data.hiddenDirs.find((d) => d.path === normalized);
  if (!entry || !entry.hidden) return false;
  entry.hidden = false;
  writeHiddenDirs(data);
  return true;
}

export function getHiddenDir(dirPath: string): HiddenDir | undefined {
  const data = readHiddenDirs();
  const normalized = dirPath.startsWith("/") ? dirPath : "/" + dirPath;
  return data.hiddenDirs.find((d) => d.path === normalized && d.hidden);
}

/**
 * Check if a path is inside a hidden directory (or is one itself).
 * Returns the matching HiddenDir if found.
 */
function findHiddenAncestor(filePath: string): HiddenDir | undefined {
  const data = readHiddenDirs();
  const normalized = filePath.startsWith("/") ? filePath : "/" + filePath;

  for (const hd of data.hiddenDirs) {
    if (!hd.hidden) continue;
    if (normalized === hd.path || normalized.startsWith(hd.path + "/")) {
      return hd;
    }
  }
  return undefined;
}

/**
 * Filter file listing based on hidden directory visibility rules.
 * - admin: sees everything, items inside hidden dirs get isHidden=true
 * - user: sees only their own hidden dirs, others are filtered out
 * - guest: all hidden dirs are filtered out
 */
export function filterHiddenPaths<T extends { path: string; isDirectory?: boolean }>(
  items: T[],
  userId: number,
  role: UserRole
): (T & { isHidden?: boolean })[] {
  const data = readHiddenDirs();
  const activeHidden = data.hiddenDirs.filter((hd) => hd.hidden);
  if (activeHidden.length === 0) return items;

  return items
    .map((item) => {
      const normalized = item.path.startsWith("/") ? item.path : "/" + item.path;

      // Check if this item IS a hidden dir or is INSIDE one
      const hiddenDir = activeHidden.find(
        (hd) => normalized === hd.path || normalized.startsWith(hd.path + "/")
      );

      if (!hiddenDir) return item;

      if (role === "admin") {
        return { ...item, isHidden: true };
      }

      if (role === "user" && hiddenDir.ownerId === userId) {
        return { ...item, isHidden: true };
      }

      // user (not owner) or guest: filter out
      return null;
    })
    .filter((item): item is T & { isHidden?: boolean } => item !== null);
}

/**
 * Check if a user can access a hidden path (for direct URL access prevention).
 * Returns true if path is not hidden, or user has access.
 */
export function canAccessHiddenPath(
  filePath: string,
  userId: number,
  role: UserRole
): boolean {
  const hiddenDir = findHiddenAncestor(filePath);
  if (!hiddenDir) return true; // not hidden

  if (role === "admin") return true;
  if (role === "user" && hiddenDir.ownerId === userId) return true;

  return false;
}

/**
 * Update hidden dir path when renamed/moved.
 */
export function updateHiddenDirPath(oldPath: string, newPath: string): void {
  const data = readHiddenDirs();
  const oldNorm = oldPath.startsWith("/") ? oldPath : "/" + oldPath;
  const newNorm = newPath.startsWith("/") ? newPath : "/" + newPath;
  let changed = false;

  for (const hd of data.hiddenDirs) {
    if (hd.path === oldNorm) {
      hd.path = newNorm;
      changed = true;
    } else if (hd.path.startsWith(oldNorm + "/")) {
      hd.path = newNorm + hd.path.slice(oldNorm.length);
      changed = true;
    }
  }

  if (changed) writeHiddenDirs(data);
}

/**
 * Remove hidden dir metadata when directory is deleted.
 */
export function removeHiddenDirsUnderPath(dirPath: string): void {
  const data = readHiddenDirs();
  const normalized = dirPath.startsWith("/") ? dirPath : "/" + dirPath;
  const before = data.hiddenDirs.length;
  data.hiddenDirs = data.hiddenDirs.filter(
    (hd) => hd.path !== normalized && !hd.path.startsWith(normalized + "/")
  );
  if (data.hiddenDirs.length !== before) writeHiddenDirs(data);
}
