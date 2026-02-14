import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { restoreFromTrash } from "@/lib/trash";
import { logActivity } from "@/lib/activity-log";
import { FILES_ROOT } from "@/lib/files";

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role === "guest") {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { id } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Missing trash item ID" }, { status: 400 });
    }

    const { restoredPath } = restoreFromTrash(id, FILES_ROOT);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    logActivity(session.userId, session.username, "restore", { path: restoredPath }, ip);

    return NextResponse.json({ message: "Restored successfully", restoredPath });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Restore failed: ${message}` }, { status: 500 });
  }
}
