import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { findLinkByPath, createLink } from "@/lib/db";
import { requireAuth } from "@/lib/session";

export async function POST(request: NextRequest) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { path: filePath } = body;

    if (!filePath || typeof filePath !== "string") {
      return NextResponse.json({ error: "Missing path field" }, { status: 400 });
    }

    const proto = request.headers.get("x-forwarded-proto") || "http";
    const host = request.headers.get("host") || request.nextUrl.host;
    const origin = `${proto}://${host}`;

    const existing = findLinkByPath(filePath);
    if (existing) {
      return NextResponse.json({
        code: existing.code,
        shortUrl: `${origin}/s/${existing.code}`,
        path: existing.path,
      });
    }

    const code = nanoid(6);
    const link = createLink(code, filePath);

    return NextResponse.json({
      code: link.code,
      shortUrl: `${origin}/s/${link.code}`,
      path: link.path,
    }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Failed to create short link: ${message}` }, { status: 500 });
  }
}
