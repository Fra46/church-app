import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { roleAppliesToService } from "@/lib/schedule/rules";
import { requireAdmin } from "@/lib/auth";

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

function getStr(value: unknown) {
  return typeof value === "string" ? value : String(value || "");
}

async function clearAssignment(serviceId: string, roleId: string) {
  const existing = await prisma.assignment.findUnique({ where: { serviceId_roleId: { serviceId, roleId } } });
  if (existing) await prisma.assignment.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true, cleared: true });
}

async function validateCenaAssignment(role: { slug: string; name: string }, member: { gender: string | null; spouseId: string | null; spouse: { gender: string | null } | null }) {
  if (!role.slug.startsWith("cena-del-senor")) return null;
  if (!member.spouseId || !member.spouse) {
    return "Para Cena del Señor debes asignar una persona con pareja enlazada (cónyuge).";
  }
  const isHombre = role.slug === "cena-del-senor-hombre" || role.name.toLowerCase().includes("hombre");
  const isMujer = role.slug === "cena-del-senor-mujer" || role.name.toLowerCase().includes("mujer");
  if (isHombre && member.gender !== "MALE") return "Este puesto de Cena del Señor requiere un hombre con pareja enlazada.";
  if (isMujer && member.gender !== "FEMALE") return "Este puesto de Cena del Señor requiere una mujer con pareja enlazada.";
  if (isHombre && member.spouse.gender !== "FEMALE") return "La pareja enlazada debe ser una mujer para este puesto.";
  if (isMujer && member.spouse.gender !== "MALE") return "La pareja enlazada debe ser un hombre para este puesto.";
  return null;
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const serviceId = getStr(body.serviceId);
    const roleId = getStr(body.roleId);
    const memberId = getStr(body.memberId); // empty = clear

    if (!serviceId || !roleId) return badRequest("Datos incompletos");

    const [service, role] = await Promise.all([
      prisma.service.findUnique({ where: { id: serviceId } }),
      prisma.role.findUnique({ where: { id: roleId } }),
    ]);
    if (!service || !role) return NextResponse.json({ error: "Servicio o rol no encontrado" }, { status: 404 });

    const applies = roleAppliesToService({ roleSlug: role.slug, serviceStartsAt: service.startsAt, timeZone: "America/Bogota" });
    if (!applies) return badRequest("Este rol no aplica para este servicio");

    if (!memberId) return clearAssignment(serviceId, roleId);

    const member = await prisma.member.findUnique({ where: { id: memberId }, include: { spouse: true } });
    if (!member) return NextResponse.json({ error: "Servidor no encontrado" }, { status: 404 });

    const cenaError = await validateCenaAssignment(role, member);
    if (cenaError) return badRequest(cenaError);

    const conflicts = await prisma.assignment.findMany({
      where: { serviceId, memberId, NOT: { roleId } },
      include: { role: true },
    });

    const existing = await prisma.assignment.findUnique({ where: { serviceId_roleId: { serviceId, roleId } } });
    const saved = existing
      ? await prisma.assignment.update({ where: { id: existing.id }, data: { memberId }, include: { member: true } })
      : await prisma.assignment.create({ data: { serviceId, roleId, memberId }, include: { member: true } });

    return NextResponse.json({
      ok: true,
      assignment: { id: saved.id, memberId: saved.memberId, memberName: saved.member.name },
      conflicts: conflicts.map((c) => ({ roleName: c.role.name })),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error interno";
    const status = msg === "No autorizado" ? 401 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

