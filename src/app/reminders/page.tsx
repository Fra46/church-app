import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { generateReminderJobs } from "@/lib/reminders/generator";
import { getWhatsAppProvider } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

async function generateJobs(formData: FormData) {
  "use server";
  await requireAdmin();
  const daysAhead = Math.min(90, Math.max(1, Number(formData.get("daysAhead") || 14)));
  const now = new Date();
  const until = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  const [assignments, rules] = await Promise.all([
    prisma.assignment.findMany({
      where: { service: { startsAt: { gte: now, lte: until } } },
      include: { member: true, role: true, service: { include: { serviceType: true } } },
    }),
    prisma.reminderRule.findMany({ where: { active: true } }),
  ]);
  const jobs = generateReminderJobs({
    assignments: assignments.map((a) => ({
      assignmentId: a.id,
      memberName: a.member.name,
      memberPhone: a.member.phone,
      roleName: a.role.name,
      serviceName: a.service.serviceType.name,
      serviceStartsAt: a.service.startsAt,
    })),
    rules: rules.map((r) => ({ id: r.id, offsetMinutes: r.offsetMinutes, template: r.template })),
    timeZone: "America/Bogota",
    now,
  });
  let created = 0;
  for (const job of jobs) {
    try {
      await prisma.messageJob.create({
        data: { assignmentId: job.assignmentId, reminderRuleId: job.reminderRuleId, scheduledFor: job.scheduledFor, messageBody: job.messageBody, status: "PENDING", channel: "whatsapp" },
      });
      created++;
    } catch { /* duplicate */ }
  }
  revalidatePath("/reminders");
  const okMsg = created > 0 ? `Se generaron ${created} recordatorio(s).` : "No había recordatorios nuevos para generar.";
  redirect(`/reminders?ok=${encodeURIComponent(okMsg)}`);
}

async function sendPending(formData: FormData) {
  "use server";
  await requireAdmin();
  const mode = String(formData.get("mode") ?? "due");
  const now = new Date();
  const where = mode === "all" ? { status: "PENDING" as const } : { status: "PENDING" as const, scheduledFor: { lte: now } };
  const pending = await prisma.messageJob.findMany({
    where,
    include: { assignment: { include: { member: true } } },
    orderBy: [{ scheduledFor: "asc" }],
    take: 100,
  });
  const provider = getWhatsAppProvider();
  let sent = 0;
  let failed = 0;
  for (const job of pending) {
    const res = await provider.sendText({ to: job.assignment.member.phone, body: job.messageBody });
    await prisma.messageJob.update({
      where: { id: job.id },
      data: { status: res.ok ? "SENT" : "FAILED", providerMessageId: res.providerMessageId ?? null, error: res.error ?? null, sentAt: res.ok ? new Date() : null },
    });
    if (res.ok) sent++; else failed++;
  }
  revalidatePath("/reminders");
  const okMsg = pending.length === 0 ? "No había recordatorios pendientes para enviar." : `Envío procesado: ${sent} enviado(s), ${failed} fallido(s).`;
  redirect(`/reminders?ok=${encodeURIComponent(okMsg)}`);
}

async function clearJobs() {
  "use server";
  await requireAdmin();
  await prisma.messageJob.deleteMany({});
  revalidatePath("/reminders");
  redirect(`/reminders?ok=${encodeURIComponent("Historial de recordatorios limpiado correctamente.")}`);
}

function statusPill(status: string) {
  if (status === "SENT") return "bg-emerald-50 text-emerald-700";
  if (status === "FAILED") return "bg-red-50 text-red-700";
  return "bg-amber-50 text-amber-800";
}

