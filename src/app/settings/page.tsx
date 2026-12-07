import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

async function saveServiceType(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const defaultDayOfWeekRaw = String(formData.get("defaultDayOfWeek") || "").trim();
  const defaultTime = String(formData.get("defaultTime") || "").trim() || null;
  const active = String(formData.get("active") || "on") === "on";
  if (!name) return;
  const defaultDayOfWeek = defaultDayOfWeekRaw === "" ? null : Number(defaultDayOfWeekRaw);
  const data = { name, defaultDayOfWeek, defaultTime, active };
  if (id) await prisma.serviceType.update({ where: { id }, data });
  else await prisma.serviceType.create({ data });
  revalidatePath("/settings"); revalidatePath("/planner"); redirect("/settings");
}

async function deleteServiceType(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  if (!id) return;
  const count = await prisma.service.count({ where: { serviceTypeId: id } });
  if (count > 0) { redirect(`/settings?error=${encodeURIComponent("No se puede eliminar el tipo: tiene servicios asociados.")}`); }
  await prisma.serviceType.delete({ where: { id } });
  revalidatePath("/settings"); revalidatePath("/planner"); redirect("/settings");
}

async function toggleServiceType(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  const active = String(formData.get("active") || "") === "true";
  if (!id) return;
  await prisma.serviceType.update({ where: { id }, data: { active: !active } });
  revalidatePath("/settings"); revalidatePath("/planner");
}

async function saveReminderRule(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const offsetHours = Number(formData.get("offsetHours") || 24);
  const template = String(formData.get("template") || "").trim();
  const active = String(formData.get("active") || "on") === "on";
  if (!name || !template) return;
  const data = { name, offsetMinutes: Math.max(1, Math.round(offsetHours * 60)), template, active };
  if (id) await prisma.reminderRule.update({ where: { id }, data });
  else await prisma.reminderRule.create({ data });
  revalidatePath("/settings"); revalidatePath("/reminders"); redirect("/settings");
}

async function deleteReminderRule(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  if (!id) return;
  const count = await prisma.messageJob.count({ where: { reminderRuleId: id } });
  if (count > 0) { redirect(`/settings?error=${encodeURIComponent("No se puede eliminar la regla: tiene recordatorios asociados. Desactívala.")}`); }
  await prisma.reminderRule.delete({ where: { id } });
  revalidatePath("/settings"); revalidatePath("/reminders"); redirect("/settings");
}

async function toggleReminderRule(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  const active = String(formData.get("active") || "") === "true";
  if (!id) return;
  await prisma.reminderRule.update({ where: { id }, data: { active: !active } });
  revalidatePath("/settings"); revalidatePath("/reminders");
}

