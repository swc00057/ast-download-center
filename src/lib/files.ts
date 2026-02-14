import fs from "fs";
import path from "path";
import { hasAccess, hasAccessOrChildPermission, filterAccessiblePaths } from "@/lib/permissions";
import { filterHiddenPaths, canAccessHiddenPath } from "@/lib/hidden-dirs";
import type { UserRole } from "@/lib/auth";

if (!process.env.FILES_ROOT) {
  throw new Error("FILES_ROOT environment variable is required");
}
export const FILES_ROOT = process.env.FILES_ROOT;
const APP_DIR_NAME = process.env.APP_DIR_NAME || "download-center";

const EXCLUDED_DIRS = new Set([APP_DIR_NAME, "web_images", "@eaDir", "@tmp", "#recycle"]);

export interface FileEntry {
  name: string;
  size: number;
  modifiedAt: string;
  isDirectory: boolean;
  extension: string | null;
  path: string;
  isHidden?: boolean;
}

export interface DirStats {
  totalFiles: number;
  totalFolders: number;
  totalSize: number;
}

export interface DirListing {
  files: FileEntry[];
  stats: DirStats;
}

function isHidden(name: string): boolean {
  return name.startsWith(".");
}

function resolveAndValidate(relativePath: string): string {
  const absolute = path.resolve(FILES_ROOT, relativePath.replace(/^\/+/, ""));
  const real = fs.realpathSync(absolute);
  const rootReal = fs.realpathSync(FILES_ROOT);
  if (!real.startsWith(rootReal)) {
    throw new Error("Access denied: path outside root");
  }
  return real;
}

export function listDirectory(relativePath: string): DirListing {
  const dirPath = resolveAndValidate(relativePath);
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  const isRoot = path.resolve(FILES_ROOT) === dirPath ||
                 fs.realpathSync(FILES_ROOT) === dirPath;

  let totalFiles = 0;
  let totalFolders = 0;
  let totalSize = 0;

  const files: FileEntry[] = [];

  for (const entry of entries) {
    if (EXCLUDED_DIRS.has(entry.name)) continue;

    const fullPath = path.join(dirPath, entry.name);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      continue;
    }

    const isDir = entry.isDirectory();
    const ext = isDir ? null : path.extname(entry.name).slice(1).toLowerCase() || null;
    const rootReal = fs.realpathSync(FILES_ROOT);
    const relPath = "/" + path.relative(rootReal, fullPath);

    if (isDir) {
      totalFolders++;
    } else {
      totalFiles++;
      totalSize += stat.size;
    }

    files.push({
      name: entry.name,
      size: stat.size,
      modifiedAt: stat.mtime.toISOString(),
      isDirectory: isDir,
      extension: ext,
      path: relPath,
    });
  }

  files.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return { files, stats: { totalFiles, totalFolders, totalSize } };
}

export function getFilePath(relativePath: string): string {
  return resolveAndValidate(relativePath);
}

export function fileExists(relativePath: string): boolean {
  try {
    const p = resolveAndValidate(relativePath);
    return fs.existsSync(p) && fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

export function searchFiles(query: string, relativePath: string = "/"): FileEntry[] {
  const rootReal = fs.realpathSync(FILES_ROOT);
  const searchRoot = resolveAndValidate(relativePath);
  const lowerQuery = query.toLowerCase();
  const results: FileEntry[] = [];

  function walk(dir: string) {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    const isRoot = fs.realpathSync(dir) === rootReal;

    for (const entry of entries) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;

      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
      } else {
        if (entry.name.toLowerCase().includes(lowerQuery)) {
          let stat: fs.Stats;
          try {
            stat = fs.statSync(fullPath);
          } catch {
            continue;
          }
          const ext = path.extname(entry.name).slice(1).toLowerCase() || null;
          const relPath = "/" + path.relative(rootReal, fullPath);

          results.push({
            name: entry.name,
            size: stat.size,
            modifiedAt: stat.mtime.toISOString(),
            isDirectory: false,
            extension: ext,
            path: relPath,
          });
        }
      }
    }
  }

  walk(searchRoot);
  return results;
}

