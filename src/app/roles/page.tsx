import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CENA_DEL_SENOR_SLUG } from "@/lib/schedule/rules";
import CreateEntityButton from "@/components/CreateEntityButton";
import AutoFilterForm from "@/components/AutoFilterForm";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

function slugify(name: string): string {
  return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
function norm(s: string) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }

async function saveRole(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length < 2 || name.length > 60) {
    const edit = id ? `&edit=${id}` : "";
    redirect(`/roles?error=Nombre+inválido${edit}`);
  }
  if (id) {
    await prisma.role.update({ where: { id }, data: { name } });
  } else {
    const slug = slugify(name);
    if (!slug) { redirect("/roles?error=Nombre+inválido"); return; }
    const existing = await prisma.role.findUnique({ where: { slug } });
    if (existing) { redirect("/roles?error=Ya+existe+un+rol+con+ese+nombre"); return; }
    const max = await prisma.role.aggregate({ _max: { sortOrder: true } });
    await prisma.role.create({ data: { name, slug, sortOrder: (max._max.sortOrder ?? 0) + 1, active: true } });
  }
  revalidatePath("/roles"); revalidatePath("/planner"); redirect("/roles?ok=1");
}

async function toggleRole(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? ""); const active = String(formData.get("active") ?? "") === "true";
  if (!id) return;
  await prisma.role.update({ where: { id }, data: { active: !active } });
  revalidatePath("/roles"); revalidatePath("/planner");
  redirect(`/roles?ok=${encodeURIComponent(active ? "Rol desactivado correctamente." : "Rol activado correctamente.")}`);
}

async function moveRole(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") ?? ""); const dir = String(formData.get("dir") ?? "");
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
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const count = await prisma.assignment.count({ where: { roleId: id } });
  if (count > 0) { redirect(`/roles?error=${encodeURIComponent("No se puede eliminar: el rol tiene asignaciones. Desactívalo o reasigna primero.")}`); return; }
  await prisma.role.delete({ where: { id } });
  revalidatePath("/roles"); revalidatePath("/planner"); redirect(`/roles?ok=${encodeURIComponent("Rol eliminado correctamente.")}`);
}

