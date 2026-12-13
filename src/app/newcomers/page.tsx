import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import CreateEntityButton from "@/components/CreateEntityButton";
import AutoFilterForm from "@/components/AutoFilterForm";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("57")) return `+${digits}`;
  if (digits.length === 10) return `+57${digits}`;
  return digits.startsWith("+") ? digits : `+${digits}`;
}
function isValidPhone(phone: string) { return /^\+?\d{10,15}$/.test(phone.replace(/\s+/g, "")); }
function norm(s: string) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }

async function syncSpouse(memberId: string, spouseId: string | null) {
  const current = await prisma.member.findUnique({ where: { id: memberId }, select: { spouseId: true } });
  const prevSpouseId = current?.spouseId || null;
  if (prevSpouseId && prevSpouseId !== spouseId) {
    await prisma.member.update({ where: { id: prevSpouseId }, data: { spouseId: null } });
  }
  if (spouseId) {
    const spouse = await prisma.member.findUnique({ where: { id: spouseId }, select: { spouseId: true } });
    if (spouse?.spouseId && spouse.spouseId !== memberId) {
      await prisma.member.update({ where: { id: spouse.spouseId }, data: { spouseId: null } });
    }
    await prisma.member.update({ where: { id: spouseId }, data: { spouseId: memberId } });
  }
  await prisma.member.update({ where: { id: memberId }, data: { spouseId } });
}

async function saveNewcomer(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const phone = normalizePhone(String(formData.get("phone") || "").trim());
  const notes = String(formData.get("notes") || "").trim() || null;
  const genderRaw = String(formData.get("gender") || "").trim();
  const gender = genderRaw === "MALE" || genderRaw === "FEMALE" ? genderRaw : null;
  const spouseIdRaw = String(formData.get("spouseId") || "").trim();
  const spouseId = spouseIdRaw || null;
  if (!name || name.length < 2 || name.length > 80) return redirect("/newcomers?error=Nombre+inválido");
  if (!isValidPhone(phone)) return redirect(`/newcomers?error=Teléfono+inválido${id ? `&edit=${id}` : ""}`);
  if (spouseId && spouseId === id) return redirect(`/newcomers?error=${encodeURIComponent("No puedes enlazar la persona consigo misma.")}${id ? `&edit=${id}` : ""}`);

  if (id) {
    await prisma.member.update({ where: { id }, data: { name, phone, notes, gender, category: "NEWCOMER" } });
    await syncSpouse(id, spouseId);
  } else {
    const created = await prisma.member.create({ data: { name, phone, notes, gender, category: "NEWCOMER" } });
    if (spouseId) await syncSpouse(created.id, spouseId);
  }
  revalidatePath("/newcomers"); revalidatePath("/members"); redirect("/newcomers?ok=1");
}

async function toggleNewcomer(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const active = String(formData.get("active") || "") === "true";
  if (!id) return;
  await prisma.member.update({ where: { id }, data: { active: !active } });
  revalidatePath("/newcomers");
  redirect(`/newcomers?ok=${encodeURIComponent(active ? "Persona desactivada correctamente." : "Persona activada correctamente.")}`);
}
async function deleteNewcomer(formData: FormData) {
  "use server";
  await requireAdmin();
  const id = String(formData.get("id") || "");
  if (!id) return;
  const current = await prisma.member.findUnique({ where: { id }, select: { spouseId: true } });
  if (current?.spouseId) await prisma.member.update({ where: { id: current.spouseId }, data: { spouseId: null } });
  await prisma.assignment.deleteMany({ where: { memberId: id } });
  await prisma.member.delete({ where: { id } });
  revalidatePath("/newcomers"); revalidatePath("/members");
  redirect(`/newcomers?ok=${encodeURIComponent("Persona eliminada correctamente.")}`);
}

