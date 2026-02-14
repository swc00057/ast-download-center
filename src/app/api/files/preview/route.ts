import { NextRequest, NextResponse } from "next/server";
import { getFilePath, fileExists, canAccessFile } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import fs from "fs";
import path from "path";

const MIME_TYPES: Record<string, string> = {
  // Images
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  bmp: "image/bmp",
  ico: "image/x-icon",
  // Video
  mp4: "video/mp4",
  webm: "video/webm",
  ogv: "video/ogg",
  mov: "video/quicktime",
  mkv: "video/x-matroska",
  avi: "video/x-msvideo",
  // Audio
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  flac: "audio/flac",
  aac: "audio/aac",
  wma: "audio/x-ms-wma",
  // Documents
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  json: "application/json",
  xml: "application/xml",
  html: "text/html",
  // Code (serve as text)
  js: "text/plain",
  ts: "text/plain",
  jsx: "text/plain",
  tsx: "text/plain",
  py: "text/plain",
  sh: "text/plain",
  yaml: "text/plain",
  yml: "text/plain",
  toml: "text/plain",
  ini: "text/plain",
  cfg: "text/plain",
  log: "text/plain",
};

const MAX_TEXT_PREVIEW = 1024 * 512; // 512KB for text previews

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
    const ext = path.extname(absolutePath).slice(1).toLowerCase();
    const mimeType = MIME_TYPES[ext] || "application/octet-stream";
    const isText = mimeType.startsWith("text/") || mimeType === "application/json" || mimeType === "application/xml";

    // Handle Range requests for media streaming
    const rangeHeader = request.headers.get("range");

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
      if (!match) {
        return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
      }

      const start = parseInt(match[1], 10);
      const end = match[2] ? parseInt(match[2], 10) : stat.size - 1;

      if (start >= stat.size || end >= stat.size || start > end) {
        return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
      }

      const chunkSize = end - start + 1;
      const nodeStream = fs.createReadStream(absolutePath, { start, end });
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

      return new NextResponse(webStream, {
        status: 206,
        headers: {
          "Content-Type": mimeType,
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Content-Length": chunkSize.toString(),
          "Accept-Ranges": "bytes",
        },
      });
    }

    // For text files, limit preview size
    if (isText && stat.size > MAX_TEXT_PREVIEW) {
      const buffer = Buffer.alloc(MAX_TEXT_PREVIEW);
      const fd = fs.openSync(absolutePath, "r");
      fs.readSync(fd, buffer, 0, MAX_TEXT_PREVIEW, 0);
      fs.closeSync(fd);

      return new NextResponse(buffer, {
        headers: {
          "Content-Type": `${mimeType}; charset=utf-8`,
          "Content-Length": MAX_TEXT_PREVIEW.toString(),
          "X-Truncated": "true",
          "X-Total-Size": stat.size.toString(),
        },
      });
    }

    // Full file stream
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

    return new NextResponse(webStream, {
      headers: {
        "Content-Type": isText ? `${mimeType}; charset=utf-8` : mimeType,
        "Content-Length": stat.size.toString(),
        "Accept-Ranges": "bytes",
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Access denied")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to preview file" }, { status: 500 });
  }
}
