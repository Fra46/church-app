import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "icc_session";
const SESSION_VALUE = "admin";

function getSecret() {
  return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "dev-secret-change-me";
}

export function signSession(value: string) {
  return createHmac("sha256", getSecret()).update(value).digest("hex");
}

export function makeSessionToken() {
  const sig = signSession(SESSION_VALUE);
  return `${SESSION_VALUE}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null) {
  if (!token) return false;
  const [value, sig] = token.split(".");
  if (!value || !sig) return false;
  const expected = signSession(value);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b) && value === SESSION_VALUE;
  } catch {
    return false;
  }
}

export function isAuthenticated() {
  const token = cookies().get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionCookieName() {
  return COOKIE_NAME;
}

export function validateAdminLogin(email: string, password: string) {
  const expectedEmail = (process.env.ADMIN_EMAIL || "pastora@iglesia.local").toLowerCase().trim();
  const expectedPassword = process.env.ADMIN_PASSWORD || "Cambiar123!";
  return email.toLowerCase().trim() === expectedEmail && password === expectedPassword;
}