function NewcomerForm({ editing, allPeople, cancelHref = "/newcomers" }: { editing?: { id: string; name: string; phone: string; notes: string | null; gender?: "MALE" | "FEMALE" | null; spouseId?: string | null } | null; allPeople: Array<{ id: string; name: string; gender: "MALE" | "FEMALE" | null; spouseId: string | null; category: "SERVER" | "NEWCOMER" }>; cancelHref?: string }) {
  const options = allPeople.filter((p) => p.id !== editing?.id && (!p.spouseId || p.spouseId === editing?.id));
  return (
    <form action={saveNewcomer} className="space-y-4">
      <input type="hidden" name="id" value={editing?.id || ""} />
      <label className="block">
        <span className="label">Nombre completo</span>
        <input name="name" required minLength={2} maxLength={80} defaultValue={editing?.name || ""} placeholder="Ej. Ana Pérez" className="input" />
      </label>
      <label className="block">
        <span className="label">WhatsApp</span>
        <input name="phone" required minLength={10} maxLength={15} pattern="[\d\s+]{10,15}" defaultValue={editing?.phone || ""} placeholder="3182475146" className="input" />
        <span className="mt-1 block text-xs text-[var(--muted)]">Se normaliza a formato +57 automáticamente.</span>
      </label>
      <label className="block">
        <span className="label">Género</span>
        <select name="gender" defaultValue={editing?.gender || ""} className="input">
          <option value="">Sin especificar</option>
          <option value="MALE">Hombre</option>
          <option value="FEMALE">Mujer</option>
        </select>
      </label>
      <label className="block">
        <span className="label">Cónyuge (pareja enlazada)</span>
        <select name="spouseId" defaultValue={editing?.spouseId || ""} className="input">
          <option value="">Sin enlace</option>
          {options.map((p) => (
            <option key={p.id} value={p.id}>{p.name} {p.category === "NEWCOMER" ? "(Nueva persona)" : "(Servidor)"}{p.gender === "MALE" ? " · Hombre" : p.gender === "FEMALE" ? " · Mujer" : ""}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="label">Nota (opcional)</span>
        <input name="notes" maxLength={120} defaultValue={editing?.notes || ""} placeholder="Ej. primera visita, invitado por..." className="input" />
      </label>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary">{editing ? "Guardar cambios" : "Agregar persona nueva"}</button>
        {editing && <a href={cancelHref} className="btn-ghost">Cancelar</a>}
      </div>
    </form>
  );
}

export default async function NewcomersPage({ searchParams }: { searchParams: { edit?: string; q?: string; status?: string; page?: string; error?: string; ok?: string } }) {
  const q = (searchParams.q || "").trim();
  const status = searchParams.status || "all";
  const page = Math.max(1, Number(searchParams.page || 1));
  const pageSize = 15;
  const where: Prisma.MemberWhereInput = { category: "NEWCOMER" };
  if (status === "active") where.active = true;
  if (status === "inactive") where.active = false;

  let people;
  let total;
  const editingPromise = searchParams.edit ? prisma.member.findUnique({ where: { id: searchParams.edit } }) : Promise.resolve(null);
  if (q) {
    const all = await prisma.member.findMany({ where, include: { spouse: { select: { name: true } } }, orderBy: [{ active: "desc" }, { createdAt: "desc" }, { name: "asc" }] });
    const nq = norm(q);
    const filtered = all.filter((m) => norm(m.name).includes(nq) || norm(m.phone).includes(nq) || norm(m.notes || "").includes(nq) || norm(m.spouse?.name || "").includes(nq));
    total = filtered.length;
    people = filtered.slice((page - 1) * pageSize, page * pageSize);
  } else {
    [total, people] = await Promise.all([
      prisma.member.count({ where }),
      prisma.member.findMany({ where, include: { spouse: { select: { name: true } } }, orderBy: [{ active: "desc" }, { createdAt: "desc" }, { name: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
    ]);
  }
  const [editing, activeCount, allPeople] = await Promise.all([
    editingPromise,
    prisma.member.count({ where: { active: true, category: "NEWCOMER" } }),
    prisma.member.findMany({ select: { id: true, name: true, gender: true, spouseId: true, category: true }, orderBy: { name: "asc" } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const makeHref = (p: number) => `/newcomers?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${p}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Bienvenida</p>
          <h1 className="page-title mt-2">Personas nuevas</h1>
          <p className="page-sub">Registra personas nuevas que llegan a la iglesia para darles seguimiento y enviarles mensajes.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm">
            <span className="font-semibold text-[var(--ink)]">{activeCount}</span> <span className="text-[var(--muted)]">activas</span>
          </div>
          <CreateEntityButton label="Nueva persona" title="Registrar persona nueva">
            <NewcomerForm allPeople={allPeople} />
          </CreateEntityButton>
        </div>
      </div>

      {searchParams.error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{searchParams.error}</div>}
      {searchParams.ok && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{searchParams.ok === "1" ? "Persona registrada correctamente." : searchParams.ok}</div>}

      {editing && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <a href={`/newcomers?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${page}`} className="absolute inset-0 bg-black/40" aria-label="Cerrar" />
          <div className="relative z-10 w-full max-w-xl rounded-2xl border border-[var(--line)] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-[var(--ink)]">Editar persona nueva</h2>
              <a href={`/newcomers?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${page}`} className="btn-ghost !px-3 !py-2 !text-xs">Cerrar</a>
            </div>
            <NewcomerForm editing={editing} allPeople={allPeople} cancelHref={`/newcomers?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${page}`} />
          </div>
        </div>
      )}

      <div className="card p-5">
        <AutoFilterForm action="/newcomers" className="flex flex-wrap items-end gap-3">
          <label className="block min-w-[240px] flex-1">
            <span className="label">Buscar</span>
            <input name="q" type="search" enterKeyHint="search" autoComplete="off" defaultValue={q} placeholder="Nombre o teléfono..." className="input" />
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
          {(q || status !== "all") && <a href="/newcomers" className="btn-ghost">Limpiar</a>}
        </AutoFilterForm>
      </div>

      <div className="table-wrap">
        <table className="min-w-full text-sm">
          <thead className="bg-[#fafafa] text-left text-[var(--muted)]">
            <tr>
              <th className="px-5 py-4 font-semibold">Persona</th>
              <th className="px-5 py-4 font-semibold">WhatsApp</th>
              <th className="px-5 py-4 font-semibold">Pareja</th>
              <th className="px-5 py-4 font-semibold">Registrada</th>
              <th className="px-5 py-4 font-semibold">Estado</th>
              <th className="px-5 py-4 font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {people.map((m) => (
              <tr key={m.id} className={`border-t border-[var(--line)] ${editing?.id === m.id ? "bg-[var(--gold-soft)]/40" : "hover:bg-[#fcfaf9]"}`}>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--brand-soft)] text-xs font-bold text-[var(--brand)] ring-1 ring-[#ecdeda]">
                      {m.name.split(" ").filter(Boolean).slice(0,2).map(p=>p[0]).join("").toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium text-[var(--ink)]">{m.name} {m.gender === "MALE" ? <span className="ml-1 text-[10px] text-[var(--muted)]">· Hombre</span> : m.gender === "FEMALE" ? <span className="ml-1 text-[10px] text-[var(--muted)]">· Mujer</span> : null}</p>
                      {m.notes && <p className="text-xs text-[var(--muted)]">{m.notes}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 text-[var(--muted)]">{m.phone}</td>
                <td className="px-5 py-4 text-[var(--muted)]">{m.spouse?.name || <span className="text-[#c9b8aa]">Sin enlace</span>}</td>
                <td className="px-5 py-4 text-[var(--muted)]">{new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" }).format(m.createdAt)}</td>
                <td className="px-5 py-4"><span className={`pill ${m.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{m.active ? "Activa" : "Inactiva"}</span></td>
                <td className="px-5 py-4">
                  <div className="flex flex-wrap gap-2">
                    <a href={`/newcomers?edit=${m.id}&q=${encodeURIComponent(q)}&status=${status}&page=${page}`} className="btn-ghost !px-3 !py-1.5 !text-xs">Editar</a>
                    <form action={toggleNewcomer}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="active" value={String(m.active)} /><button className="btn-ghost !px-3 !py-1.5 !text-xs">{m.active ? "Desactivar" : "Activar"}</button></form>
                    <form action={deleteNewcomer}><input type="hidden" name="id" value={m.id} /><button className="btn-danger !px-3 !py-1.5 !text-xs">Eliminar</button></form>
                  </div>
                </td>
              </tr>
            ))}
            {people.length === 0 && <tr><td colSpan={6} className="px-5 py-12 text-center text-[var(--muted)]">{q || status !== "all" ? "No hay resultados para los filtros." : "No hay personas nuevas registradas."}</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-[var(--muted)]">Mostrando {people.length} de {total} personas</p>
        <div className="flex items-center gap-2">
          <a className={`btn-ghost !px-3 !py-2 ${page <= 1 ? "pointer-events-none opacity-40" : ""}`} href={makeHref(page - 1)}>Anterior</a>
          <span className="px-2 text-[var(--muted)]">Página {page} de {totalPages}</span>
          <a className={`btn-ghost !px-3 !py-2 ${page >= totalPages ? "pointer-events-none opacity-40" : ""}`} href={makeHref(page + 1)}>Siguiente</a>
        </div>
      </div>
    </div>
  );
}