function RoleForm({ editing, cancelHref = "/roles" }: Readonly<{ editing?: { id: string; name: string } | null; cancelHref?: string }>) {
  return (
    <form action={saveRole} className="space-y-4">
      <input type="hidden" name="id" value={editing?.id || ""} />
      <label className="block">
        <span className="label">Nombre del rol</span>
        <input name="name" required minLength={2} maxLength={60} defaultValue={editing?.name || ""} placeholder="Ej. Proyección, Sonido, Aseo..." className="input" />
      </label>
      {editing && <p className="text-xs text-[var(--muted)]">El identificador (slug) se mantiene para no romper reglas/asignaciones existentes.</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary">{editing ? "Guardar cambios" : "Agregar rol"}</button>
        {editing && <a href={cancelHref} className="btn-ghost">Cancelar</a>}
      </div>
    </form>
  );
}

export default async function RolesPage({ searchParams }: Readonly<{ searchParams: { edit?: string; q?: string; status?: string; error?: string; ok?: string; page?: string } }>) {
  const q = (searchParams.q || "").trim();
  const status = searchParams.status || "all";
  const page = Math.max(1, Number(searchParams.page || 1));
  const pageSize = 15;
  const where: Prisma.RoleWhereInput = {};
  if (status === "active") where.active = true;
  if (status === "inactive") where.active = false;

  let roles;
  let total;
  const editingPromise = searchParams.edit ? prisma.role.findUnique({ where: { id: searchParams.edit } }) : Promise.resolve(null);
  if (q) {
    const all = await prisma.role.findMany({ where, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { assignments: true } } } });
    const nq = norm(q);
    const filtered = all.filter((r) => norm(r.name).includes(nq) || norm(r.slug).includes(nq));
    total = filtered.length;
    roles = filtered.slice((page - 1) * pageSize, page * pageSize);
  } else {
    [total, roles] = await Promise.all([
      prisma.role.count({ where }),
      prisma.role.findMany({ where, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { assignments: true } } }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
  }
  const editing = await editingPromise;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const makeHref = (p: number) => `/roles?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${p}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Configuración</p>
          <h1 className="page-title mt-2">Roles / Puestos</h1>
          <p className="page-sub">Configura los puestos de servicio. Escalable sin tocar código.</p>
        </div>
        <CreateEntityButton label="Nuevo rol" title="Nuevo rol">
          <RoleForm />
        </CreateEntityButton>
      </div>

      {searchParams.error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{searchParams.error}</div>}
      {searchParams.ok && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{searchParams.ok === "1" ? "Cambios guardados correctamente." : searchParams.ok}</div>}

      {editing && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <a href={`/roles?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${page}`} className="absolute inset-0 bg-black/40" aria-label="Cerrar" />
          <div className="relative z-10 w-full max-w-xl rounded-2xl border border-[var(--line)] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-[var(--ink)]">Editar rol</h2>
              <a href={`/roles?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${page}`} className="btn-ghost !px-3 !py-2 !text-xs">Cerrar</a>
            </div>
            <RoleForm editing={editing} cancelHref={`/roles?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${page}`} />
          </div>
        </div>
      )}

      <div className="card p-5">
        <AutoFilterForm action="/roles" className="flex flex-wrap items-end gap-3">
          <label className="block min-w-[240px] flex-1">
            <span className="label">Buscar</span>
            <input name="q" type="search" enterKeyHint="search" autoComplete="off" defaultValue={q} placeholder="Nombre del rol..." className="input" />
          </label>
          <label className="block w-44">
            <span className="label">Estado</span>
            <select name="status" defaultValue={status} className="input">
              <option value="all">Todos</option>
              <option value="active">Activos</option>
              <option value="inactive">Inactivos</option>
            </select>
          </label>
          <button type="submit" className="btn-ghost">Buscar</button>
          {(q || status !== "all") && <a href="/roles" className="btn-ghost">Limpiar</a>}
        </AutoFilterForm>
      </div>

      <div className="table-wrap">
        <table className="min-w-full text-sm">
          <thead className="bg-[#fafafa] text-left text-[var(--muted)]">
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
              <tr key={r.id} className={`border-t border-[var(--line)] ${editing?.id === r.id ? "bg-[var(--gold-soft)]/30" : "hover:bg-[#fcfaf9]"}`}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <span className="mr-2 text-[var(--muted)]">{r.sortOrder}</span>
                    <form action={moveRole}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="dir" value="up" /><button type="submit" className="rounded-md border border-[var(--line)] px-2 py-1 text-xs hover:bg-white disabled:opacity-30" disabled={idx===0 && page===1}>↑</button></form>
                    <form action={moveRole}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="dir" value="down" /><button type="submit" className="rounded-md border border-[var(--line)] px-2 py-1 text-xs hover:bg-white disabled:opacity-30" disabled={idx===roles.length-1 && page===totalPages}>↓</button></form>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[var(--ink)]">{r.name}</p>
                  <p className="text-xs text-[var(--muted)]">{r.slug}</p>
                </td>
                <td className="px-4 py-3">{r.slug === CENA_DEL_SENOR_SLUG ? <span className="pill bg-amber-50 text-amber-800">Solo 1er domingo</span> : <span className="text-[var(--muted)]">Todos</span>}</td>
                <td className="px-4 py-3 text-[var(--muted)]">{r._count.assignments}</td>
                <td className="px-4 py-3"><span className={`pill ${r.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{r.active ? "Activo" : "Inactivo"}</span></td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <a href={`/roles?edit=${r.id}&q=${encodeURIComponent(q)}&status=${status}&page=${page}`} className="btn-ghost !px-3 !py-1.5 !text-xs">Editar</a>
                    <form action={toggleRole}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(r.active)} /><button type="submit" className="btn-ghost !px-3 !py-1.5 !text-xs">{r.active ? "Desactivar" : "Activar"}</button></form>
                    <form action={deleteRole}><input type="hidden" name="id" value={r.id} /><button type="submit" className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button></form>
                  </div>
                </td>
              </tr>
            ))}
            {roles.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-[var(--muted)]">No hay roles para los filtros.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-[var(--muted)]">Mostrando {roles.length} de {total} roles</p>
        <div className="flex items-center gap-2">
          <a className={`btn-ghost !px-3 !py-2 ${page <= 1 ? "pointer-events-none opacity-40" : ""}`} href={makeHref(page - 1)}>Anterior</a>
          <span className="px-2 text-[var(--muted)]">Página {page} de {totalPages}</span>
          <a className={`btn-ghost !px-3 !py-2 ${page >= totalPages ? "pointer-events-none opacity-40" : ""}`} href={makeHref(page + 1)}>Siguiente</a>
        </div>
      </div>
    </div>
  );
}