export default async function RemindersPage({ searchParams }: Readonly<{ searchParams: { ok?: string; error?: string } }>) {
  const [rules, jobs, upcomingCount] = await Promise.all([
    prisma.reminderRule.findMany({ orderBy: [{ offsetMinutes: "desc" }] }),
    prisma.messageJob.findMany({
      include: { assignment: { include: { member: true, role: true, service: { include: { serviceType: true } } } }, reminderRule: true },
      orderBy: [{ status: "asc" }, { scheduledFor: "asc" }],
      take: 100,
    }),
    prisma.assignment.count({ where: { service: { startsAt: { gte: new Date() } } } }),
  ]);
  const pending = jobs.filter((j) => j.status === "PENDING").length;
  const sent = jobs.filter((j) => j.status === "SENT").length;
  const failed = jobs.filter((j) => j.status === "FAILED").length;
  const providerName = process.env.WHATSAPP_PROVIDER === "meta" ? "Meta WhatsApp Cloud API" : "Prueba (dry-run)";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">WhatsApp</p>
          <h2 className="page-title mt-1">Recordatorios</h2>
          <p className="page-sub">Genera y envía avisos a los servidores. Modo actual: <span className="font-semibold text-[var(--ink)]">{providerName}</span>.</p>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--muted)]">
          Costo estimado: <span className="font-semibold text-[var(--ink)]">~COP 2,95 / mensaje</span>
        </div>
      </div>

      {searchParams.error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{searchParams.error}</div>}
      {searchParams.ok && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{searchParams.ok}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Asignaciones futuras", value: upcomingCount, tone: "text-[var(--ink)]" },
          { label: "Pendientes", value: pending, tone: "text-amber-700" },
          { label: "Enviados", value: sent, tone: "text-emerald-700" },
          { label: "Fallidos", value: failed, tone: "text-red-700" },
        ].map((c) => (
          <div key={c.label} className="card p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">{c.label}</p>
            <p className={`mt-2 font-display text-4xl font-bold ${c.tone}`}>{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
        <div className="card p-6">
          <h3 className="font-display text-xl font-bold text-[var(--ink)]">Reglas de recordatorio</h3>
          <div className="mt-4 space-y-3">
            {rules.map((r) => (
              <div key={r.id} className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-[var(--ink)]">{r.name}</p>
                  <span className={`pill ${r.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{r.active ? "Activa" : "Inactiva"}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">Anticipación: {r.offsetMinutes} min ({(r.offsetMinutes / 60).toFixed(0)} h antes)</p>
                <p className="mt-2 text-sm text-[var(--muted)]">{r.template}</p>
              </div>
            ))}
            {rules.length === 0 && <p className="text-sm text-[var(--muted)]">No hay reglas. Ejecuta el seed.</p>}
          </div>
        </div>

        <div className="card p-6">
          <h3 className="font-display text-xl font-bold text-[var(--ink)]">Acciones</h3>
          <div className="mt-5 space-y-5">
            <div className="rounded-2xl border border-[var(--line)] p-4">
              <p className="font-semibold text-[var(--ink)]">1. Generar recordatorios</p>
              <p className="mt-1 text-sm text-[var(--muted)]">Crea trabajos para asignaciones futuras (no duplica).</p>
              <form action={generateJobs} className="mt-3 flex flex-wrap items-end gap-3">
                <label className="block">
                  <span className="label">Horizonte (días)</span>
                  <input name="daysAhead" type="number" defaultValue={14} min={1} max={90} className="input !w-28" />
                </label>
                <button type="submit" className="btn-primary">Generar</button>
              </form>
            </div>
            <div className="rounded-2xl border border-[var(--line)] p-4">
              <p className="font-semibold text-[var(--ink)]">2. Enviar pendientes</p>
              <p className="mt-1 text-sm text-[var(--muted)]">“Vencidos” respeta la hora programada. “Enviar todos” fuerza envío (útil en prueba).</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={sendPending}>
                  <input type="hidden" name="mode" value="due" />
                  <button type="submit" className="btn-primary">Enviar vencidos</button>
                </form>
                <form action={sendPending}>
                  <input type="hidden" name="mode" value="all" />
                  <button type="submit" className="btn-ghost">Enviar todos (prueba)</button>
                </form>
                <form action={clearJobs}>
                  <button type="submit" className="btn-danger">Limpiar log</button>
                </form>
              </div>
            </div>
            <p className="text-xs text-[var(--muted)]">El cron de Vercel ejecuta <code className="rounded bg-[var(--bg)] px-1.5 py-0.5">/api/cron/reminders</code> cada hora para generar y enviar pendientes automáticamente.</p>
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table className="min-w-full text-sm">
          <thead className="bg-[var(--bg)] text-left text-[var(--muted)]">
            <tr>
              <th className="px-4 py-4 font-semibold">Programado</th>
              <th className="px-4 py-4 font-semibold">Servidor</th>
              <th className="px-4 py-4 font-semibold">Rol / Servicio</th>
              <th className="px-4 py-4 font-semibold">Estado</th>
              <th className="px-4 py-4 font-semibold">Mensaje</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="border-t border-[var(--line)] align-top hover:bg-[var(--bg)]/30">
                <td className="px-4 py-4 whitespace-nowrap text-[var(--muted)]">
                  {new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }).format(j.scheduledFor)}
                </td>
                <td className="px-4 py-4">
                  <div className="font-medium text-[var(--ink)]">{j.assignment.member.name}</div>
                  <div className="text-xs text-[var(--muted)]">{j.assignment.member.phone}</div>
                </td>
                <td className="px-4 py-4">
                  <div className="text-[var(--ink)]">{j.assignment.role.name}</div>
                  <div className="text-xs text-[var(--muted)]">{j.assignment.service.serviceType.name}</div>
                </td>
                <td className="px-4 py-4">
                  <span className={`pill ${statusPill(j.status)}`}>{j.status}</span>
                  {j.error && <div className="mt-1 max-w-xs text-xs text-red-600">{j.error}</div>}
                </td>
                <td className="px-4 py-4 max-w-md text-xs leading-relaxed text-[var(--muted)]">{j.messageBody}</td>
              </tr>
            ))}
            {jobs.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-[var(--muted)]">No hay recordatorios generados aún. Genera el horario, asigna servidores y luego pulsa “Generar”.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
