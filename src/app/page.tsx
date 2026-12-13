import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

function Kpi({ label, value, href, note, icon }: { label: string; value: number; href: string; note?: string; icon: string }) {
  return (
    <a href={href} className="kpi card-hover block">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">{label}</p>
          <p className="mt-3 text-3xl font-extrabold text-[var(--ink)]">{value}</p>
          {note && <p className="mt-2 text-xs text-[var(--muted)]">{note}</p>}
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)] ring-1 ring-[#ecdeda]">
          <span className="text-base">{icon}</span>
        </div>
      </div>
    </a>
  );
}

export default async function HomePage() {
  const [members, newcomers, roles, services, pendingJobs, sentJobs, nextServices] = await Promise.all([
    prisma.member.count({ where: { active: true, category: "SERVER" } }),
    prisma.member.count({ where: { active: true, category: "NEWCOMER" } }),
    prisma.role.count({ where: { active: true } }),
    prisma.service.count(),
    prisma.messageJob.count({ where: { status: "PENDING" } }),
    prisma.messageJob.count({ where: { status: "SENT" } }),
    prisma.service.findMany({
      where: { startsAt: { gte: new Date() } },
      include: { serviceType: true, _count: { select: { assignments: true } } },
      orderBy: { startsAt: "asc" },
      take: 7,
    }),
  ]);

  return (
    <div className="space-y-6">
      {/* Header band */}
      <div className="card overflow-hidden">
        <div className="relative flex flex-col gap-5 bg-[linear-gradient(135deg,#6b3628_0%,#7a3e2c_35%,#a0624d_100%)] px-6 py-7 text-white sm:px-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="absolute inset-0 bg-dots pointer-events-none opacity-80" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/70">Iglesia Cristiana Cuadrangular</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Vino Nuevo Jireh</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/85 sm:text-base">Panel de administración de turnos, horarios y recordatorios por WhatsApp.</p>
          </div>
          <div className="relative flex flex-wrap gap-2">
            <a href="/planner" className="inline-flex items-center rounded-lg bg-[#ffffff] px-4 py-2.5 text-sm font-semibold text-[#7a3e2c] shadow-sm hover:bg-[#fff8f5]">Ir al planificador</a>
            <a href="/reminders" className="inline-flex items-center rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15">Recordatorios</a>
          </div>
        </div>
        <div className="grid gap-px border-t border-[var(--line)] bg-[var(--line)] sm:grid-cols-3">
          <div className="bg-white px-6 py-4"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Miércoles</p><p className="mt-1 text-sm font-bold text-[var(--ink)]">Culto · 7:00 pm</p></div>
          <div className="bg-white px-6 py-4"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Domingo</p><p className="mt-1 text-sm font-bold text-[var(--ink)]">Culto · 8:30 am</p></div>
          <div className="bg-white px-6 py-4"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">WhatsApp</p><p className="mt-1 text-sm font-bold text-[var(--ink)]">{process.env.WHATSAPP_PROVIDER === "meta" ? "Meta API (real)" : "Modo prueba (dry-run)"}</p></div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6" data-tour="kpis">
        <Kpi label="Servidores activos" value={members} href="/members" note="Disponibles para asignar" icon="◌" />
        <Kpi label="Personas nuevas" value={newcomers} href="/newcomers" note="Seguimiento y bienvenida" icon="✦" />
        <Kpi label="Roles activos" value={roles} href="/roles" note="Puestos configurados" icon="◈" />
        <Kpi label="Servicios" value={services} href="/planner" note="Programados en calendario" icon="▦" />
        <Kpi label="Pendientes" value={pendingJobs} href="/reminders" note="Por enviar" icon="◔" />
        <Kpi label="Enviados" value={sentJobs} href="/reminders" note="Histórico" icon="✓" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="card overflow-hidden">
          <div className="section-head">
            <div>
              <h2 className="text-lg font-bold text-[var(--ink)]">Próximos servicios</h2>
              <p className="text-sm text-[var(--muted)]">Agenda próxima y asignaciones registradas.</p>
            </div>
            <a href="/planner" className="text-sm font-semibold text-[var(--brand)] hover:underline">Abrir planificador</a>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-[#fafafa] text-left text-[var(--muted)]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Fecha</th>
                  <th className="px-6 py-3 font-semibold">Hora</th>
                  <th className="px-6 py-3 font-semibold">Servicio</th>
                  <th className="px-6 py-3 font-semibold">Asignados</th>
                </tr>
              </thead>
              <tbody>
                {nextServices.map((s) => {
                  const date = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" }).format(s.startsAt);
                  const time = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(s.startsAt);
                  const isSunday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Bogota" }).format(s.startsAt) === "Sun";
                  return (
                    <tr key={s.id} className="border-t border-[var(--line)] hover:bg-[#fcfaf9]">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold ${isSunday ? "bg-[var(--brand-soft)] text-[var(--brand)] ring-1 ring-[#ecdeda]" : "bg-[#f3f4f6] text-[var(--muted)]"}`}>
                            {new Intl.DateTimeFormat("es-CO", { day: "2-digit", timeZone: "America/Bogota" }).format(s.startsAt)}
                          </span>
                          <span className="font-medium capitalize text-[var(--ink)]">{date}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[var(--muted)]">{time}</td>
                      <td className="px-6 py-4 text-[var(--muted)]">{s.serviceType.name}</td>
                      <td className="px-6 py-4">
                        <span className={`pill ${s._count.assignments > 0 ? "bg-[var(--ok-soft)] text-[#1a7a52]" : "bg-[#f3f4f6] text-[var(--muted)]"}`}>{s._count.assignments} asignados</span>
                      </td>
                    </tr>
                  );
                })}
                {nextServices.length === 0 && (
                  <tr><td colSpan={4} className="px-6 py-12 text-center text-[var(--muted)]">No hay servicios próximos. <a className="font-semibold text-[var(--brand)] underline" href="/planner">Generar horario del mes</a>.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card overflow-hidden">
            <div className="section-head">
              <h2 className="text-lg font-bold text-[var(--ink)]">Acciones rápidas</h2>
            </div>
            <div className="p-4 space-y-2">
              {[
                { href: "/planner", title: "Armar horario del mes", desc: "Generar servicios y asignar servidores" },
                { href: "/members", title: "Registrar servidor", desc: "Nombre y número de WhatsApp" },
                { href: "/reminders", title: "Generar recordatorios", desc: "Crear y enviar avisos" },
                { href: "/settings", title: "Configuración", desc: "Tipos de servicio y reglas" },
              ].map((a) => (
                <a key={a.href} href={a.href} className="flex items-center justify-between rounded-xl border border-[var(--line)] px-4 py-3 transition hover:border-[#d8cfc8] hover:bg-[var(--brand-soft)]/40">
                  <div>
                    <p className="font-semibold text-[var(--ink)]">{a.title}</p>
                    <p className="text-xs text-[var(--muted)]">{a.desc}</p>
                  </div>
                  <span className="text-[var(--brand)]">→</span>
                </a>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-bold text-[var(--ink)]">Regla operativa</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">La <span className="font-semibold text-[var(--ink)]">Cena del Señor</span> se habilita únicamente para el <span className="font-semibold text-[var(--ink)]">primer domingo del mes</span>. Los demás puestos aplican a todos los servicios.</p>
            <div className="mt-4 rounded-xl bg-[var(--gold-soft)] border border-[#f0e4d6] px-4 py-3 text-sm text-[#7a5838]">
              Consejo: genera el mes, copia asignaciones del mes anterior y luego crea los recordatorios.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}