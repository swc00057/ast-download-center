import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { getTrashItems, getTrashCount } from "@/lib/trash";

export async function GET(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role === "guest") {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  try {
    const countOnly = request.nextUrl.searchParams.get("countOnly");
    if (countOnly === "true") {
      return NextResponse.json({ count: getTrashCount() });
    }

    const items = getTrashItems();
    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Failed to get trash: ${message}` }, { status: 500 });
  }
}
