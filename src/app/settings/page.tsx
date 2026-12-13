import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { getCurrentUser, requireAdmin, requireSuperAdmin, logAudit, isSuperAdminUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function saveServiceType(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const defaultDayOfWeekRaw = String(formData.get("defaultDayOfWeek") ?? "").trim();
  const defaultTime = String(formData.get("defaultTime") ?? "").trim() || null;
  const active = String(formData.get("active") ?? "on") === "on";
  if (!name || name.length < 2 || name.length > 60) { redirect("/settings?error=Nombre+inválido"); return; }
  if (defaultTime && !/^\d{2}:\d{2}$/.test(defaultTime)) { redirect("/settings?error=Hora+inválida"); return; }
  const defaultDayOfWeek = defaultDayOfWeekRaw === "" ? null : Number(defaultDayOfWeekRaw);
  if (defaultDayOfWeek !== null && (defaultDayOfWeek < 0 || defaultDayOfWeek > 6)) { redirect("/settings?error=Día+inválido"); return; }
  const data = { name, defaultDayOfWeek, defaultTime, active };
  if (id) await prisma.serviceType.update({ where: { id }, data });
  else await prisma.serviceType.create({ data });
  revalidatePath("/settings"); revalidatePath("/planner"); redirect("/settings");
}

async function deleteServiceType(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const count = await prisma.service.count({ where: { serviceTypeId: id } });
  if (count > 0) { redirect(`/settings?error=${encodeURIComponent("No se puede eliminar el tipo: tiene servicios asociados.")}`); }
  await prisma.serviceType.delete({ where: { id } });
  revalidatePath("/settings"); revalidatePath("/planner"); redirect("/settings");
}

async function toggleServiceType(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!id) return;
  await prisma.serviceType.update({ where: { id }, data: { active: !active } });
  revalidatePath("/settings"); revalidatePath("/planner");
}

async function saveReminderRule(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const offsetHours = Number(formData.get("offsetHours") || 24);
  const template = String(formData.get("template") ?? "").trim();
  const active = String(formData.get("active") ?? "on") === "on";
  if (!name || name.length < 2 || name.length > 80) { redirect("/settings?error=Nombre+inválido"); return; }
  if (!template || template.length < 10 || template.length > 1000) { redirect("/settings?error=Plantilla+inválida"); return; }
  if (!Number.isFinite(offsetHours) || offsetHours < 1 || offsetHours > 720) { redirect("/settings?error=Anticipación+inválida"); return; }
  const data = { name, offsetMinutes: Math.max(1, Math.round(offsetHours * 60)), template, active };
  if (id) await prisma.reminderRule.update({ where: { id }, data });
  else await prisma.reminderRule.create({ data });
  revalidatePath("/settings"); revalidatePath("/reminders"); redirect("/settings");
}

async function deleteReminderRule(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const count = await prisma.messageJob.count({ where: { reminderRuleId: id } });
  if (count > 0) { redirect(`/settings?error=${encodeURIComponent("No se puede eliminar la regla: tiene recordatorios asociados. Desactívala.")}`); }
  await prisma.reminderRule.delete({ where: { id } });
  revalidatePath("/settings"); revalidatePath("/reminders"); redirect("/settings");
}

async function toggleReminderRule(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!id) return;
  await prisma.reminderRule.update({ where: { id }, data: { active: !active } });
  revalidatePath("/settings"); revalidatePath("/reminders");
}

async function createAdminUser(formData: FormData) {
  "use server";
  const current = await requireSuperAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "ADMIN") === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";
  if (!name || name.length < 2) { redirect("/settings?error=Nombre+inválido"); return; }
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) { redirect("/settings?error=Correo+inválido"); return; }
  if (password.length < 8) { redirect("/settings?error=La+contraseña+debe+tener+al+menos+8+caracteres"); return; }
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) { redirect("/settings?error=Ya+existe+un+usuario+con+ese+correo"); return; }
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({ data: { name, email, passwordHash, role } });
  await logAudit("admin_created", `email=${email} role=${role}`, { userId: current.id, email: current.email });
  revalidatePath("/settings");
  redirect("/settings?ok=1");
}

