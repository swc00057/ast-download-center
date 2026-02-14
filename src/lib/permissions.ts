import path from "path";
import fs from "fs";
import type { UserRole } from "@/lib/auth";
import { DATA_DIR } from "@/lib/data-dir";

const PERMISSIONS_PATH = path.join(DATA_DIR, "permissions.json");

export interface DirectoryPermission {
  path: string;           // e.g. "/shared/photos"
  allowedUsers: number[]; // user IDs with access
  allowedRoles: UserRole[]; // roles with access
  createdAt: string;
  updatedAt: string;
}

interface PermissionsData {
  permissions: DirectoryPermission[];
}

function ensureDir() {
  const dir = path.dirname(PERMISSIONS_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readPermissions(): PermissionsData {
  ensureDir();
  if (!fs.existsSync(PERMISSIONS_PATH)) {
    return { permissions: [] };
  }
  try {
    const raw = fs.readFileSync(PERMISSIONS_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return { permissions: [] };
  }
}

function writePermissions(data: PermissionsData): void {
  ensureDir();
  fs.writeFileSync(PERMISSIONS_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export function getPermissions(): DirectoryPermission[] {
  return readPermissions().permissions;
}

export function getPermission(dirPath: string): DirectoryPermission | undefined {
  const data = readPermissions();
  return data.permissions.find((p) => p.path === dirPath);
}

export function setPermission(
  dirPath: string,
  allowedUsers: number[],
  allowedRoles: UserRole[]
): DirectoryPermission {
  const data = readPermissions();
  const now = new Date().toISOString();
  const existing = data.permissions.find((p) => p.path === dirPath);

  if (existing) {
    existing.allowedUsers = allowedUsers;
    existing.allowedRoles = allowedRoles;
    existing.updatedAt = now;
    writePermissions(data);
    return existing;
  }

  const perm: DirectoryPermission = {
    path: dirPath,
    allowedUsers,
    allowedRoles,
    createdAt: now,
    updatedAt: now,
  };

  data.permissions.push(perm);
  writePermissions(data);
  return perm;
}

export function deletePermission(dirPath: string): boolean {
  const data = readPermissions();
  const before = data.permissions.length;
  data.permissions = data.permissions.filter((p) => p.path !== dirPath);
  if (data.permissions.length === before) return false;
  writePermissions(data);
  return true;
}

/**
 * Check if a user has access to a given path.
 * Admin always has access. If no permission rules exist, all authenticated users have access.
 * For guest users, they only get access to explicitly permitted paths.
 */
export function hasAccess(
  filePath: string,
  userId: number,
  role: UserRole
): boolean {
  // Admin and user roles always have full access
  // Permission rules only restrict guest access
  if (role === "admin" || role === "user") return true;

  // Guest: need explicit permission
  const data = readPermissions();

  const normalizedPath = filePath.startsWith("/") ? filePath : "/" + filePath;
  const parts = normalizedPath.split("/").filter(Boolean);

  let matchedPerm: DirectoryPermission | undefined;
  let matchDepth = -1;

  for (const perm of data.permissions) {
    const permParts = perm.path.split("/").filter(Boolean);

    if (
      permParts.length <= parts.length &&
      permParts.every((p, i) => p === parts[i])
    ) {
      if (permParts.length > matchDepth) {
        matchDepth = permParts.length;
        matchedPerm = perm;
      }
    }
  }

  // Guest users need an explicit permission rule to access
  if (!matchedPerm) return false;

  if (matchedPerm.allowedUsers.includes(userId)) return true;
  if (matchedPerm.allowedRoles.includes(role)) return true;

  return false;
}

/**
 * Check if a user has access to the given directory OR any child path within it.
 * Used to allow guest users to browse parent directories on their way to permitted paths.
 */
export function hasAccessOrChildPermission(
  dirPath: string,
  userId: number,
  role: UserRole
): boolean {
  if (hasAccess(dirPath, userId, role)) return true;
  if (role !== "guest") return false;

  const data = readPermissions();
  const normalized = dirPath === "/" || dirPath === "" ? "/" : dirPath.startsWith("/") ? dirPath : "/" + dirPath;

  return data.permissions.some((perm) => {
    const permPath = perm.path.startsWith("/") ? perm.path : "/" + perm.path;
    const isChild = normalized === "/"
      ? true
      : permPath === normalized || permPath.startsWith(normalized + "/");
    if (!isChild) return false;
    return perm.allowedUsers.includes(userId) || perm.allowedRoles.includes(role);
  });
}

/**
 * Filter a list of paths based on user access.
 */
export function filterAccessiblePaths<T extends { path: string }>(
  items: T[],
  userId: number,
  role: UserRole
): T[] {
  if (role === "admin") return items;
  return items.filter((item) => {
    // For directories, also check if the user has access to any child path
    if ("isDirectory" in item && (item as { isDirectory: boolean }).isDirectory) {
      return hasAccessOrChildPermission(item.path, userId, role);
    }
    return hasAccess(item.path, userId, role);
  });
}
