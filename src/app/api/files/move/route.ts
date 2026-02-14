import { NextRequest, NextResponse } from "next/server";
import { getFilePath } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import { hasAccess } from "@/lib/permissions";
import { canAccessHiddenPath, updateHiddenDirPath, removeHiddenDirsUnderPath } from "@/lib/hidden-dirs";
import { deleteLinksByPathPrefix } from "@/lib/db";
import { logActivity } from "@/lib/activity-log";
import fs from "fs";
import path from "path";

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
    const dstPath = path.join(dstDir, fileName);

    // Prevent moving into itself
    const resolvedSrc = path.resolve(srcAbsolute);
    const resolvedDst = path.resolve(dstPath);
    if (resolvedDst.startsWith(resolvedSrc + "/") || resolvedSrc === resolvedDst) {
      return NextResponse.json({ error: "Cannot move into itself" }, { status: 400 });
    }

    // Prevent path traversal
    if (!resolvedDst.startsWith(path.resolve(dstDir))) {
      return NextResponse.json({ error: "Invalid target" }, { status: 400 });
    }

    if (fs.existsSync(dstPath)) {
      if (overwrite) {
        // Clean up links and hidden dirs for the target before overwriting
        const targetRelative = targetDir === "/" ? `/${fileName}` : `${targetDir}/${fileName}`;
        deleteLinksByPathPrefix(targetRelative);
        removeHiddenDirsUnderPath(targetRelative);
        fs.rmSync(dstPath, { recursive: true, force: true });
      } else {
        return NextResponse.json(
          { error: "File already exists at destination", conflictName: fileName },
          { status: 409 }
        );
      }
    }

    fs.renameSync(srcAbsolute, dstPath);

    // Update hidden dir paths after move
    const newRelative = targetDir === "/" ? `/${fileName}` : `${targetDir}/${fileName}`;
    updateHiddenDirPath(sourcePath, newRelative);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    logActivity(session.userId, session.username, "move", { oldPath: sourcePath, newPath: newRelative }, ip);

    return NextResponse.json({ message: "Moved successfully" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Move failed: ${message}` }, { status: 500 });
  }
}
