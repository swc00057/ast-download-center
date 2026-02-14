import path from "path";
import fs from "fs";
import { DATA_DIR } from "@/lib/data-dir";

const ACTIVITY_DIR = path.join(DATA_DIR, "activity");

export type ActivityAction =
  | "login"
  | "logout"
  | "download"
  | "upload"
  | "delete"
  | "mkdir"
  | "rename"
  | "share"
  | "user_create"
  | "user_delete"
  | "user_role_change"
  | "permission_change"
  | "copy"
  | "move"
  | "restore";

export interface ActivityEntry {
  id: string;
  timestamp: string;
  userId: number;
  username: string;
  action: ActivityAction;
  details: Record<string, string | number | boolean>;
  ip?: string;
}

interface ActivityData {
  entries: ActivityEntry[];
}

function ensureDir() {
  if (!fs.existsSync(ACTIVITY_DIR)) {
    fs.mkdirSync(ACTIVITY_DIR, { recursive: true });
  }
}

function getFilePath(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return path.join(ACTIVITY_DIR, `${year}-${month}.json`);
}

function readActivityFile(filePath: string): ActivityData {
  if (!fs.existsSync(filePath)) {
    return { entries: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw);
  } catch {
    return { entries: [] };
  }
}

function writeActivityFile(filePath: string, data: ActivityData): void {
  ensureDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

let idCounter = 0;

function generateId(): string {
  const now = Date.now();
  idCounter = (idCounter + 1) % 10000;
  return `${now}-${String(idCounter).padStart(4, "0")}`;
}

export function logActivity(
  userId: number,
  username: string,
  action: ActivityAction,
  details: Record<string, string | number | boolean> = {},
  ip?: string
): ActivityEntry {
  const now = new Date();
  const filePath = getFilePath(now);
  const data = readActivityFile(filePath);

  const entry: ActivityEntry = {
    id: generateId(),
    timestamp: now.toISOString(),
    userId,
    username,
    action,
    details,
    ...(ip && { ip }),
  };

  data.entries.push(entry);
  writeActivityFile(filePath, data);
  return entry;
}

export interface ActivityQuery {
  page?: number;
  limit?: number;
  action?: ActivityAction;
  userId?: number;
  from?: string; // ISO date string
  to?: string;   // ISO date string
}

export interface ActivityResult {
  entries: ActivityEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function queryActivity(query: ActivityQuery = {}): ActivityResult {
  ensureDir();
  const { page = 1, limit = 50, action, userId, from, to } = query;

  // Collect all activity files
  const files: string[] = [];
  try {
    const dirEntries = fs.readdirSync(ACTIVITY_DIR);
    for (const entry of dirEntries) {
      if (entry.endsWith(".json")) {
        files.push(path.join(ACTIVITY_DIR, entry));
      }
    }
  } catch {
    return { entries: [], total: 0, page, limit, totalPages: 0 };
  }

  // Sort files by name descending (newest first)
  files.sort((a, b) => b.localeCompare(a));

  // Collect all entries
  let allEntries: ActivityEntry[] = [];
  for (const file of files) {
    const data = readActivityFile(file);
    allEntries.push(...data.entries);
  }

  // Sort by timestamp descending
  allEntries.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  // Apply filters
  if (action) {
    allEntries = allEntries.filter((e) => e.action === action);
  }
  if (userId !== undefined) {
    allEntries = allEntries.filter((e) => e.userId === userId);
  }
  if (from) {
    const fromTime = new Date(from).getTime();
    allEntries = allEntries.filter(
      (e) => new Date(e.timestamp).getTime() >= fromTime
    );
  }
  if (to) {
    const toTime = new Date(to).getTime();
    allEntries = allEntries.filter(
      (e) => new Date(e.timestamp).getTime() <= toTime
    );
  }

  const total = allEntries.length;
  const totalPages = Math.ceil(total / limit);
  const offset = (page - 1) * limit;
  const entries = allEntries.slice(offset, offset + limit);

  return { entries, total, page, limit, totalPages };
}