const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export default async function SettingsPage({ searchParams }: { searchParams: { editType?: string; editRule?: string; error?: string } }) {
  const [serviceTypes, rules, editingType, editingRule] = await Promise.all([
    prisma.serviceType.findMany({ orderBy: [{ name: "asc" }], include: { _count: { select: { services: true } } } }),
    prisma.reminderRule.findMany({ orderBy: [{ offsetMinutes: "desc" }], include: { _count: { select: { messageJobs: true } } } }),
    searchParams.editType ? prisma.serviceType.findUnique({ where: { id: searchParams.editType } }) : null,
    searchParams.editRule ? prisma.reminderRule.findUnique({ where: { id: searchParams.editRule } }) : null,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">Administración</p>
        <h2 className="page-title mt-1">Configuración</h2>
        <p className="page-sub">Tipos de servicio, reglas de recordatorio y parámetros del sistema.</p>
      </div>

      {searchParams.error && <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{searchParams.error}</div>}

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Service types */}
        <div className="card p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[var(--ink)]">{editingType ? "Editar tipo de servicio" : "Tipos de servicio"}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">Define cultos y eventos (domingo, miércoles, ayuno, etc.).</p>
            </div>
            {editingType && <a href="/settings" className="btn-ghost !px-3 !py-2 !text-xs">Cancelar</a>}
          </div>
          <form action={saveServiceType} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={editingType?.id || ""} />
            <label className="block sm:col-span-2">
              <span className="label">Nombre</span>
              <input name="name" required defaultValue={editingType?.name || ""} placeholder="Ej. Culto Dominical" className="input" />
            </label>
            <label className="block">
              <span className="label">Día por defecto</span>
              <select name="defaultDayOfWeek" defaultValue={editingType?.defaultDayOfWeek?.toString() ?? ""} className="input">
                <option value="">Sin día fijo (evento especial)</option>
                {dayNames.map((d, i) => <option key={i} value={i}>{d}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">Hora por defecto</span>
              <input type="time" name="defaultTime" defaultValue={editingType?.defaultTime || ""} className="input" />
            </label>
            <div className="sm:col-span-2 flex items-center gap-2">
              <button type="submit" className="btn-primary">{editingType ? "Guardar" : "Agregar tipo"}</button>
              {editingType && <a href="/settings" className="btn-ghost">Cancelar</a>}
            </div>
          </form>

          <div className="mt-5 space-y-2">
            {serviceTypes.map((st) => (
              <div key={st.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3 ${editingType?.id===st.id?"bg-[var(--gold-soft)]/30":"bg-white"}`}>
                <div>
                  <p className="font-medium text-[var(--ink)]">{st.name}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {st.defaultDayOfWeek !== null ? dayNames[st.defaultDayOfWeek] : "Día variable"}{st.defaultTime ? ` · ${st.defaultTime}` : ""} · {st._count.services} servicios
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`/settings?editType=${st.id}`} className="btn-ghost !px-3 !py-1.5 !text-xs">Editar</a>
                  <form action={toggleServiceType}><input type="hidden" name="id" value={st.id} /><input type="hidden" name="active" value={String(st.active)} /><button className="btn-ghost !px-3 !py-1.5 !text-xs">{st.active ? "Desactivar" : "Activar"}</button></form>
                  <form action={deleteServiceType}><input type="hidden" name="id" value={st.id} /><button className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button></form>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Reminder rules */}
        <div className="card p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[var(--ink)]">{editingRule ? "Editar regla de recordatorio" : "Reglas de recordatorio"}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">Define cuándo y con qué mensaje se avisa a los servidores.</p>
            </div>
            {editingRule && <a href="/settings" className="btn-ghost !px-3 !py-2 !text-xs">Cancelar</a>}
          </div>
          <form action={saveReminderRule} className="mt-4 space-y-3">
            <input type="hidden" name="id" value={editingRule?.id || ""} />
            <label className="block">
              <span className="label">Nombre</span>
              <input name="name" required defaultValue={editingRule?.name || ""} placeholder="Ej. Recordatorio 24 horas antes" className="input" />
            </label>
            <label className="block">
              <span className="label">Anticipación (horas antes)</span>
              <input name="offsetHours" type="number" min="1" step="1" required defaultValue={editingRule ? Math.round(editingRule.offsetMinutes/60) : 24} className="input !w-40" />
            </label>
            <label className="block">
              <span className="label">Plantilla</span>
              <textarea name="template" required rows={4} defaultValue={editingRule?.template || "Hola {nombre}, te recordamos que te corresponde servir en *{rol}* el {fecha} a las {hora} ({servicio}). Gracias por tu servicio."} className="input" />
              <span className="mt-1 block text-xs text-[var(--muted)]">Variables: {"{nombre} {rol} {fecha} {hora} {servicio}"}</span>
            </label>
            <button type="submit" className="btn-primary">{editingRule ? "Guardar regla" : "Agregar regla"}</button>
          </form>

          <div className="mt-5 space-y-2">
            {rules.map((r) => (
              <div key={r.id} className={`rounded-xl border border-[var(--line)] px-4 py-3 ${editingRule?.id===r.id?"bg-[var(--gold-soft)]/30":"bg-white"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-[var(--ink)]">{r.name} <span className="text-xs font-normal text-[var(--muted)]">({Math.round(r.offsetMinutes/60)}h antes)</span></p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{r._count.messageJobs} mensajes generados</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={`/settings?editRule=${r.id}`} className="btn-ghost !px-3 !py-1.5 !text-xs">Editar</a>
                    <form action={toggleReminderRule}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(r.active)} /><button className="btn-ghost !px-3 !py-1.5 !text-xs">{r.active?"Desactivar":"Activar"}</button></form>
                    <form action={deleteReminderRule}><input type="hidden" name="id" value={r.id} /><button className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button></form>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-display text-xl font-bold text-[var(--ink)]">Datos de la iglesia / sistema</h3>
        <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-[var(--bg)] p-4"><p className="label">Iglesia</p><p className="font-medium text-[var(--ink)]">Iglesia Cristiana Cuadrangular Vino Nuevo Jireh</p></div>
          <div className="rounded-xl bg-[var(--bg)] p-4"><p className="label">Horarios</p><p className="font-medium text-[var(--ink)]">Miércoles 7:00 pm · Domingos 8:30 am</p></div>
          <div className="rounded-xl bg-[var(--bg)] p-4"><p className="label">WhatsApp</p><p className="font-medium text-[var(--ink)]">{process.env.WHATSAPP_PROVIDER === "meta" ? "Meta Cloud API (real)" : "Dry-run (prueba)"} · +57 318 2475146</p></div>
          <div className="rounded-xl bg-[var(--bg)] p-4"><p className="label">Zona horaria</p><p className="font-medium text-[var(--ink)]">America/Bogota (UTC-5)</p></div>
        </div>
      </div>
    </div>
  );
}