import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { permanentlyDelete, emptyTrash } from "@/lib/trash";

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

    if (body.empty === true) {
      const count = emptyTrash();
      return NextResponse.json({ message: `Permanently deleted ${count} items` });
    }

    const { id } = body;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Missing trash item ID" }, { status: 400 });
    }

    permanentlyDelete(id);
    return NextResponse.json({ message: "Permanently deleted" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Delete failed: ${message}` }, { status: 500 });
  }
}