async function changePassword(formData: FormData) {
  "use server";
  const current = await requireAdmin();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  if (newPassword.length < 8) { redirect("/settings?pwdError=La+nueva+contraseña+debe+tener+al+menos+8+caracteres#seguridad"); return; }
  if (newPassword !== confirm) { redirect("/settings?pwdError=Las+contraseñas+nuevas+no+coinciden#seguridad"); return; }
  const user = await prisma.user.findUnique({ where: { id: current.id } });
  if (!user) { redirect("/login"); return; }
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) { redirect("/settings?pwdError=La+contraseña+actual+es+incorrecta#seguridad"); return; }
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: current.id }, data: { passwordHash } });
  await logAudit("password_changed", "self-service", { userId: current.id, email: current.email });
  redirect("/settings?pwdOk=1#seguridad");
}

async function resetUserPassword(formData: FormData) {
  "use server";
  const current = await getCurrentUser();
  if (!current || !isSuperAdminUser(current)) {
    redirect("/settings?pwdError=No+tienes+permiso+para+restablecer+contraseñas#seguridad");
    return;
  }
  const id = String(formData.get("id") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  if (!id) return;
  if (newPassword.length < 8) { redirect("/settings?pwdError=La+contraseña+debe+tener+al+menos+8+caracteres#seguridad"); return; }
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id }, data: { passwordHash } });
  await logAudit("password_reset", `target=${id}`, { userId: current.id, email: current.email });
  redirect("/settings?pwdOk=1#seguridad");
}

async function updateAdminUser(formData: FormData) {
  "use server";
  const current = await requireSuperAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "ADMIN");
  if (!id) return;
  if (!name || name.length < 2) { redirect("/settings?error=Nombre+inválido#seguridad"); return; }
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) { redirect("/settings?error=Correo+inválido#seguridad"); return; }
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") { redirect("/settings?error=Rol+inválido#seguridad"); return; }
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) { redirect("/settings?error=Usuario+no+encontrado#seguridad"); return; }
  const dup = await prisma.user.findUnique({ where: { email } });
  if (dup && dup.id !== id) { redirect("/settings?error=Ya+existe+un+usuario+con+ese+correo#seguridad"); return; }
  if (existing.role === "SUPER_ADMIN" && role !== "SUPER_ADMIN") {
    const superCount = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });
    if (superCount <= 1) { redirect("/settings?error=Debe+existir+al+menos+un+super+admin#seguridad"); return; }
  }
  await prisma.user.update({ where: { id }, data: { name, email, role: role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN" } });
  await logAudit("admin_updated", `target=${id} email=${email} role=${role}`, { userId: current.id, email: current.email });
  revalidatePath("/settings");
  redirect("/settings?ok=1#seguridad");
}

async function deleteAdminUser(formData: FormData) {
  "use server";
  const current = await requireSuperAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  if (id === current.id) { redirect("/settings?error=No+puedes+eliminar+tu+propia+cuenta#seguridad"); return; }
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return;
  if (target.role === "SUPER_ADMIN") {
    const superCount = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });
    if (superCount <= 1) { redirect("/settings?error=No+puedes+eliminar+el+último+super+admin#seguridad"); return; }
  }
  await prisma.user.delete({ where: { id } });
  await logAudit("admin_deleted", `target=${id} email=${target.email}`, { userId: current.id, email: current.email });
  revalidatePath("/settings");
  redirect("/settings?ok=1#seguridad");
}

