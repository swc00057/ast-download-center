import path from "path";
import fs from "fs";
import { DATA_DIR } from "@/lib/data-dir";
import { nanoid } from "nanoid";

/**
 * Move a file/directory across mount points safely.
 * Tries fs.renameSync first (fast, same-mount), falls back to copy+delete (cross-mount).
 */
function safeMove(src: string, dest: string, isDirectory: boolean): void {
  try {
    fs.renameSync(src, dest);
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as NodeJS.ErrnoException).code === "EXDEV") {
      // Cross-device move: copy then delete
      if (isDirectory) {
        fs.cpSync(src, dest, { recursive: true });
        fs.rmSync(src, { recursive: true, force: true });
      } else {
        fs.copyFileSync(src, dest);
        fs.unlinkSync(src);
      }
    } else {
      throw err;
    }
  }
}

const TRASH_META_PATH = path.join(DATA_DIR, "trash.json");
const TRASH_FILES_DIR = path.join(DATA_DIR, "trash-files");

const RETENTION_DAYS = 30;

export interface TrashItem {
  id: string;
  originalPath: string;
  trashName: string;
  isDirectory: boolean;
  size: number;
  deletedBy: number;
  deletedByUsername: string;
  deletedAt: string;
  expiresAt: string;
}

interface TrashData {
  items: TrashItem[];
}

function ensureTrashDir() {
  if (!fs.existsSync(TRASH_FILES_DIR)) {
    fs.mkdirSync(TRASH_FILES_DIR, { recursive: true });
  }
}

function readTrashData(): TrashData {
  if (!fs.existsSync(TRASH_META_PATH)) {
    return { items: [] };
  }
  try {
    const raw = fs.readFileSync(TRASH_META_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return { items: [] };
  }
}

function writeTrashData(data: TrashData): void {
  const dir = path.dirname(TRASH_META_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(TRASH_META_PATH, JSON.stringify(data, null, 2), "utf-8");
}

function getDirSize(dirPath: string): number {
  let total = 0;
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        total += getDirSize(fullPath);
      } else {
        try {
          total += fs.statSync(fullPath).size;
        } catch {
          // skip inaccessible files
        }
      }
    }
  } catch {
    // skip inaccessible directories
  }
  return total;
}

export function moveToTrash(
  absolutePath: string,
  relativePath: string,
  userId: number,
  username: string
): TrashItem {
  ensureTrashDir();

  const stat = fs.statSync(absolutePath);
  const isDirectory = stat.isDirectory();
  const size = isDirectory ? getDirSize(absolutePath) : stat.size;

  const id = nanoid(8);
  const originalName = path.basename(absolutePath);
  const trashName = `${id}_${originalName}`;
  const trashPath = path.join(TRASH_FILES_DIR, trashName);

  const now = new Date();
  const expiresAt = new Date(now);
  expiresAt.setDate(expiresAt.getDate() + RETENTION_DAYS);

  // Move file/directory to trash (cross-mount safe)
  safeMove(absolutePath, trashPath, isDirectory);

  const item: TrashItem = {
    id,
    originalPath: relativePath,
    trashName,
    isDirectory,
    size,
    deletedBy: userId,
    deletedByUsername: username,
    deletedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  const data = readTrashData();
  data.items.push(item);
  writeTrashData(data);

  return item;
}

export function restoreFromTrash(trashId: string, filesRoot: string): { restoredPath: string } {
  const data = readTrashData();
  const itemIndex = data.items.findIndex((i) => i.id === trashId);
  if (itemIndex === -1) {
    throw new Error("Trash item not found");
  }

  const item = data.items[itemIndex];
  const trashPath = path.join(TRASH_FILES_DIR, item.trashName);

  if (!fs.existsSync(trashPath)) {
    // File gone from trash dir — remove metadata
    data.items.splice(itemIndex, 1);
    writeTrashData(data);
    throw new Error("File no longer exists in trash");
  }

  // Determine restore destination
  const destDir = path.join(filesRoot, path.dirname(item.originalPath));
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  let destPath = path.join(filesRoot, item.originalPath);
  let restoredRelativePath = item.originalPath;

  // Handle name conflict
  if (fs.existsSync(destPath)) {
    const ext = path.extname(item.originalPath);
    const baseName = path.basename(item.originalPath, ext);
    const dirName = path.dirname(item.originalPath);
    let counter = 1;
    while (fs.existsSync(destPath)) {
      const newName = `${baseName} (${counter})${ext}`;
      restoredRelativePath = path.join(dirName, newName);
      destPath = path.join(filesRoot, restoredRelativePath);
      counter++;
    }
  }

  safeMove(trashPath, destPath, item.isDirectory);

  data.items.splice(itemIndex, 1);
  writeTrashData(data);

  return { restoredPath: restoredRelativePath };
}

export function permanentlyDelete(trashId: string): void {
  const data = readTrashData();
  const itemIndex = data.items.findIndex((i) => i.id === trashId);
  if (itemIndex === -1) {
    throw new Error("Trash item not found");
  }

  const item = data.items[itemIndex];
  const trashPath = path.join(TRASH_FILES_DIR, item.trashName);

  if (fs.existsSync(trashPath)) {
    if (item.isDirectory) {
      fs.rmSync(trashPath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(trashPath);
    }
  }

  data.items.splice(itemIndex, 1);
  writeTrashData(data);
}

export function emptyTrash(): number {
  const data = readTrashData();
  const count = data.items.length;

  for (const item of data.items) {
    const trashPath = path.join(TRASH_FILES_DIR, item.trashName);
    try {
      if (fs.existsSync(trashPath)) {
        if (item.isDirectory) {
          fs.rmSync(trashPath, { recursive: true, force: true });
        } else {
          fs.unlinkSync(trashPath);
        }
      }
    } catch {
      // continue deleting others
    }
  }

  data.items = [];
  writeTrashData(data);
  return count;
}

export function purgeExpired(): number {
  const data = readTrashData();
  const now = new Date();
  const expired = data.items.filter((i) => new Date(i.expiresAt) < now);

  if (expired.length === 0) return 0;

  for (const item of expired) {
    const trashPath = path.join(TRASH_FILES_DIR, item.trashName);
    try {
      if (fs.existsSync(trashPath)) {
        if (item.isDirectory) {
          fs.rmSync(trashPath, { recursive: true, force: true });
        } else {
          fs.unlinkSync(trashPath);
        }
      }
    } catch {
      // continue
    }
  }

  const expiredIds = new Set(expired.map((i) => i.id));
  data.items = data.items.filter((i) => !expiredIds.has(i.id));
  writeTrashData(data);

  return expired.length;
}

export function getTrashItems(): TrashItem[] {
  purgeExpired();
  const data = readTrashData();
  return [...data.items].sort(
    (a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime()
  );
}

export function getTrashCount(): number {
  const data = readTrashData();
  // Quick purge check
  const now = new Date();
  const activeItems = data.items.filter((i) => new Date(i.expiresAt) >= now);
  return activeItems.length;
}
