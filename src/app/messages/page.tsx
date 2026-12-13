import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getWhatsAppProvider } from "@/lib/whatsapp";
import { renderTemplate } from "@/lib/reminders/templates";
import MessagesForm from "./MessagesForm";

export const dynamic = "force-dynamic";

type GroupKey = "newcomers" | "single_women" | "single_men" | "servers" | "all";

function groupLabel(key: string) {
  switch (key) {
    case "newcomers": return "Personas nuevas";
    case "single_women": return "Mujeres (todas)";
    case "single_men": return "Hombres (todos)";
    case "servers": return "Servidores";
    case "all": return "Todas las personas";
    default: return key;
  }
}

function genderLabel(gender: string | null) {
  if (gender === "MALE") return " · Hombre";
  if (gender === "FEMALE") return " · Mujer";
  return "";
}

function personCategoryPill(category: string) {
  if (category === "NEWCOMER") return { cls: "bg-amber-50 text-amber-800", label: "Nueva" };
  return { cls: "bg-[var(--brand-soft)] text-[var(--brand)]", label: "Servidor" };
}

function statusPill(status: string) {
  if (status === "SENT") return "bg-emerald-50 text-emerald-700";
  if (status === "FAILED") return "bg-red-50 text-red-700";
  return "bg-amber-50 text-amber-800";
}

async function getRecipients(group: GroupKey) {
  const base = { active: true as const };
  if (group === "newcomers") return prisma.member.findMany({ where: { ...base, category: "NEWCOMER" }, orderBy: { name: "asc" } });
  if (group === "single_women") return prisma.member.findMany({ where: { ...base, gender: "FEMALE" }, orderBy: { name: "asc" } });
  if (group === "single_men") return prisma.member.findMany({ where: { ...base, gender: "MALE" }, orderBy: { name: "asc" } });
  if (group === "servers") return prisma.member.findMany({ where: { ...base, category: "SERVER" }, orderBy: { name: "asc" } });
  return prisma.member.findMany({ where: base, orderBy: { name: "asc" } });
}

async function clearBroadcastLogs() {
  "use server";
  await requireAdmin();
  await prisma.broadcastMessage.deleteMany({});
  revalidatePath("/messages");
  redirect(`/messages?ok=${encodeURIComponent("Historial de mensajes limpiado correctamente.")}`);
}

async function sendGroupMessage(formData: FormData) {
  "use server";
  await requireAdmin();
  const group = String(formData.get("group") ?? "") as GroupKey;
  const template = String(formData.get("template") ?? "").trim();
  const serviceId = String(formData.get("serviceId") ?? "").trim();
  if (!template) { redirect(`/messages?error=${encodeURIComponent("La plantilla no puede estar vacía.")}`); return; }
  if (!["newcomers", "single_women", "single_men", "servers", "all"].includes(group)) { redirect(`/messages?error=${encodeURIComponent("Grupo inválido.")}`); return; }

  let serviceName = "Culto";
  let fecha = "";
  let hora = "";
  if (serviceId) {
    const service = await prisma.service.findUnique({ where: { id: serviceId }, include: { serviceType: true } });
    if (service) {
      serviceName = service.serviceType.name;
      fecha = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" }).format(service.startsAt);
      hora = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(service.startsAt);
    }
  }

  const recipients = await getRecipients(group);
  if (recipients.length === 0) { redirect(`/messages?error=${encodeURIComponent("No hay destinatarios activos para ese grupo.")}`); return; }

  const provider = getWhatsAppProvider();
  let sent = 0;
  let failed = 0;

  for (const person of recipients) {
    const body = renderTemplate(template, {
      nombre: person.name,
      rol: "",
      fecha,
      hora,
      servicio: serviceName,
    });
    const res = await provider.sendText({ to: person.phone, body });
    await prisma.broadcastMessage.create({
      data: {
        groupKey: group,
        recipientId: person.id,
        recipientName: person.name,
        recipientPhone: person.phone,
        body,
        status: res.ok ? "SENT" : "FAILED",
        providerMessageId: res.providerMessageId ?? null,
        error: res.error ?? null,
        sentAt: res.ok ? new Date() : null,
      },
    });
    if (res.ok) sent++; else failed++;
  }

  revalidatePath("/messages");
  redirect(`/messages?ok=${encodeURIComponent(`Mensaje enviado a ${recipients.length} persona(s): ${sent} enviado(s), ${failed} fallido(s).`)}`);
}

