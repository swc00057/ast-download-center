import { NextRequest, NextResponse } from "next/server";
import { findUserByUsername, verifyPassword, ensureAdminUser } from "@/lib/auth";
import { createSession, setSessionCookie } from "@/lib/session";
import { logActivity } from "@/lib/activity-log";

export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password required" }, { status: 400 });
    }

    // Ensure admin user exists on first login attempt
    ensureAdminUser();

    const user = findUserByUsername(username);
    if (!user || !verifyPassword(user, password)) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const session = createSession(user.id, user.username, user.role);

    const response = NextResponse.json({
      success: true,
      user: { id: user.id, username: user.username, role: user.role },
    });

    setSessionCookie(response, session.token);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "";
    logActivity(user.id, user.username, "login", {}, ip);

    return response;
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
