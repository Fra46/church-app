import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || "pastora@iglesia.local";
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || "Pastora";
  if (!adminPassword) {
    throw new Error("ADMIN_PASSWORD es requerido para ejecutar el seed.");
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, passwordHash, role: "ADMIN" },
    create: { email: adminEmail, name: adminName, passwordHash, role: "ADMIN" },
  });

  // Roles from the real monthly schedule (Feb 2026)
  const roles = [
    { name: "Dirige", slug: "dirige", sortOrder: 1 },
    { name: "Asistencia", slug: "asistencia", sortOrder: 2 },
    { name: "Puerta", slug: "puerta", sortOrder: 3 },
    { name: "Audiovisuales", slug: "audiovisuales", sortOrder: 4 },
    { name: "Parqueadero", slug: "parqueadero", sortOrder: 5 },
    { name: "Ujier 1", slug: "ujier-1", sortOrder: 6 },
    { name: "Ujier 2", slug: "ujier-2", sortOrder: 7 },
    { name: "Ujier 3", slug: "ujier-3", sortOrder: 8 },
    { name: "Ujier 4", slug: "ujier-4", sortOrder: 9 },
    { name: "Cena del Señor (Hombre)", slug: "cena-del-senor-hombre", sortOrder: 10 },
    { name: "Cena del Señor (Mujer)", slug: "cena-del-senor-mujer", sortOrder: 11 },
  ];

  for (const r of roles) {
    await prisma.role.upsert({
      where: { slug: r.slug },
      update: { name: r.name, sortOrder: r.sortOrder, active: true },
      create: r,
    });
  }

  // Service types
  const serviceTypes = [
    { id: "st-domingo", name: "Culto Dominical", defaultDayOfWeek: 0, defaultTime: "08:30" },
    { id: "st-miercoles", name: "Culto Miércoles", defaultDayOfWeek: 3, defaultTime: "19:00" },
    { id: "st-ayuno", name: "Ayuno Congregacional", defaultDayOfWeek: null, defaultTime: null },
    { id: "st-vigilia", name: "Vigilia", defaultDayOfWeek: null, defaultTime: null },
    { id: "st-hombres", name: "Culto de Hombres", defaultDayOfWeek: null, defaultTime: null },
    { id: "st-mujeres", name: "Culto de Mujeres", defaultDayOfWeek: null, defaultTime: null },
    { id: "st-discipulado", name: "Discipulado", defaultDayOfWeek: null, defaultTime: null },
    { id: "st-especial", name: "Evento Especial", defaultDayOfWeek: null, defaultTime: null },
  ];

  for (const st of serviceTypes) {
    await prisma.serviceType.upsert({
      where: { id: st.id },
      update: { name: st.name, defaultDayOfWeek: st.defaultDayOfWeek, defaultTime: st.defaultTime, active: true },
      create: { ...st, active: true },
    });
  }

  // Default reminder rule: 24 hours before
  const existingRule = await prisma.reminderRule.findFirst({ where: { name: "Recordatorio 24 horas antes" } });
  if (!existingRule) {
    await prisma.reminderRule.create({
      data: {
        name: "Recordatorio 24 horas antes",
        offsetMinutes: 24 * 60,
        template:
          "Hola {nombre}, te recordamos que te corresponde servir en *{rol}* el {fecha} a las {hora} ({servicio}). Gracias por tu servicio.",
        active: true,
      },
    });
  }

  // Sample members (from the photo - a few; admin can add the rest)
  const members = [
    { name: "Rosa Angelica", phone: "+573000000001", gender: "FEMALE" as const },
    { name: "Ma Jose", phone: "+573000000002", gender: "FEMALE" as const },
    { name: "Adil", phone: "+573000000003", gender: "MALE" as const },
    { name: "Carlos", phone: "+573000000004", gender: "MALE" as const },
    { name: "Fernando", phone: "+573000000005", gender: "MALE" as const },
    { name: "Juan", phone: "+573000000006", gender: "MALE" as const },
    { name: "Marlyn", phone: "+573000000007", gender: "FEMALE" as const },
    { name: "Johana", phone: "+573000000008", gender: "FEMALE" as const },
    { name: "Isneira", phone: "+573000000009", gender: "FEMALE" as const },
    { name: "Elizabeth", phone: "+573000000010", gender: "FEMALE" as const },
  ];
  for (const m of members) {
    const found = await prisma.member.findFirst({ where: { name: m.name } });
    if (!found) await prisma.member.create({ data: { ...m, category: "SERVER" } });
  }

  // Sample services for Feb 2026 (from the photo) so the planner grid shows up
  // Times: Sunday 09:00 America/Bogota = 14:00 UTC, Wednesday 19:00 = 00:00 UTC next day
  const febServices = [
    { typeId: "st-domingo", startsAt: "2026-02-01T14:00:00.000Z", notes: "Domingo 1 - Cena del Señor" },
    { typeId: "st-miercoles", startsAt: "2026-02-05T00:00:00.000Z", notes: "Miércoles 4" },
    { typeId: "st-domingo", startsAt: "2026-02-08T14:00:00.000Z", notes: "Domingo 8" },
    { typeId: "st-miercoles", startsAt: "2026-02-12T00:00:00.000Z", notes: "Miércoles 11" },
    { typeId: "st-domingo", startsAt: "2026-02-15T14:00:00.000Z", notes: "Domingo 15" },
    { typeId: "st-miercoles", startsAt: "2026-02-19T00:00:00.000Z", notes: "Miércoles 18" },
    { typeId: "st-domingo", startsAt: "2026-02-22T14:00:00.000Z", notes: "Domingo 22" },
    { typeId: "st-miercoles", startsAt: "2026-02-26T00:00:00.000Z", notes: "Miércoles 25" },
  ];

  for (const s of febServices) {
    const exists = await prisma.service.findFirst({
      where: { serviceTypeId: s.typeId, startsAt: new Date(s.startsAt) },
    });
    if (!exists) {
      await prisma.service.create({
        data: { serviceTypeId: s.typeId, startsAt: new Date(s.startsAt), notes: s.notes },
      });
    }
  }

  console.log("Seed completado.");
  console.log(`Admin: ${adminEmail} / ${adminPassword}`);
  console.log(`Roles: ${roles.length}, Tipos de servicio: ${serviceTypes.length}, Miembros ejemplo: ${members.length}, Servicios Feb 2026: ${febServices.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
