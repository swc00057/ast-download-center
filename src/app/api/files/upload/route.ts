import { NextRequest, NextResponse } from "next/server";
import { getFilePath } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import { hasAccess } from "@/lib/permissions";
import { canAccessHiddenPath } from "@/lib/hidden-dirs";
import { logActivity } from "@/lib/activity-log";
import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const targetPath = url.searchParams.get("path") || "/";
    const filename = url.searchParams.get("filename");

    if (!filename) {
      return NextResponse.json({ error: "No filename provided" }, { status: 400 });
    }

    if (!hasAccess(targetPath, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    if (!canAccessHiddenPath(targetPath, session.userId, session.role)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const targetDir = getFilePath(targetPath);

    if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
      return NextResponse.json({ error: "Target directory not found" }, { status: 404 });
    }

    const fileDest = path.join(targetDir, filename);
    const resolvedDest = path.resolve(fileDest);
    if (!resolvedDest.startsWith(targetDir)) {
      return NextResponse.json(
        { error: "Invalid filename", results: [{ name: filename, size: 0, success: false, error: "Invalid filename" }] },
        { status: 400 }
      );
    }

    const body = request.body;
    if (!body) {
      return NextResponse.json({ error: "No file data" }, { status: 400 });
    }

    // Stream request body directly to disk — zero buffering
    const nodeStream = Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]);
    const writeStream = fs.createWriteStream(resolvedDest);

    try {
      await pipeline(nodeStream, writeStream);
    } catch (err) {
      // Clean up partial file on failure
      if (fs.existsSync(resolvedDest)) {
        fs.unlinkSync(resolvedDest);
      }
      throw err;
    }

    const stat = fs.statSync(resolvedDest);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    logActivity(session.userId, session.username, "upload", { path: targetPath, fileName: filename, size: stat.size }, ip);

    return NextResponse.json({
      message: "1/1 files uploaded",
      results: [{ name: filename, size: stat.size, success: true }],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Upload failed: ${message}` }, { status: 500 });
  }
}
