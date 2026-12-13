import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/client";

const COOKIE_NAME = "icc_session";
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;
const loginAttempts = new Map<string, { count: number; first: number }>();

export function getRequestIp() {
  const h = headers();
  return (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

export function checkLoginRateLimit(key: string) {
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (!rec || now - rec.first > LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, first: now });
    return { ok: true as const };
  }
  rec.count += 1;
  if (rec.count > LOGIN_MAX_ATTEMPTS) {
    return { ok: false as const, retryAfterMs: LOGIN_WINDOW_MS - (now - rec.first) };
  }
  return { ok: true as const };
}

export function resetLoginRateLimit(key: string) {
  loginAttempts.delete(key);
}

export async function logAudit(action: string, detail?: string, opts?: { userId?: string | null; email?: string | null }) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        detail: detail?.slice(0, 500) || null,
        userId: opts?.userId || null,
        email: opts?.email || null,
        ip: getRequestIp(),
      },
    });
  } catch {
    // never block main flow on audit logging
  }
}

function getSecret() {
  return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "dev-secret-change-me";
}

export function signSession(value: string) {
  return createHmac("sha256", getSecret()).update(value).digest("hex");
}

export function makeSessionToken(userId: string) {
  const sig = signSession(userId);
  return `${userId}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null) {
  if (!token) return false;
  const [value, sig] = token.split(".");
  if (!value || !sig) return false;
  const expected = signSession(value);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b) && value.length > 0;
  } catch {
    return false;
  }
}

export function getSessionUserId() {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!verifySessionToken(token)) return null;
  return token!.split(".")[0] || null;
}

export async function getCurrentUser() {
  const id = getSessionUserId();
  if (!id) return null;
  if (id === "admin") {
    const email = (process.env.ADMIN_EMAIL || "pastora@iglesia.local").toLowerCase().trim();
    return prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, role: true } });
  }
  return prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true } });
}

export const SUPER_ADMIN_EMAILS = [
  "andresfzapatamar@gmail.com",
  "germare2015@hotmail.es",
];

export function isSuperAdminEmail(email?: string | null) {
  return !!email && SUPER_ADMIN_EMAILS.includes(email.toLowerCase());
}

export function isSuperAdminUser(user: { email: string; role?: string } | null | undefined) {
  if (!user) return false;
  return user.role === "SUPER_ADMIN" || isSuperAdminEmail(user.email);
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) throw new Error("No autorizado");
  return user;
}

export async function requireSuperAdmin() {
  const user = await requireAdmin();
  if (!isSuperAdminUser(user)) throw new Error("No autorizado");
  return user;
}

export function isAuthenticated() {
  const token = cookies().get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionCookieName() {
  return COOKIE_NAME;
}

export async function validateAdminLogin(email: string, password: string) {
  const normalized = email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  if (user) {
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (ok) return { ok: true as const, userId: user.id };
  }

  // Fallback to env admin (bootstrap)
  const expectedEmail = (process.env.ADMIN_EMAIL || "pastora@iglesia.local").toLowerCase().trim();
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (expectedPassword && normalized === expectedEmail && password === expectedPassword) {
    // ensure user exists in DB
    const hash = await bcrypt.hash(password, 10);
    const upserted = await prisma.user.upsert({
      where: { email: normalized },
      update: {},
      create: { email: normalized, name: process.env.ADMIN_NAME || "Admin", passwordHash: hash, role: "ADMIN" },
    });
    return { ok: true as const, userId: upserted.id };
  }

  return { ok: false as const };
}