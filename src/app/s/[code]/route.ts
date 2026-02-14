import { NextRequest, NextResponse } from "next/server";
import { findLinkByCode, incrementDownloadCount, isLinkExpired } from "@/lib/db";
import { getFilePath, fileExists } from "@/lib/files";
import fs from "fs";
import path from "path";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;

  const link = findLinkByCode(code);
  if (!link) {
    return NextResponse.json({ error: "Short link not found" }, { status: 404 });
  }

  if (isLinkExpired(link)) {
    return NextResponse.json({ error: "This share link has expired" }, { status: 410 });
  }

  if (!fileExists(link.path)) {
    return NextResponse.json({ error: "File no longer exists" }, { status: 404 });
  }

  incrementDownloadCount(code);

  try {
    const absolutePath = getFilePath(link.path);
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
