import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { roleAppliesToService } from "@/lib/schedule/rules";
import { requireAdmin } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const serviceId = String(body.serviceId || "");
    const roleId = String(body.roleId || "");
    const memberId = String(body.memberId || ""); // empty = clear

    if (!serviceId || !roleId) return NextResponse.json({ error: "Datos incompletos" }, { status: 400 });

    const [service, role] = await Promise.all([
      prisma.service.findUnique({ where: { id: serviceId } }),
      prisma.role.findUnique({ where: { id: roleId } }),
    ]);
    if (!service || !role) return NextResponse.json({ error: "Servicio o rol no encontrado" }, { status: 404 });

    const applies = roleAppliesToService({ roleSlug: role.slug, serviceStartsAt: service.startsAt, timeZone: "America/Bogota" });
    if (!applies) return NextResponse.json({ error: "Este rol no aplica para este servicio" }, { status: 400 });

    const existing = await prisma.assignment.findUnique({ where: { serviceId_roleId: { serviceId, roleId } } });

    if (!memberId) {
      if (existing) await prisma.assignment.delete({ where: { id: existing.id } });
      return NextResponse.json({ ok: true, cleared: true });
    }

    const member = await prisma.member.findUnique({ where: { id: memberId }, include: { spouse: true } });
    if (!member) return NextResponse.json({ error: "Servidor no encontrado" }, { status: 404 });

    // Cena del Señor: solo parejas casadas enlazadas
    const isCena = role.slug.startsWith("cena-del-senor");
    if (isCena) {
      if (!member.spouseId || !member.spouse) {
        return NextResponse.json({ error: "Para Cena del Señor debes asignar una persona con pareja enlazada (cónyuge)." }, { status: 400 });
      }
      const isHombre = role.slug === "cena-del-senor-hombre" || role.name.toLowerCase().includes("hombre");
      const isMujer = role.slug === "cena-del-senor-mujer" || role.name.toLowerCase().includes("mujer");
      if (isHombre && member.gender !== "MALE") {
        return NextResponse.json({ error: "Este puesto de Cena del Señor requiere un hombre con pareja enlazada." }, { status: 400 });
      }
      if (isMujer && member.gender !== "FEMALE") {
        return NextResponse.json({ error: "Este puesto de Cena del Señor requiere una mujer con pareja enlazada." }, { status: 400 });
      }
      if (isHombre && member.spouse.gender !== "FEMALE") {
        return NextResponse.json({ error: "La pareja enlazada debe ser una mujer para este puesto." }, { status: 400 });
      }
      if (isMujer && member.spouse.gender !== "MALE") {
        return NextResponse.json({ error: "La pareja enlazada debe ser un hombre para este puesto." }, { status: 400 });
      }
    }

    // Conflict detection: same member assigned to another role in same service
    const conflicts = await prisma.assignment.findMany({
      where: { serviceId, memberId, NOT: { roleId } },
      include: { role: true },
    });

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