import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { ensureAdminUser } from "@/lib/auth";

export async function GET(request: NextRequest) {
  // Ensure admin user exists
  ensureAdminUser();

  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ authenticated: false });
  }

  return NextResponse.json({
    authenticated: true,
    user: { id: session.userId, username: session.username, role: session.role },
  });
}
