import { NextRequest, NextResponse } from "next/server";
import { getFilePath } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import { hasAccess } from "@/lib/permissions";
import { canAccessHiddenPath } from "@/lib/hidden-dirs";
import { logActivity } from "@/lib/activity-log";
import { moveToTrash } from "@/lib/trash";
import fs from "fs";

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { path: itemPath } = body;

    if (!itemPath || typeof itemPath !== "string") {
      return NextResponse.json({ error: "Missing path" }, { status: 400 });
    }

    if (!hasAccess(itemPath, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    if (!canAccessHiddenPath(itemPath, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const absolute = getFilePath(itemPath);

    if (!fs.existsSync(absolute)) {
      return NextResponse.json({ error: "File or folder not found" }, { status: 404 });
    }

    const stat = fs.statSync(absolute);

    // Move to trash instead of permanent deletion
    moveToTrash(absolute, itemPath, session.userId, session.username);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    logActivity(session.userId, session.username, "delete", { path: itemPath, type: stat.isDirectory() ? "directory" : "file" }, ip);

    return NextResponse.json({ message: "Moved to trash" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Access denied")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    return NextResponse.json({ error: `Delete failed: ${message}` }, { status: 500 });
  }
}
