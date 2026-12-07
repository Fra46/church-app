import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/client";

const COOKIE_NAME = "icc_session";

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
  const expectedPassword = process.env.ADMIN_PASSWORD || "Cambiar123!";
  if (normalized === expectedEmail && password === expectedPassword) {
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