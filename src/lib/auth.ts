import path from "path";
import fs from "fs";
import crypto from "crypto";
import { DATA_DIR } from "@/lib/data-dir";

const USERS_PATH = path.join(DATA_DIR, "users.json");

export type UserRole = "admin" | "user" | "guest";

export interface User {
  id: number;
  username: string;
  passwordHash: string;
  salt: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

interface UsersData {
  nextId: number;
  users: User[];
}

function ensureDir() {
  const dir = path.dirname(USERS_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readUsers(): UsersData {
  ensureDir();
  if (!fs.existsSync(USERS_PATH)) {
    return { nextId: 1, users: [] };
  }
  try {
    const raw = fs.readFileSync(USERS_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return { nextId: 1, users: [] };
  }
}

function writeUsers(data: UsersData): void {
  ensureDir();
  fs.writeFileSync(USERS_PATH, JSON.stringify(data, null, 2), "utf-8");
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

export function createUser(username: string, password: string, role: UserRole = "user"): User {
  const data = readUsers();
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(password, salt);
  const now = new Date().toISOString();

  const user: User = {
    id: data.nextId++,
    username,
    passwordHash,
    salt,
    role,
    createdAt: now,
    updatedAt: now,
  };

  data.users.push(user);
  writeUsers(data);
  return user;
}

export function findUserByUsername(username: string): User | undefined {
  const data = readUsers();
  return data.users.find((u) => u.username === username);
}

export function verifyPassword(user: User, password: string): boolean {
  const hash = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(user.passwordHash));
}

export function changePassword(username: string, newPassword: string): boolean {
  const data = readUsers();
  const user = data.users.find((u) => u.username === username);
  if (!user) return false;

  const salt = crypto.randomBytes(16).toString("hex");
  user.salt = salt;
  user.passwordHash = hashPassword(newPassword, salt);
  user.updatedAt = new Date().toISOString();
  writeUsers(data);
  return true;
}

export function findUserById(id: number): User | undefined {
  const data = readUsers();
  return data.users.find((u) => u.id === id);
}

export function listUsers(): Omit<User, "passwordHash" | "salt">[] {
  const data = readUsers();
  return data.users.map(({ passwordHash, salt, ...rest }) => rest);
}

export function updateUserRole(id: number, role: UserRole): boolean {
  const data = readUsers();
  const user = data.users.find((u) => u.id === id);
  if (!user) return false;

  user.role = role;
  user.updatedAt = new Date().toISOString();
  writeUsers(data);
  return true;
}

export function deleteUser(id: number): boolean {
  const data = readUsers();
  const before = data.users.length;
  data.users = data.users.filter((u) => u.id !== id);
  if (data.users.length === before) return false;

  writeUsers(data);
  return true;
}

export function ensureAdminUser(): void {
  const adminUsername = process.env.ADMIN_USERNAME || "admin";
  const adminPassword = process.env.ADMIN_PASSWORD || "admin";

  const existing = findUserByUsername(adminUsername);
  if (existing) return;

  createUser(adminUsername, adminPassword, "admin");
  console.log(`[auth] Admin user "${adminUsername}" created`);
}
