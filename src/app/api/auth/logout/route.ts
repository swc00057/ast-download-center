import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, deleteSession, clearSessionCookie } from "@/lib/session";

export async function POST(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (session) {
    deleteSession(session.token);
  }

  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  return response;
}
