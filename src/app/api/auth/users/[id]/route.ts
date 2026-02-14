import { NextRequest, NextResponse } from "next/server";
import { findUserById, updateUserRole, deleteUser } from "@/lib/auth";
import type { UserRole } from "@/lib/auth";
import { requireUserOrAdmin, getSessionFromRequest } from "@/lib/session";

const VALID_ROLES: UserRole[] = ["admin", "user", "guest"];

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authError = requireUserOrAdmin(request);
  if (authError) return authError;

  const session = getSessionFromRequest(request)!;
  const { id } = await params;
  const userId = parseInt(id, 10);
  if (isNaN(userId)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  try {
    const { role } = await request.json();

    if (!role || !VALID_ROLES.includes(role)) {
      return NextResponse.json(
        { error: `Invalid role. Must be one of: ${VALID_ROLES.join(", ")}` },
        { status: 400 }
      );
    }

    const user = findUserById(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Non-admin users cannot assign admin role
    if (session.role !== "admin" && role === "admin") {
      return NextResponse.json({ error: "Only admins can assign admin role" }, { status: 403 });
    }

    // Non-admin users cannot change admin users' roles
    if (session.role !== "admin" && user.role === "admin") {
      return NextResponse.json({ error: "Cannot modify admin accounts" }, { status: 403 });
    }

    const success = updateUserRole(userId, role);
    if (!success) {
      return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      user: { id: userId, username: user.username, role },
    });
  } catch {
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authError = requireUserOrAdmin(request);
  if (authError) return authError;

  const session = getSessionFromRequest(request)!;
  const { id } = await params;
  const userId = parseInt(id, 10);
  if (isNaN(userId)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  // Prevent self-deletion
  if (session.userId === userId) {
    return NextResponse.json({ error: "Cannot delete your own account" }, { status: 400 });
  }

  try {
    const user = findUserById(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Non-admin users cannot delete admin accounts
    if (session.role !== "admin" && user.role === "admin") {
      return NextResponse.json({ error: "Cannot delete admin accounts" }, { status: 403 });
    }

    const success = deleteUser(userId);
    if (!success) {
      return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  }
}
