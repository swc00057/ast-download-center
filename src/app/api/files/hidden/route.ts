import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { markDirectoryHidden, unmarkDirectoryHidden, getHiddenDir } from "@/lib/hidden-dirs";
import { getFilePath } from "@/lib/files";
import fs from "fs";

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role === "guest") {
    return NextResponse.json({ error: "Guests cannot manage hidden directories" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { path: dirPath, hidden } = body;

    if (!dirPath || typeof dirPath !== "string") {
      return NextResponse.json({ error: "Missing path" }, { status: 400 });
    }

    if (typeof hidden !== "boolean") {
      return NextResponse.json({ error: "Missing hidden flag" }, { status: 400 });
    }

    // Verify the path exists and is a directory
    const absolute = getFilePath(dirPath);
    if (!fs.existsSync(absolute) || !fs.statSync(absolute).isDirectory()) {
      return NextResponse.json({ error: "Directory not found" }, { status: 404 });
    }

    // For non-admin users, check ownership when unhiding
    if (!hidden && session.role !== "admin") {
      const existing = getHiddenDir(dirPath);
      if (existing && existing.ownerId !== session.userId) {
        return NextResponse.json({ error: "Access denied" }, { status: 403 });
      }
    }

    if (hidden) {
      markDirectoryHidden(dirPath, session.userId);
    } else {
      unmarkDirectoryHidden(dirPath);
    }

    return NextResponse.json({
      message: hidden ? "Directory marked as private" : "Directory marked as public",
      path: dirPath,
      hidden,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Failed: ${message}` }, { status: 500 });
  }
}
