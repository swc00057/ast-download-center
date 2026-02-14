import { NextRequest, NextResponse } from "next/server";
import { getFilePath, FILES_ROOT } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import { hasAccess } from "@/lib/permissions";
import { logActivity } from "@/lib/activity-log";
import { markDirectoryHidden } from "@/lib/hidden-dirs";
import fs from "fs";
import path from "path";

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { path: parentPath, name, hidden } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ error: "Missing folder name" }, { status: 400 });
    }

    if (/[/\\<>:"|?*\x00-\x1f]/.test(name)) {
      return NextResponse.json({ error: "Invalid folder name" }, { status: 400 });
    }

    const targetPath = parentPath || "/";
    if (!hasAccess(targetPath, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const parentDir = getFilePath(targetPath);

    if (!fs.existsSync(parentDir) || !fs.statSync(parentDir).isDirectory()) {
      return NextResponse.json({ error: "Parent directory not found" }, { status: 404 });
    }

    const newDir = path.join(parentDir, name);
    const resolved = path.resolve(newDir);
    if (!resolved.startsWith(parentDir)) {
      return NextResponse.json({ error: "Invalid folder name" }, { status: 400 });
    }

    if (fs.existsSync(newDir)) {
      return NextResponse.json({ error: "Folder already exists" }, { status: 409 });
    }

    fs.mkdirSync(newDir, { recursive: true });

    // Mark as hidden if requested (admin/user only, guest can't create hidden dirs)
    if (hidden && session.role !== "guest") {
      const rootReal = fs.realpathSync(FILES_ROOT);
      const relPath = "/" + path.relative(rootReal, path.resolve(newDir));
      markDirectoryHidden(relPath, session.userId);
    }

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    logActivity(session.userId, session.username, "mkdir", { path: targetPath, name, hidden: !!hidden }, ip);

    return NextResponse.json({ message: "Folder created", name }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Failed to create folder: ${message}` }, { status: 500 });
  }
}
