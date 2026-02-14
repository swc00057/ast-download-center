import { NextRequest, NextResponse } from "next/server";
import { getFilePath, fileExists, canAccessFile } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import { logActivity } from "@/lib/activity-log";
import fs from "fs";
import path from "path";

export async function GET(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const filePath = searchParams.get("path");

  if (!filePath) {
    return NextResponse.json({ error: "Missing path parameter" }, { status: 400 });
  }

  if (!canAccessFile(filePath, session.userId, session.role)) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  if (!fileExists(filePath)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  try {
    const absolutePath = getFilePath(filePath);
    const stat = fs.statSync(absolutePath);
    const fileName = path.basename(absolutePath);

    const nodeStream = fs.createReadStream(absolutePath);
    const webStream = new ReadableStream({
      start(controller) {
        nodeStream.on("data", (chunk: string | Buffer) => {
          const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
          controller.enqueue(new Uint8Array(buf));
        });
        nodeStream.on("end", () => {
          controller.close();
        });
        nodeStream.on("error", (err) => {
          controller.error(err);
        });
      },
      cancel() {
        nodeStream.destroy();
      },
    });

    const encodedName = encodeURIComponent(fileName);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    logActivity(session.userId, session.username, "download", { path: filePath, fileName, size: stat.size }, ip);

    return new NextResponse(webStream, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodedName}"; filename*=UTF-8''${encodedName}`,
        "Content-Length": stat.size.toString(),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Access denied")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to download file" }, { status: 500 });
  }
}
