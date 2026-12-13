import { prisma } from "@/lib/db/client";

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("57")) return `+${digits}`;
  if (digits.length === 10) return `+57${digits}`;
  return digits.startsWith("+") ? digits : `+${digits}`;
}

export function isValidPhone(phone: string) {
  return /^\+?\d{10,15}$/.test(phone.replace(/\s+/g, ""));
}

export function norm(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export async function syncSpouse(memberId: string, spouseId: string | null) {
  const current = await prisma.member.findUnique({ where: { id: memberId }, select: { spouseId: true } });
  const prevSpouseId = current?.spouseId || null;
  if (prevSpouseId && prevSpouseId !== spouseId) {
    await prisma.member.update({ where: { id: prevSpouseId }, data: { spouseId: null } });
  }
  if (spouseId) {
    const spouse = await prisma.member.findUnique({ where: { id: spouseId }, select: { spouseId: true } });
    if (spouse?.spouseId && spouse.spouseId !== memberId) {
      await prisma.member.update({ where: { id: spouse.spouseId }, data: { spouseId: null } });
    }
    await prisma.member.update({ where: { id: spouseId }, data: { spouseId: memberId } });
  }
  await prisma.member.update({ where: { id: memberId }, data: { spouseId } });
}