export function listDirectoryFiltered(
  relativePath: string,
  userId: number,
  role: UserRole
): DirListing {
  // Check access to the directory itself (or any child for guest users)
  if (!hasAccessOrChildPermission(relativePath, userId, role)) {
    return { files: [], stats: { totalFiles: 0, totalFolders: 0, totalSize: 0 } };
  }

  const listing = listDirectory(relativePath);
  const accessFiltered = filterAccessiblePaths(listing.files, userId, role);
  const filtered = filterHiddenPaths(accessFiltered, userId, role);

  let totalFiles = 0;
  let totalFolders = 0;
  let totalSize = 0;

  for (const f of filtered) {
    if (f.isDirectory) {
      totalFolders++;
    } else {
      totalFiles++;
      totalSize += f.size;
    }
  }

  return { files: filtered, stats: { totalFiles, totalFolders, totalSize } };
}

export function searchFilesFiltered(
  query: string,
  relativePath: string,
  userId: number,
  role: UserRole
): FileEntry[] {
  if (!hasAccess(relativePath, userId, role)) {
    return [];
  }
  const results = searchFiles(query, relativePath);
  const accessFiltered = filterAccessiblePaths(results, userId, role);
  return filterHiddenPaths(accessFiltered, userId, role);
}

export function canAccessFile(
  relativePath: string,
  userId: number,
  role: UserRole
): boolean {
  return hasAccess(relativePath, userId, role) && canAccessHiddenPath(relativePath, userId, role);
}

export function getFileIcon(extension: string | null): string {
  if (!extension) return "folder";

  const iconMap: Record<string, string> = {
    // Images
    jpg: "image",
    jpeg: "image",
    png: "image",
    gif: "image",
    svg: "image",
    webp: "image",
    bmp: "image",
    ico: "image",
    tiff: "image",
    // Video
    mp4: "video",
    avi: "video",
    mkv: "video",
    mov: "video",
    wmv: "video",
    flv: "video",
    webm: "video",
    // Audio
    mp3: "music",
    wav: "music",
    flac: "music",
    aac: "music",
    ogg: "music",
    wma: "music",
    // Archives
    zip: "archive",
    rar: "archive",
    "7z": "archive",
    tar: "archive",
    gz: "archive",
    bz2: "archive",
    xz: "archive",
    // Documents
    pdf: "file-text",
    doc: "file-text",
    docx: "file-text",
    txt: "file-text",
    rtf: "file-text",
    odt: "file-text",
    // Spreadsheets
    xls: "sheet",
    xlsx: "sheet",
    csv: "sheet",
    ods: "sheet",
    // Presentations
    ppt: "presentation",
    pptx: "presentation",
    odp: "presentation",
    // Code
    js: "file-code",
    ts: "file-code",
    jsx: "file-code",
    tsx: "file-code",
    py: "file-code",
    java: "file-code",
    c: "file-code",
    cpp: "file-code",
    h: "file-code",
    go: "file-code",
    rs: "file-code",
    rb: "file-code",
    php: "file-code",
    swift: "file-code",
    kt: "file-code",
    sh: "file-code",
    bash: "file-code",
    // Config
    json: "file-json",
    xml: "file-code",
    yaml: "file-code",
    yml: "file-code",
    toml: "file-code",
    ini: "file-code",
    // Markdown
    md: "file-text",
    // Disk images
    iso: "disc",
    img: "disc",
    bin: "disc",
    // Executables
    exe: "file-cog",
    msi: "file-cog",
    dmg: "file-cog",
    deb: "file-cog",
    rpm: "file-cog",
    apk: "file-cog",
    // Fonts
    ttf: "type",
    otf: "type",
    woff: "type",
    woff2: "type",
    // Database
    db: "database",
    sqlite: "database",
    sql: "database",
  };

  return iconMap[extension] || "file";
}
