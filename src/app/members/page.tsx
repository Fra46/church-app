import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("57")) return `+${digits}`;
  if (digits.length === 10) return `+57${digits}`;
  return digits.startsWith("+") ? digits : `+${digits}`;
}

async function saveMember(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const phone = normalizePhone(String(formData.get("phone") || "").trim());
  const notes = String(formData.get("notes") || "").trim() || null;
  if (!name || !phone) return;
  if (id) {
    await prisma.member.update({ where: { id }, data: { name, phone, notes } });
  } else {
    await prisma.member.create({ data: { name, phone, notes } });
  }
  revalidatePath("/members");
  redirect("/members");
}

async function toggleMember(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  const active = String(formData.get("active") || "") === "true";
  if (!id) return;
  await prisma.member.update({ where: { id }, data: { active: !active } });
  revalidatePath("/members");
}

async function deleteMember(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  if (!id) return;
  await prisma.assignment.deleteMany({ where: { memberId: id } });
  await prisma.member.delete({ where: { id } });
  revalidatePath("/members");
  revalidatePath("/planner");
}

export default async function MembersPage({ searchParams }: { searchParams: { edit?: string; q?: string } }) {
  const q = (searchParams.q || "").trim();
  const [members, editing] = await Promise.all([
    prisma.member.findMany({
      where: q ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }] } : undefined,
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
    searchParams.edit ? prisma.member.findUnique({ where: { id: searchParams.edit } }) : Promise.resolve(null),
  ]);
  const activeCount = members.filter((m) => m.active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">Equipo</p>
          <h2 className="page-title mt-1">Servidores</h2>
          <p className="page-sub">Gestiona las personas que sirven y reciben recordatorios por WhatsApp.</p>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-white/70 px-4 py-3 text-sm">
          <span className="font-semibold text-[var(--ink)]">{activeCount}</span> <span className="text-[var(--muted)]">activos / {members.length} mostrados</span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_1.6fr]">
        <div className="card p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[var(--ink)]">{editing ? "Editar servidor" : "Nuevo servidor"}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">{editing ? "Actualiza los datos y guarda los cambios." : "Registra nombre y WhatsApp para asignarlo en el planificador."}</p>
            </div>
            {editing && <a href="/members" className="btn-ghost !px-3 !py-2 !text-xs">Cancelar</a>}
          </div>
          <form action={saveMember} className="mt-5 space-y-4">
            <input type="hidden" name="id" value={editing?.id || ""} />
            <label className="block">
              <span className="label">Nombre completo</span>
              <input name="name" required defaultValue={editing?.name || ""} placeholder="Ej. María Isabel" className="input" />
            </label>
            <label className="block">
              <span className="label">WhatsApp</span>
              <input name="phone" required defaultValue={editing?.phone || ""} placeholder="318 247 5146" className="input" />
              <span className="mt-1 block text-xs text-[var(--muted)]">Se normaliza a formato +57 automáticamente.</span>
            </label>
            <label className="block">
              <span className="label">Nota (opcional)</span>
              <input name="notes" defaultValue={editing?.notes || ""} placeholder="Ej. disponible domingos / líder ujieres" className="input" />
            </label>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary">{editing ? "Guardar cambios" : "Agregar servidor"}</button>
              {editing && <a href="/members" className="btn-ghost">Cancelar</a>}
            </div>
          </form>
        </div>

        <div className="card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-xl font-bold text-[var(--ink)]">Listado</h3>
            <form className="flex gap-2" action="/members" method="get">
              <input name="q" defaultValue={q} placeholder="Buscar por nombre o teléfono..." className="input !w-64" />
              <button className="btn-ghost" type="submit">Buscar</button>
              {q && <a href="/members" className="btn-ghost">Limpiar</a>}
            </form>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-[var(--muted)]">
                <tr className="border-b border-[var(--line)]">
                  <th className="py-3 pr-4 font-semibold">Servidor</th>
                  <th className="py-3 pr-4 font-semibold">WhatsApp</th>
                  <th className="py-3 pr-4 font-semibold">Estado</th>
                  <th className="py-3 font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className={`border-b border-[var(--line)] last:border-0 ${editing?.id === m.id ? "bg-[var(--gold-soft)]/30" : "hover:bg-[var(--bg)]/40"}`}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,#ecdcc8,#f6eee5)] text-xs font-bold text-[var(--brand)] ring-1 ring-[var(--line)]">
                          {m.name.split(" ").filter(Boolean).slice(0,2).map(p=>p[0]).join("").toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-[var(--ink)]">{m.name}</p>
                          {m.notes && <p className="text-xs text-[var(--muted)]">{m.notes}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-[var(--muted)]">{m.phone}</td>
                    <td className="py-3 pr-4">
                      <span className={`pill ${m.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{m.active ? "Activo" : "Inactivo"}</span>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <a href={`/members?edit=${m.id}`} className="btn-ghost !px-3 !py-1.5 !text-xs">Editar</a>
                        <form action={toggleMember}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="active" value={String(m.active)} />
                          <button className="btn-ghost !px-3 !py-1.5 !text-xs">{m.active ? "Desactivar" : "Activar"}</button>
                        </form>
                        <form action={deleteMember}>
                          <input type="hidden" name="id" value={m.id} />
                          <button className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
                {members.length === 0 && (
                  <tr><td colSpan={4} className="py-12 text-center text-[var(--muted)]">{q ? "No hay resultados para esa búsqueda." : "No hay servidores registrados aún."}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}