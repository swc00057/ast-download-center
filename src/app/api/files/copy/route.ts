import { NextRequest, NextResponse } from "next/server";
import { getFilePath } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import { hasAccess } from "@/lib/permissions";
import { canAccessHiddenPath } from "@/lib/hidden-dirs";
import { logActivity } from "@/lib/activity-log";
import fs from "fs";
import path from "path";

function generateCopyName(dir: string, baseName: string, isDir: boolean): string {
  const ext = isDir ? "" : path.extname(baseName);
  const nameWithoutExt = isDir ? baseName : baseName.slice(0, baseName.length - ext.length);

  // Check if name already has a copy number pattern like "name (1)"
  const copyMatch = nameWithoutExt.match(/^(.+?) \((\d+)\)$/);
  const coreName = copyMatch ? copyMatch[1] : nameWithoutExt;
  let num = copyMatch ? parseInt(copyMatch[2], 10) + 1 : 1;

  let candidate: string;
  do {
    candidate = `${coreName} (${num})${ext}`;
    num++;
  } while (fs.existsSync(path.join(dir, candidate)));

  return candidate;
}

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { sourcePath, targetDir, overwrite } = body;

    if (!sourcePath || targetDir === undefined || targetDir === null) {
      return NextResponse.json({ error: "Missing sourcePath or targetDir" }, { status: 400 });
    }

    // Check access to source parent directory
    const sourceParent = sourcePath.split("/").slice(0, -1).join("/") || "/";
    if (!hasAccess(sourceParent, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Check access to target directory
    if (!hasAccess(targetDir, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Check hidden path access for source and target
    if (!canAccessHiddenPath(sourcePath, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    if (!canAccessHiddenPath(targetDir, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const srcAbsolute = getFilePath(sourcePath);
    const dstDir = getFilePath(targetDir);

    if (!fs.existsSync(srcAbsolute)) {
      return NextResponse.json({ error: "Source not found" }, { status: 404 });
    }

    if (!fs.existsSync(dstDir) || !fs.statSync(dstDir).isDirectory()) {
      return NextResponse.json({ error: "Target directory not found" }, { status: 404 });
    }

    const fileName = path.basename(srcAbsolute);
    const isDir = fs.statSync(srcAbsolute).isDirectory();

    // Prevent copying a directory into itself
    const resolvedSrc = path.resolve(srcAbsolute);
    const resolvedDstDir = path.resolve(dstDir);
    if (isDir && (resolvedDstDir.startsWith(resolvedSrc + "/") || resolvedSrc === resolvedDstDir)) {
      return NextResponse.json({ error: "Cannot copy into itself" }, { status: 400 });
    }

    let dstPath: string;
    let finalName: string;

    // Same folder copy: auto-generate name
    if (path.dirname(resolvedSrc) === resolvedDstDir) {
      finalName = generateCopyName(dstDir, fileName, isDir);
      dstPath = path.join(dstDir, finalName);
    } else {
      finalName = fileName;
      dstPath = path.join(dstDir, fileName);

      if (fs.existsSync(dstPath)) {
        if (overwrite) {
          // Remove existing target before copy
          fs.rmSync(dstPath, { recursive: true, force: true });
        } else {
          return NextResponse.json(
            { error: "File already exists at destination", conflictName: fileName },
            { status: 409 }
          );
        }
      }
    }

    // Prevent path traversal
    if (!path.resolve(dstPath).startsWith(path.resolve(dstDir))) {
      return NextResponse.json({ error: "Invalid target" }, { status: 400 });
    }

    fs.cpSync(srcAbsolute, dstPath, { recursive: true });

    const newRelative = targetDir === "/" ? `/${finalName}` : `${targetDir}/${finalName}`;
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    logActivity(session.userId, session.username, "copy", { sourcePath, targetPath: newRelative }, ip);

    return NextResponse.json({ message: "Copied successfully", name: finalName });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Copy failed: ${message}` }, { status: 500 });
  }
}
