import { NextRequest, NextResponse } from "next/server";
import { findUserByUsername, createUser, listUsers } from "@/lib/auth";
import type { UserRole } from "@/lib/auth";
import { requireUserOrAdmin, getSessionFromRequest } from "@/lib/session";

const VALID_ROLES: UserRole[] = ["admin", "user", "guest"];

export async function GET(request: NextRequest) {
  const authError = requireUserOrAdmin(request);
  if (authError) return authError;

  try {
    const users = listUsers();
    return NextResponse.json({ users });
  } catch {
    return NextResponse.json({ error: "Failed to list users" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authError = requireUserOrAdmin(request);
  if (authError) return authError;

  try {
    const session = getSessionFromRequest(request)!;
    const { username, password, role } = await request.json();

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password required" }, { status: 400 });
    }

    if (username.length < 2 || password.length < 4) {
      return NextResponse.json({ error: "Username min 2 chars, password min 4 chars" }, { status: 400 });
    }

    if (findUserByUsername(username)) {
      return NextResponse.json({ error: "Username already exists" }, { status: 409 });
    }

    let userRole: UserRole = role && VALID_ROLES.includes(role) ? role : "user";

    // Non-admin users cannot create admin accounts
    if (session.role !== "admin" && userRole === "admin") {
      return NextResponse.json({ error: "Only admins can create admin accounts" }, { status: 403 });
    }

    const user = createUser(username, password, userRole);

    return NextResponse.json({
      success: true,
      user: { id: user.id, username: user.username, role: user.role },
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}
