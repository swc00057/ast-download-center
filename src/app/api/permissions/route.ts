import { NextRequest, NextResponse } from "next/server";
import {
  getPermissions,
  getPermission,
  setPermission,
  deletePermission,
} from "@/lib/permissions";
import type { UserRole } from "@/lib/auth";
import { requireUserOrAdmin } from "@/lib/session";

const VALID_ROLES: UserRole[] = ["admin", "user", "guest"];

export async function GET(request: NextRequest) {
  const authError = requireUserOrAdmin(request);
  if (authError) return authError;

  try {
    const searchParams = request.nextUrl.searchParams;
    const dirPath = searchParams.get("path");

    if (dirPath) {
      const perm = getPermission(dirPath);
      if (!perm) {
        return NextResponse.json({ error: "No permission rule for this path" }, { status: 404 });
      }
      return NextResponse.json({ permission: perm });
    }

    const permissions = getPermissions();
    return NextResponse.json({ permissions });
  } catch {
    return NextResponse.json({ error: "Failed to get permissions" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authError = requireUserOrAdmin(request);
  if (authError) return authError;

  try {
    const { path: dirPath, allowedUsers, allowedRoles } = await request.json();

    if (!dirPath || typeof dirPath !== "string") {
      return NextResponse.json({ error: "Path is required" }, { status: 400 });
    }

    const users: number[] = Array.isArray(allowedUsers)
      ? allowedUsers.filter((id: unknown) => typeof id === "number")
      : [];

    const roles: UserRole[] = Array.isArray(allowedRoles)
      ? allowedRoles.filter((r: unknown) => typeof r === "string" && VALID_ROLES.includes(r as UserRole))
      : [];

    const perm = setPermission(dirPath, users, roles);
    return NextResponse.json({ success: true, permission: perm }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to set permission" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const authError = requireUserOrAdmin(request);
  if (authError) return authError;

  try {
    const { path: dirPath, allowedUsers, allowedRoles } = await request.json();

    if (!dirPath || typeof dirPath !== "string") {
      return NextResponse.json({ error: "Path is required" }, { status: 400 });
    }

    const existing = getPermission(dirPath);
    if (!existing) {
      return NextResponse.json({ error: "Permission rule not found" }, { status: 404 });
    }

    const users: number[] = Array.isArray(allowedUsers)
      ? allowedUsers.filter((id: unknown) => typeof id === "number")
      : existing.allowedUsers;

    const roles: UserRole[] = Array.isArray(allowedRoles)
      ? allowedRoles.filter((r: unknown) => typeof r === "string" && VALID_ROLES.includes(r as UserRole))
      : existing.allowedRoles;

    const perm = setPermission(dirPath, users, roles);
    return NextResponse.json({ success: true, permission: perm });
  } catch {
    return NextResponse.json({ error: "Failed to update permission" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const authError = requireUserOrAdmin(request);
  if (authError) return authError;

  try {
    const searchParams = request.nextUrl.searchParams;
    const dirPath = searchParams.get("path");

    if (!dirPath) {
      return NextResponse.json({ error: "Path parameter is required" }, { status: 400 });
    }

    const success = deletePermission(dirPath);
    if (!success) {
      return NextResponse.json({ error: "Permission rule not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete permission" }, { status: 500 });
  }
}
