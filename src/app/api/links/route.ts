import { NextRequest, NextResponse } from "next/server";
import { getAllLinks } from "@/lib/db";
import { requireAuth } from "@/lib/session";

export async function GET(request: NextRequest) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const links = getAllLinks();
    const origin = request.nextUrl.origin;

    const result = links.map((link) => ({
      code: link.code,
      path: link.path,
      created_at: link.created_at,
      download_count: link.download_count,
      shortUrl: `${origin}/s/${link.code}`,
    }));

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Failed to fetch links: ${message}` }, { status: 500 });
  }
}