export default async function MessagesPage({ searchParams }: Readonly<{ searchParams: { ok?: string; error?: string; group?: string; serviceId?: string } }>) {
  const selectedGroup = (searchParams.group || "newcomers") as GroupKey;
  const selectedServiceId = searchParams.serviceId || "";

  const [upcomingServices, recipients, logs, counts] = await Promise.all([
    prisma.service.findMany({
      where: { startsAt: { gte: new Date() } },
      include: { serviceType: true },
      orderBy: { startsAt: "asc" },
      take: 20,
    }),
    getRecipients(["newcomers", "single_women", "single_men", "servers", "all"].includes(selectedGroup) ? selectedGroup : "newcomers"),
    prisma.broadcastMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    Promise.all([
      prisma.member.count({ where: { active: true, category: "NEWCOMER" } }),
      prisma.member.count({ where: { active: true, gender: "FEMALE" } }),
      prisma.member.count({ where: { active: true, gender: "MALE" } }),
      prisma.member.count({ where: { active: true, category: "SERVER" } }),
      prisma.member.count({ where: { active: true } }),
    ]).then(([newcomers, singleWomen, singleMen, servers, all]) => ({ newcomers, singleWomen, singleMen, servers, all })),
  ]);

  const selectedService = upcomingServices.find((s) => s.id === selectedServiceId) || upcomingServices[0] || null;
  const providerName = process.env.WHATSAPP_PROVIDER === "meta" ? "Meta WhatsApp Cloud API" : "Prueba (dry-run)";
  const serviceOptions = upcomingServices.map((s) => {
    const fecha = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" }).format(s.startsAt);
    const hora = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(s.startsAt);
    const label = new Intl.DateTimeFormat("es-CO", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(s.startsAt) + ` — ${s.serviceType.name}`;
    return { id: s.id, label, name: s.serviceType.name, fecha, hora };
  });
  const groupOptions = [
    { key: "newcomers", label: "Personas nuevas", count: counts.newcomers },
    { key: "single_women", label: "Mujeres (todas)", count: counts.singleWomen },
    { key: "single_men", label: "Hombres (todos)", count: counts.singleMen },
    { key: "servers", label: "Servidores", count: counts.servers },
    { key: "all", label: "Todas las personas", count: counts.all },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Comunicación</p>
          <h1 className="page-title mt-2">Mensajes por grupo</h1>
          <p className="page-sub">Envía mensajes por WhatsApp a personas nuevas o a grupos específicos. Modo actual: <span className="font-semibold text-[var(--ink)]">{providerName}</span>.</p>
        </div>
      </div>

      {searchParams.error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{searchParams.error}</div>}
      {searchParams.ok && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{searchParams.ok}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { key: "newcomers", label: "Personas nuevas", value: counts.newcomers },
          { key: "single_women", label: "Mujeres (todas)", value: counts.singleWomen },
          { key: "single_men", label: "Hombres (todos)", value: counts.singleMen },
          { key: "servers", label: "Servidores", value: counts.servers },
          { key: "all", label: "Todos", value: counts.all },
        ].map((c) => (
          <a key={c.key} href={`/messages?group=${c.key}${selectedService ? `&serviceId=${selectedService.id}` : ""}`} className={`card p-5 card-hover block ${selectedGroup === c.key ? "ring-2 ring-[var(--brand)]" : ""}`}>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">{c.label}</p>
            <p className="mt-2 text-3xl font-extrabold text-[var(--ink)]">{c.value}</p>
            <p className="mt-1 text-xs text-[var(--muted)]">{selectedGroup === c.key ? "Grupo seleccionado" : "Clic para seleccionar"}</p>
          </a>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="card p-6">
          <h2 className="text-xl font-bold text-[var(--ink)]">Enviar mensaje al grupo</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Selecciona un servicio para rellenar fecha/hora, ajusta la plantilla y envía.</p>

          <MessagesForm
            action={sendGroupMessage}
            groups={groupOptions}
            services={serviceOptions}
            selectedGroup={selectedGroup}
            selectedServiceId={selectedService?.id || ""}
            recipientsCount={recipients.length}
          />
        </div>

        <div className="card p-6">
          <h2 className="text-xl font-bold text-[var(--ink)]">Destinatarios (vista previa)</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Grupo: <span className="font-semibold text-[var(--ink)]">{groupLabel(selectedGroup)}</span></p>
          <div className="mt-4 max-h-[520px] overflow-auto space-y-2">
            {recipients.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-3 py-2">
                <div>
                  <p className="text-sm font-medium text-[var(--ink)]">{p.name}</p>
                  <p className="text-xs text-[var(--muted)]">{p.phone}{genderLabel(p.gender)}{p.spouseId ? " · Con pareja" : " · Sin pareja"}</p>
                </div>
                {(() => { const pill = personCategoryPill(p.category); return <span className={`pill ${pill.cls}`}>{pill.label}</span>; })()}
              </div>
            ))}
            {recipients.length === 0 && <p className="text-sm text-[var(--muted)]">No hay personas activas en este grupo.</p>}
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-4">
          <div>
            <h2 className="text-base font-bold text-[var(--ink)]">Historial de envíos</h2>
            <p className="text-sm text-[var(--muted)]">Registro de mensajes enviados por grupo.</p>
          </div>
          <form action={clearBroadcastLogs}>
            <button type="submit" className="btn-danger !px-3 !py-2 !text-xs">Limpiar log</button>
          </form>
        </div>
        <table className="min-w-full text-sm">
          <thead className="bg-[#fafafa] text-left text-[var(--muted)]">
            <tr>
              <th className="px-4 py-4 font-semibold">Fecha</th>
              <th className="px-4 py-4 font-semibold">Grupo</th>
              <th className="px-4 py-4 font-semibold">Destinatario</th>
              <th className="px-4 py-4 font-semibold">Estado</th>
              <th className="px-4 py-4 font-semibold">Mensaje</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((m) => (
              <tr key={m.id} className="border-t border-[var(--line)] align-top hover:bg-[#fcfaf9]">
                <td className="px-4 py-4 whitespace-nowrap text-[var(--muted)]">{new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }).format(m.createdAt)}</td>
                <td className="px-4 py-4 text-[var(--muted)]">{groupLabel(m.groupKey)}</td>
                <td className="px-4 py-4"><div className="font-medium text-[var(--ink)]">{m.recipientName}</div><div className="text-xs text-[var(--muted)]">{m.recipientPhone}</div></td>
                <td className="px-4 py-4"><span className={`pill ${statusPill(m.status)}`}>{m.status}</span>{m.error && <div className="mt-1 max-w-xs text-xs text-red-600">{m.error}</div>}</td>
                <td className="px-4 py-4 max-w-md text-xs leading-relaxed text-[var(--muted)]">{m.body}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-[var(--muted)]">Aún no hay mensajes enviados.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

