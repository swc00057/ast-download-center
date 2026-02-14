import { NextRequest, NextResponse } from "next/server";
import { getFilePath } from "@/lib/files";
import { updateLinkPaths } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";
import { hasAccess } from "@/lib/permissions";
import { canAccessHiddenPath, updateHiddenDirPath } from "@/lib/hidden-dirs";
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
    const { path: itemPath, newName } = body;

    if (!itemPath || typeof itemPath !== "string") {
      return NextResponse.json({ error: "Missing path" }, { status: 400 });
    }

    if (!newName || typeof newName !== "string") {
      return NextResponse.json({ error: "Missing new name" }, { status: 400 });
    }

    if (/[/\\<>:"|?*\x00-\x1f]/.test(newName)) {
      return NextResponse.json({ error: "Invalid name" }, { status: 400 });
    }

    if (!hasAccess(itemPath, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    if (!canAccessHiddenPath(itemPath, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const oldAbsolute = getFilePath(itemPath);

    if (!fs.existsSync(oldAbsolute)) {
      return NextResponse.json({ error: "File or folder not found" }, { status: 404 });
    }

    const parentDir = path.dirname(oldAbsolute);
    const newAbsolute = path.join(parentDir, newName);
    const resolved = path.resolve(newAbsolute);
    if (!resolved.startsWith(parentDir)) {
      return NextResponse.json({ error: "Invalid name" }, { status: 400 });
    }

    if (fs.existsSync(newAbsolute)) {
      return NextResponse.json({ error: "A file or folder with that name already exists" }, { status: 409 });
    }

    fs.renameSync(oldAbsolute, newAbsolute);

    // Update short links: replace old path prefix with new path
    const oldRelative = itemPath.startsWith("/") ? itemPath : "/" + itemPath;
    const parentRelative = path.dirname(oldRelative);
    const newRelative = parentRelative === "/" ? "/" + newName : parentRelative + "/" + newName;

    const isDir = fs.statSync(newAbsolute).isDirectory();
    updateLinkPaths(oldRelative, newRelative, isDir);
    updateHiddenDirPath(oldRelative, newRelative);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    logActivity(session.userId, session.username, "rename", { oldPath: oldRelative, newPath: newRelative }, ip);

    return NextResponse.json({ message: "Renamed successfully", oldPath: oldRelative, newPath: newRelative });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Access denied")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    return NextResponse.json({ error: `Rename failed: ${message}` }, { status: 500 });
  }
}
