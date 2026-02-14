import { NextRequest, NextResponse } from "next/server";
import { queryActivity } from "@/lib/activity-log";
import type { ActivityAction } from "@/lib/activity-log";
import { requireAdmin } from "@/lib/session";

const VALID_ACTIONS: ActivityAction[] = [
  "login", "logout", "download", "upload", "delete", "mkdir",
  "rename", "share", "user_create", "user_delete", "user_role_change",
  "permission_change",
];

export async function GET(request: NextRequest) {
  const authError = requireAdmin(request);
  if (authError) return authError;

  try {
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = Math.min(parseInt(searchParams.get("limit") || "50", 10), 200);
    const action = searchParams.get("action") as ActivityAction | null;
    const userIdStr = searchParams.get("userId");
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;

    const result = queryActivity({
      page: isNaN(page) ? 1 : page,
      limit: isNaN(limit) ? 50 : limit,
      action: action && VALID_ACTIONS.includes(action) ? action : undefined,
      userId: userIdStr ? parseInt(userIdStr, 10) : undefined,
      from,
      to,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Failed to query activity log" }, { status: 500 });
  }
}
