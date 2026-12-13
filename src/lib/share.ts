import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/client";

const KEY = "share_token";

export async function getShareToken() {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  return row?.value || null;
}

export async function ensureShareToken() {
  const existing = await getShareToken();
  if (existing) return existing;
  const token = randomBytes(18).toString("hex");
  await prisma.appSetting.create({ data: { key: KEY, value: token } });
  return token;
}