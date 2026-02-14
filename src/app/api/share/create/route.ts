import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { findLinkByPath, createLink } from "@/lib/db";
import { getTunnelUrl } from "@/lib/tunnel";
import { requireAuth } from "@/lib/session";

export async function POST(request: NextRequest) {
  const authError = requireAuth(request);
  if (authError) return authError;

  const tunnelUrl = getTunnelUrl();
  if (!tunnelUrl) {
    return NextResponse.json(
      { error: "External sharing not available (tunnel not running)" },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const { path, expiresInDays, maxDownloads } = body;

    if (!path || typeof path !== "string") {
      return NextResponse.json({ error: "Missing path" }, { status: 400 });
    }

    // Only reuse existing link if no expiration options specified
    if (!expiresInDays && !maxDownloads) {
      const existing = findLinkByPath(path);
      if (existing) {
        return NextResponse.json({ url: `${tunnelUrl}/s/${existing.code}` });
      }
    }

    const code = nanoid(6);
    createLink(code, path, {
      expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
      maxDownloads: maxDownloads ? Number(maxDownloads) : undefined,
    });
    return NextResponse.json({ url: `${tunnelUrl}/s/${code}` }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to create link: ${message}` },
      { status: 500 }
    );
  }
}
