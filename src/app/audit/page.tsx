import { prisma } from "@/lib/db/client";
import { requireSuperAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const ACTION_LABELS: Record<string, string> = {
  login_success: "Inicio de sesión",
  login_failed: "Inicio de sesión fallido",
  login_rate_limited: "Login bloqueado (rate limit)",
  password_changed: "Cambio de contraseña",
  password_reset: "Restablecimiento de contraseña",
  admin_created: "Admin creado",
};

function auditTone(action: string) {
  if (action.includes("failed") || action.includes("rate")) return "bg-red-50 text-red-700";
  if (action.includes("password") || action.includes("admin")) return "bg-amber-50 text-amber-800";
  return "bg-emerald-50 text-emerald-700";
}

export default async function AuditPage() {
  let user;
  try {
    user = await requireSuperAdmin();
  } catch {
    redirect("/");
  }

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Seguridad</p>
        <h1 className="page-title mt-2">Auditoría</h1>
        <p className="page-sub">Registro de eventos de seguridad y permanencia. Visible solo para super admin ({user.email}).</p>
      </div>

      <div className="card overflow-hidden">
        <div className="section-head">
          <div>
            <h2 className="text-lg font-bold text-[var(--ink)]">Eventos recientes</h2>
            <p className="text-sm text-[var(--muted)]">Últimos 200 registros.</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[#fafafa] text-left text-[var(--muted)]">
              <tr>
                <th className="px-5 py-3 font-semibold">Fecha</th>
                <th className="px-5 py-3 font-semibold">Acción</th>
                <th className="px-5 py-3 font-semibold">Correo</th>
                <th className="px-5 py-3 font-semibold">IP</th>
                <th className="px-5 py-3 font-semibold">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t border-[var(--line)] hover:bg-[#fcfaf9]">
                  <td className="px-5 py-3 whitespace-nowrap text-[var(--muted)]">
                    {new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Bogota" }).format(l.createdAt)}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`pill ${auditTone(l.action)}`}>
                      {ACTION_LABELS[l.action] || l.action}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-[var(--muted)]">{l.email || "—"}</td>
                  <td className="px-5 py-3 text-[var(--muted)]">{l.ip || "—"}</td>
                  <td className="px-5 py-3 text-[var(--muted)]">{l.detail || "—"}</td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-[var(--muted)]">Aún no hay eventos registrados.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
