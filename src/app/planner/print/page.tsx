import { prisma } from "@/lib/db/client";
import { roleAppliesToService } from "@/lib/schedule/rules";
import ExportButtons from "./ExportButtons";
import { ensureShareToken } from "@/lib/share";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";
type SearchParams = { month?: string; year?: string };

function getMonthRange(year: number, month1to12: number) {
  const start = new Date(Date.UTC(year, month1to12 - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month1to12, 1, 0, 0, 0));
  return { start, end };
}

async function createShareLink() {
  "use server";
  await ensureShareToken();
  revalidatePath("/planner/print");
}

export default async function PlannerPrintPage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
  const now = new Date();
  const year = Number(searchParams.year) || now.getFullYear();
  const month = Number(searchParams.month) || (now.getMonth() + 1);
  const { start, end } = getMonthRange(year, month);

  const [roles, services, shareRow] = await Promise.all([
    prisma.role.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }] }),
    prisma.service.findMany({
      where: { startsAt: { gte: start, lt: end } },
      include: { serviceType: true, assignments: { include: { member: true, role: true } } },
      orderBy: [{ startsAt: "asc" }],
    }),
    prisma.appSetting.findUnique({ where: { key: "share_token" } }),
  ]);

  const monthLabel = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "America/Bogota" }).format(new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)));
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const shareToken = shareRow?.value || null;
  const publicUrl = shareToken ? `${baseUrl}/public/schedule?month=${month}&year=${year}&token=${shareToken}` : null;
  const cenaRoles = roles.filter((r) => r.slug === "cena-del-senor" || r.slug.startsWith("cena-del-senor"));
  const nonCenaRoles = roles.filter((r) => !(r.slug === "cena-del-senor" || r.slug.startsWith("cena-del-senor")));
  const displayRoles = [...nonCenaRoles, ...(cenaRoles.length > 0 ? [{ id: "__cena__", name: "Cena del Señor", slug: "cena-del-senor" }] : [])];

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Exportar / Publicar</p>
          <h1 className="page-title mt-2">Horario de servicio — {monthLabel}</h1>
          <p className="page-sub">Imprime, guarda como PDF, descarga PNG o comparte un enlace de solo lectura.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={`/planner?month=${month}&year=${year}`} className="btn-ghost">Volver al planificador</a>
          <ExportButtons targetId="schedule-export" fileName={`horario-${year}-${String(month).padStart(2,"0")}.png`} />
        </div>
      </div>

      <div className="card p-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[var(--ink)]">Enlace público (solo lectura)</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Comparte este enlace para que los servidores vean el horario sin iniciar sesión.</p>
          </div>
          {!shareToken && (
            <form action={createShareLink}><button className="btn-primary" type="submit">Generar enlace público</button></form>
          )}
        </div>
        {publicUrl && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input readOnly value={publicUrl} className="input !max-w-3xl bg-[var(--bg)]" />
            <a href={publicUrl} target="_blank" className="btn-ghost">Abrir</a>
          </div>
        )}
      </div>

      <div id="schedule-export" className="card overflow-hidden p-6 print:border-0 print:p-0 print:shadow-none bg-white">
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-[var(--line)] pb-5">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/ig-profile.jpg" alt="Logo" className="h-14 w-14 rounded-xl object-cover ring-1 ring-[var(--line)]" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Iglesia Cristiana Cuadrangular</p>
              <h2 className="text-2xl font-extrabold text-[var(--ink)]">Vino Nuevo Jireh</h2>
              <p className="text-sm text-[var(--muted)]">Horario de Servicios — <span className="font-semibold capitalize text-[var(--ink)]">{monthLabel}</span></p>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-cuadrangular.jpg" alt="Cuadrangular" className="h-14 w-14 rounded-xl object-contain bg-white p-1 ring-1 ring-[var(--line)]" />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#7a3e2c] text-white">
                <th className="border border-[#6a3526] px-3 py-3 text-left font-semibold">Día / Servicio</th>
                {displayRoles.map((r) => (
                  <th key={r.id} className="border border-[#6a3526] px-3 py-3 text-left font-semibold">{r.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {services.map((s, idx) => {
                const dateLabel = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", timeZone: "America/Bogota" }).format(s.startsAt);
                const timeLabel = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(s.startsAt);
                const assignmentByRole = new Map(s.assignments.map((a) => [a.roleId, a]));
                const isSunday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Bogota" }).format(s.startsAt) === "Sun";
                return (
                  <tr key={s.id} className={idx % 2 === 0 ? "bg-white" : "bg-[#fcfaf9]"}>
                    <td className="border border-[var(--line)] px-3 py-3 align-top">
                      <div className={`font-semibold capitalize ${isSunday ? "text-[var(--brand)]" : "text-[var(--ink)]"}`}>{dateLabel}</div>
                      <div className="text-xs text-[var(--muted)]">{timeLabel}</div>
                      <div className="text-xs text-[var(--muted)]">{s.serviceType.name}</div>
                    </td>
                    {displayRoles.map((r) => {
                      const isCena = r.slug === "cena-del-senor" || r.slug.startsWith("cena-del-senor");
                      if (isCena) {
                        const applies = cenaRoles.some((cr) => roleAppliesToService({ roleSlug: cr.slug, serviceStartsAt: s.startsAt, timeZone: "America/Bogota" }));
                        const names = cenaRoles.map((cr) => assignmentByRole.get(cr.id)?.member.name).filter(Boolean);
                        return (
                          <td key={r.id} className="border border-[var(--line)] px-3 py-3 align-top">
                            {applies ? <span className={names.length ? "text-[var(--ink)]" : "text-[#c9b8aa]"}>{names.join(", ") || "—"}</span> : <span className="text-[#d6cdc6]">N/A</span>}
                          </td>
                        );
                      }
                      const applies = roleAppliesToService({ roleSlug: r.slug, serviceStartsAt: s.startsAt, timeZone: "America/Bogota" });
                      const a = assignmentByRole.get(r.id);
                      return (
                        <td key={r.id} className="border border-[var(--line)] px-3 py-3 align-top">
                          {applies ? (
                            <span className={a ? "text-[var(--ink)]" : "text-[#c9b8aa]"}>{a?.member.name || "—"}</span>
                          ) : (
                            <span className="text-[#d6cdc6]">N/A</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              {services.length === 0 && (
                <tr><td colSpan={displayRoles.length + 1} className="border border-[var(--line)] px-4 py-10 text-center text-[var(--muted)]">No hay servicios para este mes.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex items-center justify-between gap-4 border-t border-[var(--line)] pt-4 text-xs text-[var(--muted)]">
          <p>ICC Vino Nuevo Jireh · “Id, y haced discípulos a todas las naciones” (Mt 28:19)</p>
          <p>Miércoles 7:00 pm · Domingos 8:30 am</p>
        </div>
      </div>
    </div>
  );
}