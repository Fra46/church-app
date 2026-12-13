import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { roleAppliesToService } from "@/lib/schedule/rules";
import { requireAdmin } from "@/lib/auth";
import PlannerGrid from "./PlannerGrid";
import { ServicesModal } from "./PlannerSections";

export const dynamic = "force-dynamic";

type SearchParams = { month?: string; year?: string; editService?: string; ok?: string; error?: string; openServices?: string };

function getMonthRange(year: number, month1to12: number) {
  const start = new Date(Date.UTC(year, month1to12 - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month1to12, 1, 0, 0, 0));
  return { start, end };
}
function pad(n: number) { return String(n).padStart(2, "0"); }
function bogotaLocalToUtc(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh + 5, mm, 0));
}
function toBogotaDate(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
function toBogotaTime(date: Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "America/Bogota", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

async function generateMonthServices(formData: FormData) {
  "use server";
  await requireAdmin();
  const year = Number(String(formData.get("year") ?? "0"));
  const month = Number(String(formData.get("month") ?? "0"));
  if (!year || !month) return;
  const serviceTypes = await prisma.serviceType.findMany({ where: { active: true } });
  const dom = serviceTypes.find((s) => s.name === "Culto Dominical");
  const mie = serviceTypes.find((s) => s.name === "Culto Miércoles");
  const { start, end } = getMonthRange(year, month);
  for (let d = new Date(start); d < end; d = new Date(d.getTime() + 86400000)) {
    const day = d.getUTCDay();
    const dateStr = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    let cfg = null;
    if (day === 0) cfg = dom;
    else if (day === 3) cfg = mie;
    if (!cfg) continue;
    const fallbackTime = day === 0 ? "08:30" : "19:00";
    const startsAt = bogotaLocalToUtc(dateStr, cfg.defaultTime || fallbackTime);
    const exists = await prisma.service.findFirst({ where: { serviceTypeId: cfg.id, startsAt } });
    if (!exists) await prisma.service.create({ data: { serviceTypeId: cfg.id, startsAt, notes: `${day === 0 ? "Domingo" : "Miércoles"} ${d.getUTCDate()}` } });
  }
  revalidatePath("/planner");
  redirect(`/planner?month=${month}&year=${year}&ok=${encodeURIComponent("Servicios del mes generados correctamente.")}`);
}

async function createSpecialService(formData: FormData) {
  "use server";
  await requireAdmin();
  const serviceTypeId = String(formData.get("serviceTypeId") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "19:00");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  if (!serviceTypeId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return;
  if (notes && notes.length > 120) return;
  await prisma.service.create({ data: { serviceTypeId, startsAt: bogotaLocalToUtc(date, time), notes } });
  revalidatePath("/planner");
  const [y, m] = date.split("-").map(Number);
  redirect(`/planner?month=${m}&year=${y}&ok=${encodeURIComponent("Servicio creado correctamente.")}`);
}

async function updateService(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const serviceTypeId = String(formData.get("serviceTypeId") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  if (!id || !serviceTypeId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return;
  if (notes && notes.length > 120) return;
  await prisma.service.update({ where: { id }, data: { serviceTypeId, startsAt: bogotaLocalToUtc(date, time), notes } });
  revalidatePath("/planner");
  redirect(`/planner?month=${Number(date.split("-")[1])}&year=${Number(date.split("-")[0])}&openServices=1&ok=${encodeURIComponent("Servicio actualizado correctamente.")}`);
}

async function deleteService(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const month = Number(String(formData.get("month") ?? "0"));
  const year = Number(String(formData.get("year") ?? "0"));
  if (!id) return;
  await prisma.service.delete({ where: { id } });
  revalidatePath("/planner");
  if (month && year) redirect(`/planner?month=${month}&year=${year}&openServices=1&ok=${encodeURIComponent("Servicio eliminado correctamente.")}`);
  redirect(`/planner?openServices=1&ok=${encodeURIComponent("Servicio eliminado correctamente.")}`);
}

function weekIndexInMonth(date: Date, timeZone: string) {
  const day = Number(new Intl.DateTimeFormat("en-US", { timeZone, day: "numeric" }).format(date));
  return Math.floor((day - 1) / 7);
}
function weekdayShort(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(date);
}
function serviceMatchKey(s: { serviceTypeId: string; startsAt: Date }) {
  return `${s.serviceTypeId}|${weekdayShort(s.startsAt, "America/Bogota")}|${weekIndexInMonth(s.startsAt, "America/Bogota")}`;
}

async function copyPreviousMonth(formData: FormData) {
  "use server";
  await requireAdmin();
  const year = Number(String(formData.get("year") ?? "0"));
  const month = Number(String(formData.get("month") ?? "0"));
  if (!year || !month) return;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const { start: prevStart, end: prevEnd } = getMonthRange(prevYear, prevMonth);
  const { start, end } = getMonthRange(year, month);
  const [prevServices, currServices, roles] = await Promise.all([
    prisma.service.findMany({ where: { startsAt: { gte: prevStart, lt: prevEnd } }, include: { assignments: true } }),
    prisma.service.findMany({ where: { startsAt: { gte: start, lt: end } }, include: { assignments: true } }),
    prisma.role.findMany({ select: { id: true, slug: true } }),
  ]);
  const roleById = new Map(roles.map((r) => [r.id, r]));
  const prevMap = new Map<string, (typeof prevServices)[number]>();
  for (const s of prevServices) prevMap.set(serviceMatchKey(s), s);

  for (const s of currServices) {
    const prev = prevMap.get(serviceMatchKey(s));
    if (!prev) continue;
    for (const a of prev.assignments) {
      const role = roleById.get(a.roleId);
      if (!role) continue;
      if (!roleAppliesToService({ roleSlug: role.slug, serviceStartsAt: s.startsAt, timeZone: "America/Bogota" })) continue;
      const exists = await prisma.assignment.findUnique({ where: { serviceId_roleId: { serviceId: s.id, roleId: a.roleId } } });
      if (!exists) await prisma.assignment.create({ data: { serviceId: s.id, roleId: a.roleId, memberId: a.memberId } });
    }
  }
  revalidatePath("/planner");
  redirect(`/planner?month=${month}&year=${year}&ok=${encodeURIComponent("Asignaciones copiadas del mes anterior.")}`);
}

type PlannerMember = { id: string; name: string; gender: "MALE" | "FEMALE" | null; spouseId: string | null };
type PlannerRole = { id: string; name: string; slug: string };

function isCenaHombreRole(role: PlannerRole) {
  return role.slug === "cena-del-senor-hombre" || (role.slug === "cena-del-senor" && role.name.toLowerCase().includes("hombre"));
}
function isCenaMujerRole(role: PlannerRole) {
  return role.slug === "cena-del-senor-mujer" || (role.slug.startsWith("cena-del-senor") && role.name.toLowerCase().includes("mujer"));
}
function shuffle<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
function createPicker(members: PlannerMember[], assignedMemberIds: Set<string>) {
  const available = members.filter((m) => !assignedMemberIds.has(m.id));
  shuffle(available);
  const pick = (predicate?: (m: PlannerMember) => boolean) => {
    const idx = available.findIndex((m) => !assignedMemberIds.has(m.id) && (!predicate || predicate(m)));
    if (idx < 0) return null;
    const [m] = available.splice(idx, 1);
    assignedMemberIds.add(m.id);
    return m;
  };
  const pickById = (id: string) => {
    const idx = available.findIndex((m) => m.id === id && !assignedMemberIds.has(m.id));
    if (idx < 0) return null;
    const [m] = available.splice(idx, 1);
    assignedMemberIds.add(m.id);
    return m;
  };
  return { pick, pickById };
}
function hasLinkedOppositeSpouse(m: PlannerMember, byId: Map<string, PlannerMember>, assignedMemberIds: Set<string>, wantedGender: "MALE" | "FEMALE", requireSpouseFree: boolean) {
  if (!m.spouseId) return false;
  const spouse = byId.get(m.spouseId);
  if (!spouse || spouse.gender !== wantedGender) return false;
  if (requireSpouseFree && assignedMemberIds.has(m.spouseId)) return false;
  if (!requireSpouseFree && !assignedMemberIds.has(m.spouseId)) return false;
  return true;
}
function pickCenaHombre(pick: (pred?: (m: PlannerMember) => boolean) => PlannerMember | null, byId: Map<string, PlannerMember>, assignedMemberIds: Set<string>) {
  return pick((m) => m.gender === "MALE" && hasLinkedOppositeSpouse(m, byId, assignedMemberIds, "FEMALE", true));
}
function pickCenaMujer(params: {
  service: { assignments: Array<{ roleId: string; memberId: string }> };
  roles: PlannerRole[];
  byId: Map<string, PlannerMember>;
  assignedMemberIds: Set<string>;
  pick: (pred?: (m: PlannerMember) => boolean) => PlannerMember | null;
  pickById: (id: string) => PlannerMember | null;
}) {
  const { service, roles, byId, assignedMemberIds, pick, pickById } = params;
  const assignedCenaMale = service.assignments.find((a) => {
    const r = roles.find((rr) => rr.id === a.roleId);
    return r ? isCenaHombreRole(r) : false;
  });
  const male = assignedCenaMale?.memberId ? byId.get(assignedCenaMale.memberId) : null;
  if (male?.spouseId && !assignedMemberIds.has(male.spouseId) && byId.get(male.spouseId)?.gender === "FEMALE") {
    const spouse = pickById(male.spouseId);
    if (spouse) return spouse;
  }
  const byAssignedMale = pick((m) => m.gender === "FEMALE" && !!m.spouseId && assignedMemberIds.has(m.spouseId) && byId.get(m.spouseId)?.gender === "MALE");
  if (byAssignedMale) return byAssignedMale;
  return pick((m) => m.gender === "FEMALE" && hasLinkedOppositeSpouse(m, byId, assignedMemberIds, "MALE", true));
}
async function maybeAssignCenaSpouse(params: {
  serviceId: string;
  serviceStartsAt: Date;
  member: PlannerMember;
  roles: PlannerRole[];
  assignedRoleIds: Set<string>;
  pickById: (id: string) => PlannerMember | null;
}) {
  const { serviceId, serviceStartsAt, member, roles, assignedRoleIds, pickById } = params;
  if (!member.spouseId) return;
  const mujerRole = roles.find((r) => isCenaMujerRole(r));
  if (!mujerRole || assignedRoleIds.has(mujerRole.id)) return;
  if (!roleAppliesToService({ roleSlug: mujerRole.slug, serviceStartsAt, timeZone: "America/Bogota" })) return;
  const spouse = pickById(member.spouseId);
  if (!spouse) return;
  await prisma.assignment.create({ data: { serviceId, roleId: mujerRole.id, memberId: spouse.id } });
  assignedRoleIds.add(mujerRole.id);
}

async function autoAssignMonth(formData: FormData) {
  "use server";
  await requireAdmin();
  const month = Number(String(formData.get("month") ?? "0"));
  const year = Number(String(formData.get("year") ?? "0"));
  if (!month || !year) return;
  const from = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const to = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  const [services, roles, members] = await Promise.all([
    prisma.service.findMany({ where: { startsAt: { gte: from, lt: to } }, include: { assignments: true }, orderBy: { startsAt: "asc" } }),
    prisma.role.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }] }),
    prisma.member.findMany({ where: { active: true, category: "SERVER" }, orderBy: { name: "asc" } }),
  ]);
  if (members.length === 0) {
    redirect(`/planner?month=${month}&year=${year}&error=${encodeURIComponent("No hay servidores activos para asignar.")}`);
  }

  const byId = new Map(members.map((m) => [m.id, m]));

  for (const service of services) {
    const assignedMemberIds = new Set(service.assignments.map((a) => a.memberId));
    const assignedRoleIds = new Set(service.assignments.map((a) => a.roleId));
    const { pick, pickById } = createPicker(members as PlannerMember[], assignedMemberIds);

    for (const role of roles) {
      if (assignedRoleIds.has(role.id)) continue;
      if (!roleAppliesToService({ roleSlug: role.slug, serviceStartsAt: service.startsAt, timeZone: "America/Bogota" })) continue;

      const cenaHombre = isCenaHombreRole(role);
      const cenaMujer = isCenaMujerRole(role);
      let member: PlannerMember | null = null;
      if (cenaHombre) member = pickCenaHombre(pick, byId as Map<string, PlannerMember>, assignedMemberIds);
      else if (cenaMujer) member = pickCenaMujer({ service, roles, byId: byId as Map<string, PlannerMember>, assignedMemberIds, pick, pickById });
      else member = pick();

      if (!member) {
        if (cenaHombre || cenaMujer) continue;
        break;
      }

      await prisma.assignment.create({ data: { serviceId: service.id, roleId: role.id, memberId: member.id } });
      assignedRoleIds.add(role.id);
      if (cenaHombre) await maybeAssignCenaSpouse({ serviceId: service.id, serviceStartsAt: service.startsAt, member, roles, assignedRoleIds, pickById });
    }
  }
  revalidatePath("/planner");
  redirect(`/planner?month=${month}&year=${year}&ok=1`);
}

export default async function PlannerPage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
  const now = new Date();
  const year = Number(searchParams.year) || now.getFullYear();
  const month = Number(searchParams.month) || (now.getMonth() + 1);
  const { start, end } = getMonthRange(year, month);

  const [roles, members, services, serviceTypes, editingService] = await Promise.all([
    prisma.role.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }] }),
    prisma.member.findMany({ where: { active: true, category: "SERVER" }, orderBy: [{ name: "asc" }] }),
    prisma.service.findMany({
      where: { startsAt: { gte: start, lt: end } },
      include: { serviceType: true, assignments: { include: { member: true, role: true } } },
      orderBy: [{ startsAt: "asc" }],
    }),
    prisma.serviceType.findMany({ where: { active: true }, orderBy: [{ name: "asc" }] }),
    searchParams.editService ? prisma.service.findUnique({ where: { id: searchParams.editService }, include: { serviceType: true } }) : null,
  ]);

  const monthLabel = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "America/Bogota" }).format(new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)));
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;

  const gridServices = services.map((s) => {
    const dateLabel = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "short", timeZone: "America/Bogota" }).format(s.startsAt);
    const timeLabel = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(s.startsAt);
    const isSunday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Bogota" }).format(s.startsAt) === "Sun";
    const applies: Record<string, boolean> = {};
    for (const r of roles) applies[r.id] = roleAppliesToService({ roleSlug: r.slug, serviceStartsAt: s.startsAt, timeZone: "America/Bogota" });
    return {
      id: s.id,
      dateLabel,
      timeLabel,
      typeName: s.serviceType.name,
      notes: s.notes,
      isSunday,
      applies,
      assignments: s.assignments.map((a) => ({ roleId: a.roleId, memberId: a.memberId, memberName: a.member.name })),
    };
  });

  // conflicts are shown inline in PlannerGrid (client-side) to avoid stale static warnings.

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Agenda</p>
          <h1 className="page-title mt-2">Planificador mensual</h1>
          <p className="page-sub">Asigna servidores por servicio. Los cambios se guardan automáticamente al seleccionar cada celda.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a className="btn-ghost !py-2" href={`/planner?month=${prevMonth}&year=${prevYear}`}>←</a>
          <div className="min-w-[190px] rounded-lg border border-[var(--line)] bg-white px-4 py-2.5 text-center text-base font-bold capitalize text-[var(--ink)]">{monthLabel}</div>
          <a className="btn-ghost !py-2" href={`/planner?month=${nextMonth}&year=${nextYear}`}>→</a>
          <a className="btn-ghost !py-2" href={`/planner/print?month=${month}&year=${year}`} target="_blank">Exportar / Imprimir</a>
          <form action={autoAssignMonth}>
            <input type="hidden" name="month" value={month} />
            <input type="hidden" name="year" value={year} />
            <button className="btn-ghost !py-2" type="submit" data-tour="auto-assign">Asignar vacíos al azar</button>
          </form>
        </div>
      </div>

      {searchParams.error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{searchParams.error}</div>}
      {searchParams.ok && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{searchParams.ok === "1" ? "Asignación aleatoria aplicada a los espacios vacíos." : searchParams.ok}</div>}

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1.4fr]">
        <div className="card p-5">
          <h3 className="text-lg font-bold text-[var(--ink)]">Generar servicios del mes</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">Crea automáticamente miércoles (7:00 pm) y domingo (8:30 am) para el mes seleccionado.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <form action={generateMonthServices}>
              <input type="hidden" name="year" value={year} />
              <input type="hidden" name="month" value={month} />
              <button type="submit" className="btn-primary">Generar {monthLabel}</button>
            </form>
            <form action={copyPreviousMonth}>
              <input type="hidden" name="year" value={year} />
              <input type="hidden" name="month" value={month} />
              <button type="submit" className="btn-ghost">Copiar asignaciones del mes anterior</button>
            </form>
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">No duplica servicios ni sobrescribe asignaciones existentes.</p>
        </div>

        <div className="card p-5">
          <h3 className="text-lg font-bold text-[var(--ink)]">Agregar evento especial</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">Ayuno, vigilia, culto de hombres/mujeres, discipulado u otro.</p>
          <form action={createSpecialService} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <label className="block">
              <span className="label">Tipo</span>
              <select name="serviceTypeId" className="input" required defaultValue="">
                <option value="" disabled>Selecciona...</option>
                {serviceTypes.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">Fecha</span>
              <input type="date" name="date" required className="input" />
            </label>
            <label className="block">
              <span className="label">Hora</span>
              <input type="time" name="time" required defaultValue="19:00" className="input" />
            </label>
            <label className="block">
              <span className="label">Nota</span>
              <input type="text" name="notes" maxLength={120} placeholder="Ej. Vigilia" className="input" />
            </label>
            <button type="submit" className="btn-primary">Agregar</button>
          </form>
        </div>
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--ink)]">Matriz de asignación</h2>
            <p className="text-sm text-[var(--muted)]">Selecciona un servidor en cada celda. Se guarda automáticamente.</p>
          </div>
          <ServicesModal buttonLabel={`Servicios del mes (${services.length})`} title={`Servicios del mes (${services.length})`} defaultOpen={!!editingService || searchParams.openServices === "1"} buttonDataTour="services-month">
            {searchParams.ok && (searchParams.openServices === "1" || !!editingService) && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{searchParams.ok === "1" ? "Cambios guardados correctamente." : searchParams.ok}</div>}
            {searchParams.error && (searchParams.openServices === "1" || !!editingService) && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{searchParams.error}</div>}
            {editingService && (
              <div className="mb-6 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="font-semibold text-[var(--ink)]">Editar servicio</h4>
                  <a href={`/planner?month=${month}&year=${year}`} className="btn-ghost !px-3 !py-1.5 !text-xs">Cancelar edición</a>
                </div>
                <form action={updateService} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
                  <input type="hidden" name="id" value={editingService.id} />
                  <label className="block"><span className="label">Tipo</span><select name="serviceTypeId" defaultValue={editingService.serviceTypeId} className="input">{serviceTypes.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}</select></label>
                  <label className="block"><span className="label">Fecha</span><input type="date" name="date" required defaultValue={toBogotaDate(editingService.startsAt)} className="input" /></label>
                  <label className="block"><span className="label">Hora</span><input type="time" name="time" required defaultValue={toBogotaTime(editingService.startsAt)} className="input" /></label>
                  <label className="block"><span className="label">Nota</span><input type="text" name="notes" maxLength={120} defaultValue={editingService.notes || ""} className="input" /></label>
                  <button type="submit" className="btn-primary">Guardar cambios</button>
                </form>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-[#fafafa] text-left text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Fecha</th>
                    <th className="px-4 py-3 font-semibold">Hora</th>
                    <th className="px-4 py-3 font-semibold">Tipo</th>
                    <th className="px-4 py-3 font-semibold">Nota</th>
                    <th className="px-4 py-3 font-semibold">Asignados</th>
                    <th className="px-4 py-3 font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s.id} className={`border-t border-[var(--line)] hover:bg-[#fcfaf9] ${editingService?.id === s.id ? "bg-[var(--gold-soft)]/40" : ""}`}>
                      <td className="px-4 py-3 font-medium capitalize text-[var(--ink)]">{new Intl.DateTimeFormat("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Bogota" }).format(s.startsAt)}</td>
                      <td className="px-4 py-3 text-[var(--muted)]">{new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(s.startsAt)}</td>
                      <td className="px-4 py-3 text-[var(--muted)]">{s.serviceType.name}</td>
                      <td className="px-4 py-3 text-[var(--muted)]">{s.notes || "—"}</td>
                      <td className="px-4 py-3 text-[var(--muted)]">{s.assignments.length}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <a className="btn-ghost !px-3 !py-1.5 !text-xs" href={`/planner?month=${month}&year=${year}&editService=${s.id}`}>Editar</a>
                          <form action={deleteService}>
                            <input type="hidden" name="id" value={s.id} />
                            <input type="hidden" name="month" value={month} />
                            <input type="hidden" name="year" value={year} />
                            <button type="submit" className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {services.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--muted)]">No hay servicios este mes.</td></tr>}
                </tbody>
              </table>
            </div>
          </ServicesModal>
        </div>
        <PlannerGrid
          key={`${year}-${month}-${services.length}-${services.reduce((n, s) => n + s.assignments.length, 0)}`}
          services={gridServices}
          roles={roles.map((r) => ({ id: r.id, name: r.name, slug: r.slug }))}
          members={members.map((m) => ({ id: m.id, name: m.name, gender: m.gender, spouseId: m.spouseId }))}
        />
      </div>
    </div>
  );
}