const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export default async function SettingsPage({ searchParams }: Readonly<{ searchParams: { editType?: string; editRule?: string; error?: string; ok?: string; pwdError?: string; pwdOk?: string } }>) {
  const [serviceTypes, rules, editingType, editingRule, users, currentUser] = await Promise.all([
    prisma.serviceType.findMany({ orderBy: [{ name: "asc" }], include: { _count: { select: { services: true } } } }),
    prisma.reminderRule.findMany({ orderBy: [{ offsetMinutes: "desc" }], include: { _count: { select: { messageJobs: true } } } }),
    searchParams.editType ? prisma.serviceType.findUnique({ where: { id: searchParams.editType } }) : null,
    searchParams.editRule ? prisma.reminderRule.findUnique({ where: { id: searchParams.editRule } }) : null,
    prisma.user.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true } }),
    getCurrentUser(),
  ]);
  const isSuperAdmin = isSuperAdminUser(currentUser);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">Administración</p>
        <h2 className="page-title mt-1">Configuración</h2>
        <p className="page-sub">Tipos de servicio, reglas de recordatorio y parámetros del sistema.</p>
      </div>

      {searchParams.error && <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{searchParams.error}</div>}
      {searchParams.ok && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-700">Cambios guardados correctamente.</div>}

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
              <input name="name" required minLength={2} maxLength={60} defaultValue={editingType?.name || ""} placeholder="Ej. Culto Dominical" className="input" />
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
                  <form action={toggleServiceType}><input type="hidden" name="id" value={st.id} /><input type="hidden" name="active" value={String(st.active)} /><button type="submit" className="btn-ghost !px-3 !py-1.5 !text-xs">{st.active ? "Desactivar" : "Activar"}</button></form>
                  <form action={deleteServiceType}><input type="hidden" name="id" value={st.id} /><button type="submit" className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button></form>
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
              <input name="name" required minLength={2} maxLength={80} defaultValue={editingRule?.name || ""} placeholder="Ej. Recordatorio 24 horas antes" className="input" />
            </label>
            <label className="block">
              <span className="label">Anticipación (horas antes)</span>
              <input name="offsetHours" type="number" min="1" max="720" step="1" required defaultValue={editingRule ? Math.round(editingRule.offsetMinutes/60) : 24} className="input !w-40" />
            </label>
            <label className="block">
              <span className="label">Plantilla</span>
              <textarea name="template" required minLength={10} maxLength={1000} rows={4} defaultValue={editingRule?.template || "Hola {nombre}, te recordamos que te corresponde servir en *{rol}* el {fecha} a las {hora} ({servicio}). Gracias por tu servicio."} className="input" />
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
                    <form action={toggleReminderRule}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(r.active)} /><button type="submit" className="btn-ghost !px-3 !py-1.5 !text-xs">{r.active?"Desactivar":"Activar"}</button></form>
                    <form action={deleteReminderRule}><input type="hidden" name="id" value={r.id} /><button type="submit" className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button></form>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2" id="seguridad">
        <div className="card p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-[var(--ink)]">Usuarios administradores</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">Cuentas con acceso al sistema.</p>
            </div>
            {isSuperAdmin && <a href="/audit" className="btn-ghost !px-3 !py-2 !text-xs">Ver auditoría</a>}
          </div>
          <div className="mt-4 space-y-3">
            {users.map((u) => (
              <div key={u.id} className="rounded-xl border border-[var(--line)] px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-[var(--ink)]">{u.name} {currentUser?.id === u.id && <span className="text-xs text-[var(--muted)]">(tu cuenta)</span>}</p>
                    <p className="text-xs text-[var(--muted)]">{u.email}</p>
                  </div>
                  <span className={`pill ${u.role === "SUPER_ADMIN" ? "bg-amber-100 text-amber-800" : "bg-[var(--brand-soft)] text-[var(--brand)]"}`}>{u.role === "SUPER_ADMIN" ? "SUPER ADMIN" : "ADMIN"}</span>
                </div>
                {isSuperAdmin && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[var(--brand)]">Editar / gestionar</summary>
                    <form action={updateAdminUser} className="mt-3 space-y-2">
                      <input type="hidden" name="id" value={u.id} />
                      <label className="block"><span className="label">Nombre</span><input name="name" defaultValue={u.name} required minLength={2} maxLength={80} className="input" /></label>
                      <label className="block"><span className="label">Correo</span><input name="email" type="email" defaultValue={u.email} required className="input" /></label>
                      <label className="block"><span className="label">Rol</span>
                        <select name="role" defaultValue={u.role} className="input">
                          <option value="ADMIN">ADMIN</option>
                          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        </select>
                      </label>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button type="submit" className="btn-ghost !py-2">Guardar cambios</button>
                      </div>
                    </form>
                    <form action={resetUserPassword} className="mt-3 flex flex-wrap items-end gap-2 border-t border-[var(--line)] pt-3">
                      <input type="hidden" name="id" value={u.id} />
                      <label className="block min-w-[220px] flex-1">
                        <span className="label">Nueva contraseña</span>
                        <input name="newPassword" type="password" required minLength={8} className="input" placeholder="Mínimo 8 caracteres" />
                      </label>
                      <button type="submit" className="btn-ghost !py-2.5">Restablecer</button>
                    </form>
                    <form action={deleteAdminUser} className="mt-3 border-t border-[var(--line)] pt-3">
                      <input type="hidden" name="id" value={u.id} />
                      <button type="submit" className="btn-danger !py-2">Eliminar usuario</button>
                    </form>
                  </details>
                )}
              </div>
            ))}
          </div>
          {isSuperAdmin && (
            <div className="mt-6 border-t border-[var(--line)] pt-5">
              <h4 className="font-semibold text-[var(--ink)]">Agregar administrador</h4>
              <form action={createAdminUser} className="mt-4 space-y-3">
                <label className="block"><span className="label">Nombre</span><input name="name" required minLength={2} maxLength={80} className="input" placeholder="Nombre" /></label>
                <label className="block"><span className="label">Correo</span><input name="email" type="email" required className="input" placeholder="correo@ejemplo.com" /></label>
                <label className="block"><span className="label">Rol</span>
                  <select name="role" defaultValue="ADMIN" className="input">
                    <option value="ADMIN">ADMIN</option>
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                  </select>
                </label>
                <label className="block"><span className="label">Contraseña temporal</span><input name="password" type="password" required minLength={8} className="input" placeholder="Mínimo 8 caracteres" /></label>
                <button type="submit" className="btn-primary">Crear usuario</button>
              </form>
            </div>
          )}
        </div>

        <div className="card p-6">
          <h3 className="text-xl font-bold text-[var(--ink)]">Cambiar mi contraseña</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">Cuenta actual: <span className="font-semibold text-[var(--ink)]">{currentUser?.email || "—"}</span></p>
          {searchParams.pwdError && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{searchParams.pwdError}</div>}
          {searchParams.pwdOk && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Contraseña actualizada correctamente.</div>}
          <form action={changePassword} className="mt-5 space-y-3">
            <label className="block"><span className="label">Contraseña actual</span><input name="currentPassword" type="password" required className="input" /></label>
            <label className="block"><span className="label">Nueva contraseña</span><input name="newPassword" type="password" required minLength={8} className="input" placeholder="Mínimo 8 caracteres" /></label>
            <label className="block"><span className="label">Confirmar nueva contraseña</span><input name="confirmPassword" type="password" required minLength={8} className="input" /></label>
            <button type="submit" className="btn-primary">Actualizar contraseña</button>
          </form>
          <p className="mt-4 text-xs text-[var(--muted)]">{isSuperAdmin ? "Como super admin puedes crear, editar, eliminar y restablecer contraseñas de usuarios." : "Si necesitas cambios de cuenta, contacta al super administrador."}</p>
        </div>
      </div>
    </div>
  );
}

