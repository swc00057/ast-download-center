import path from "path";
import fs from "fs";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { UserRole } from "@/lib/auth";
import { DATA_DIR } from "@/lib/data-dir";

const SESSIONS_PATH = path.join(DATA_DIR, "sessions.json");
const SESSION_COOKIE = "dc_session";
const SESSION_MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface Session {
  token: string;
  userId: number;
  username: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
}

interface SessionsData {
  sessions: Session[];
}

function ensureDir() {
  const dir = path.dirname(SESSIONS_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readSessions(): SessionsData {
  ensureDir();
  if (!fs.existsSync(SESSIONS_PATH)) {
    return { sessions: [] };
  }
  try {
    const raw = fs.readFileSync(SESSIONS_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return { sessions: [] };
  }
}

function writeSessions(data: SessionsData): void {
  ensureDir();
  fs.writeFileSync(SESSIONS_PATH, JSON.stringify(data, null, 2), "utf-8");
}

export function createSession(userId: number, username: string, role: UserRole): Session {
  const data = readSessions();
  const now = new Date();

  const session: Session = {
    token: crypto.randomUUID(),
    userId,
    username,
    role,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_MAX_AGE).toISOString(),
  };

  data.sessions.push(session);
  writeSessions(data);
  return session;
}

export function findSession(token: string): Session | undefined {
  const data = readSessions();
  const session = data.sessions.find((s) => s.token === token);
  if (!session) return undefined;

  // Check expiry
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    deleteSession(token);
    return undefined;
  }

  return session;
}

export function deleteSession(token: string): void {
  const data = readSessions();
  const before = data.sessions.length;
  data.sessions = data.sessions.filter((s) => s.token !== token);
  if (data.sessions.length !== before) {
    writeSessions(data);
  }
}

export function getSessionFromRequest(request: NextRequest): Session | undefined {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  if (!match) return undefined;
  return findSession(match[1]);
}

export function requireAuth(request: NextRequest): NextResponse | null {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export function requireAdmin(request: NextRequest): NextResponse | null {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return null;
}

export function requireUserOrAdmin(request: NextRequest): NextResponse | null {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role === "guest") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return null;
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.headers.set(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; Max-Age=${SESSION_MAX_AGE / 1000}; SameSite=Lax`
  );
}

export function clearSessionCookie(response: NextResponse): void {
  response.headers.set(
    "Set-Cookie",
    `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`
  );
}
