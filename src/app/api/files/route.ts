import { NextRequest, NextResponse } from "next/server";
import { listDirectoryFiltered } from "@/lib/files";
import { getSessionFromRequest } from "@/lib/session";
import { hasAccess } from "@/lib/permissions";

export async function GET(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const dirPath = searchParams.get("path") || "/";

  try {
    const listing = listDirectoryFiltered(dirPath, session.userId, session.role);
    const canWrite = hasAccess(dirPath, session.userId, session.role);
    return NextResponse.json({ ...listing, canWrite });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Access denied")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    if (message.includes("ENOENT") || message.includes("no such file")) {
      return NextResponse.json({ error: "Directory not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Failed to list directory" }, { status: 500 });
  }
}
