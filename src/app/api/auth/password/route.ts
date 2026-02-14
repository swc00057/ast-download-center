import { NextRequest, NextResponse } from "next/server";
import { findUserByUsername, verifyPassword, changePassword } from "@/lib/auth";
import { getSessionFromRequest } from "@/lib/session";

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { currentPassword, newPassword } = await request.json();

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Current and new password required" }, { status: 400 });
    }

    if (newPassword.length < 4) {
      return NextResponse.json({ error: "New password min 4 chars" }, { status: 400 });
    }

    const user = findUserByUsername(session.username);
    if (!user || !verifyPassword(user, currentPassword)) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
    }

    changePassword(session.username, newPassword);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to change password" }, { status: 500 });
  }
}
