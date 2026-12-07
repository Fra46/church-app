import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CENA_DEL_SENOR_SLUG } from "@/lib/schedule/rules";

export const dynamic = "force-dynamic";

function slugify(name: string): string {
  return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function saveRole(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  if (!name) return;
  if (id) {
    await prisma.role.update({ where: { id }, data: { name } });
  } else {
    const max = await prisma.role.aggregate({ _max: { sortOrder: true } });
    await prisma.role.create({ data: { name, slug: slugify(name), sortOrder: (max._max.sortOrder ?? 0) + 1, active: true } });
  }
  revalidatePath("/roles");
  revalidatePath("/planner");
  redirect("/roles");
}

async function toggleRole(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  const active = String(formData.get("active") || "") === "true";
  if (!id) return;
  await prisma.role.update({ where: { id }, data: { active: !active } });
  revalidatePath("/roles"); revalidatePath("/planner");
}

async function moveRole(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  const dir = String(formData.get("dir") || "");
  const roles = await prisma.role.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  const idx = roles.findIndex((r) => r.id === id);
  if (idx < 0) return;
  const swapWith = dir === "up" ? idx - 1 : idx + 1;
  if (swapWith < 0 || swapWith >= roles.length) return;
  const a = roles[idx]; const b = roles[swapWith];
  await prisma.$transaction([
    prisma.role.update({ where: { id: a.id }, data: { sortOrder: b.sortOrder } }),
    prisma.role.update({ where: { id: b.id }, data: { sortOrder: a.sortOrder } }),
  ]);
  revalidatePath("/roles"); revalidatePath("/planner");
}

async function deleteRole(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  if (!id) return;
  const count = await prisma.assignment.count({ where: { roleId: id } });
  if (count > 0) {
    redirect(`/roles?error=${encodeURIComponent("No se puede eliminar: el rol tiene asignaciones. Desactívalo o reasigna primero.")}`);
  }
  await prisma.role.delete({ where: { id } });
  revalidatePath("/roles"); revalidatePath("/planner");
  redirect("/roles");
}

export default async function RolesPage({ searchParams }: { searchParams: { edit?: string; error?: string } }) {
  const [roles, editing] = await Promise.all([
    prisma.role.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { assignments: true } } } }),
    searchParams.edit ? prisma.role.findUnique({ where: { id: searchParams.edit } }) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">Configuración</p>
        <h2 className="page-title mt-1">Roles / Puestos</h2>
        <p className="page-sub">Configura los puestos de servicio. Escalable sin tocar código.</p>
      </div>

      {searchParams.error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{searchParams.error}</div>
      )}

      <div className="rounded-2xl border border-[#ead7b8] bg-[#fbf3e8] px-5 py-4 text-sm text-[#7a4a22]">
        <span className="font-semibold">Regla activa:</span> <span className="font-semibold">Cena del Señor</span> solo se asigna el <span className="font-semibold">primer domingo del mes</span>.
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.6fr]">
        <div className="card p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-xl font-bold text-[var(--ink)]">{editing ? "Editar rol" : "Nuevo rol"}</h3>
            {editing && <a href="/roles" className="btn-ghost !px-3 !py-2 !text-xs">Cancelar</a>}
          </div>
          <form action={saveRole} className="mt-5 space-y-4">
            <input type="hidden" name="id" value={editing?.id || ""} />
            <label className="block">
              <span className="label">Nombre del rol</span>
              <input name="name" required defaultValue={editing?.name || ""} placeholder="Ej. Proyección, Sonido, Aseo..." className="input" />
            </label>
            {editing && <p className="text-xs text-[var(--muted)]">El identificador (slug) se mantiene para no romper reglas/asignaciones existentes.</p>}
            <div className="flex gap-2">
              <button type="submit" className="btn-primary">{editing ? "Guardar cambios" : "Agregar rol"}</button>
              {editing && <a href="/roles" className="btn-ghost">Cancelar</a>}
            </div>
          </form>
        </div>

        <div className="table-wrap">
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--bg)] text-left text-[var(--muted)]">
              <tr>
                <th className="px-4 py-4 font-semibold">Orden</th>
                <th className="px-4 py-4 font-semibold">Rol</th>
                <th className="px-4 py-4 font-semibold">Regla</th>
                <th className="px-4 py-4 font-semibold">Uso</th>
                <th className="px-4 py-4 font-semibold">Estado</th>
                <th className="px-4 py-4 font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r, idx) => (
                <tr key={r.id} className={`border-t border-[var(--line)] ${editing?.id === r.id ? "bg-[var(--gold-soft)]/30" : "hover:bg-[var(--bg)]/40"}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <span className="mr-2 text-[var(--muted)]">{r.sortOrder}</span>
                      <form action={moveRole}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="dir" value="up" /><button className="rounded-md border border-[var(--line)] px-2 py-1 text-xs hover:bg-white disabled:opacity-30" disabled={idx===0}>↑</button></form>
                      <form action={moveRole}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="dir" value="down" /><button className="rounded-md border border-[var(--line)] px-2 py-1 text-xs hover:bg-white disabled:opacity-30" disabled={idx===roles.length-1}>↓</button></form>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[var(--ink)]">{r.name}</p>
                    <p className="text-xs text-[var(--muted)]">{r.slug}</p>
                  </td>
                  <td className="px-4 py-3">{r.slug === CENA_DEL_SENOR_SLUG ? <span className="pill bg-amber-50 text-amber-800">Solo 1er domingo</span> : <span className="text-[var(--muted)]">Todos</span>}</td>
                  <td className="px-4 py-3 text-[var(--muted)]">{r._count.assignments} asignaciones</td>
                  <td className="px-4 py-3"><span className={`pill ${r.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{r.active ? "Activo" : "Inactivo"}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <a href={`/roles?edit=${r.id}`} className="btn-ghost !px-3 !py-1.5 !text-xs">Editar</a>
                      <form action={toggleRole}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(r.active)} /><button className="btn-ghost !px-3 !py-1.5 !text-xs">{r.active ? "Desactivar" : "Activar"}</button></form>
                      <form action={deleteRole}><input type="hidden" name="id" value={r.id} /><button className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button></form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}