import { NextRequest, NextResponse } from "next/server";
import { getFilePath, canAccessFile } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import archiver from "archiver";
import fs from "fs";
import path from "path";

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { paths } = await request.json();

    if (!Array.isArray(paths) || paths.length === 0) {
      return NextResponse.json(
        { error: "paths array is required and must not be empty" },
        { status: 400 }
      );
    }

    if (paths.length > 100) {
      return NextResponse.json(
        { error: "Maximum 100 files per ZIP download" },
        { status: 400 }
      );
    }

    // Validate all paths have access
    for (const p of paths) {
      if (typeof p !== "string") {
        return NextResponse.json({ error: "Invalid path in array" }, { status: 400 });
      }
      if (!canAccessFile(p, session.userId, session.role)) {
        return NextResponse.json(
          { error: `Access denied: ${p}` },
          { status: 403 }
        );
      }
    }

    // Create archive stream
    const archive = archiver("zip", { zlib: { level: 5 } });

    // Add files/directories to archive
    for (const p of paths) {
      let absolutePath: string;
      try {
        absolutePath = getFilePath(p);
      } catch {
        continue; // Skip invalid paths
      }

      const stat = fs.statSync(absolutePath);
      const name = path.basename(absolutePath);

      if (stat.isDirectory()) {
        archive.directory(absolutePath, name);
      } else {
        archive.file(absolutePath, { name });
      }
    }

    // Convert Node stream to web ReadableStream
    const webStream = new ReadableStream({
      start(controller) {
        archive.on("data", (chunk: Buffer) => {
          controller.enqueue(new Uint8Array(chunk));
        });
        archive.on("end", () => {
          controller.close();
        });
        archive.on("error", (err) => {
          controller.error(err);
        });
        archive.finalize();
      },
      cancel() {
        archive.abort();
      },
    });

    const zipName = paths.length === 1
      ? `${path.basename(paths[0])}.zip`
      : "download.zip";
    const encodedName = encodeURIComponent(zipName);

    return new NextResponse(webStream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${encodedName}"; filename*=UTF-8''${encodedName}`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Access denied")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to create ZIP" }, { status: 500 });
  }
}
