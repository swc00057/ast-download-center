import { NextRequest, NextResponse } from "next/server";
import { getTunnelUrl } from "@/lib/tunnel";
import { requireAuth } from "@/lib/session";

export async function GET(request: NextRequest) {
  const authError = requireAuth(request);
  if (authError) return authError;

  const tunnelUrl = getTunnelUrl();
  return NextResponse.json({
    enabled: tunnelUrl !== null,
    tunnelUrl: tunnelUrl,
  });
}
