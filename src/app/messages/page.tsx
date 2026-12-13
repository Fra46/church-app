import { prisma } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getWhatsAppProvider } from "@/lib/whatsapp";
import { renderTemplate } from "@/lib/reminders/templates";

export const dynamic = "force-dynamic";

type GroupKey = "newcomers" | "single_women" | "single_men" | "servers" | "all";

function groupLabel(key: string) {
  switch (key) {
    case "newcomers": return "Personas nuevas";
    case "single_women": return "Mujeres solas";
    case "single_men": return "Hombres solos";
    case "servers": return "Servidores";
    case "all": return "Todas las personas";
    default: return key;
  }
}

async function getRecipients(group: GroupKey) {
  const base = { active: true as const };
  if (group === "newcomers") return prisma.member.findMany({ where: { ...base, category: "NEWCOMER" }, orderBy: { name: "asc" } });
  if (group === "single_women") return prisma.member.findMany({ where: { ...base, gender: "FEMALE", spouseId: null }, orderBy: { name: "asc" } });
  if (group === "single_men") return prisma.member.findMany({ where: { ...base, gender: "MALE", spouseId: null }, orderBy: { name: "asc" } });
  if (group === "servers") return prisma.member.findMany({ where: { ...base, category: "SERVER" }, orderBy: { name: "asc" } });
  return prisma.member.findMany({ where: base, orderBy: { name: "asc" } });
}

async function sendGroupMessage(formData: FormData) {
  "use server";
  await requireAdmin();
  const group = String(formData.get("group") || "") as GroupKey;
  const template = String(formData.get("template") || "").trim();
  const serviceId = String(formData.get("serviceId") || "").trim();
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

export default async function MessagesPage({ searchParams }: { searchParams: { ok?: string; error?: string; group?: string; serviceId?: string } }) {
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
      prisma.member.count({ where: { active: true, gender: "FEMALE", spouseId: null } }),
      prisma.member.count({ where: { active: true, gender: "MALE", spouseId: null } }),
      prisma.member.count({ where: { active: true, category: "SERVER" } }),
      prisma.member.count({ where: { active: true } }),
    ]).then(([newcomers, singleWomen, singleMen, servers, all]) => ({ newcomers, singleWomen, singleMen, servers, all })),
  ]);

  const selectedService = upcomingServices.find((s) => s.id === selectedServiceId) || upcomingServices[0] || null;
  const serviceFecha = selectedService ? new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" }).format(selectedService.startsAt) : "";
  const serviceHora = selectedService ? new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(selectedService.startsAt) : "";
  const serviceName = selectedService?.serviceType.name || "nuestro culto";
  const defaultTemplate = `Hola {nombre}, te saludamos de la Iglesia Cristiana Cuadrangular Vino Nuevo Jireh. Te recordamos que mañana tenemos *${serviceName}* (${serviceFecha}${serviceHora ? ` a las ${serviceHora}` : ""}). ¡Nos alegrará verte!`;

  const providerName = process.env.WHATSAPP_PROVIDER === "meta" ? "Meta WhatsApp Cloud API" : "Prueba (dry-run)";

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
          { key: "single_women", label: "Mujeres solas", value: counts.singleWomen },
          { key: "single_men", label: "Hombres solos", value: counts.singleMen },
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

          <form action={sendGroupMessage} className="mt-5 space-y-4">
            <label className="block">
              <span className="label">Grupo destinatario</span>
              <select name="group" defaultValue={selectedGroup} className="input">
                <option value="newcomers">Personas nuevas ({counts.newcomers})</option>
                <option value="single_women">Mujeres solas ({counts.singleWomen})</option>
                <option value="single_men">Hombres solos ({counts.singleMen})</option>
                <option value="servers">Servidores ({counts.servers})</option>
                <option value="all">Todas las personas ({counts.all})</option>
              </select>
            </label>

            <label className="block">
              <span className="label">Servicio/culto de referencia</span>
              <select name="serviceId" defaultValue={selectedService?.id || ""} className="input">
                <option value="">(Sin servicio específico)</option>
                {upcomingServices.map((s) => {
                  const d = new Intl.DateTimeFormat("es-CO", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(s.startsAt);
                  return <option key={s.id} value={s.id}>{d} — {s.serviceType.name}</option>;
                })}
              </select>
              <span className="mt-1 block text-xs text-[var(--muted)]">Usa esto para recordar el culto/servicio (por ejemplo, el día anterior).</span>
            </label>

            <label className="block">
              <span className="label">Plantilla del mensaje</span>
              <textarea name="template" rows={6} required defaultValue={defaultTemplate} className="input" />
              <span className="mt-1 block text-xs text-[var(--muted)]">Variables: {"{nombre} {fecha} {hora} {servicio}"}. (También puedes escribir texto libre.)</span>
            </label>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--muted)]">
              Destinatarios actuales del grupo seleccionado: <span className="font-semibold text-[var(--ink)]">{recipients.length}</span>
            </div>

            <button type="submit" className="btn-primary">Enviar mensaje al grupo</button>
          </form>
        </div>

        <div className="card p-6">
          <h2 className="text-xl font-bold text-[var(--ink)]">Destinatarios (vista previa)</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Grupo: <span className="font-semibold text-[var(--ink)]">{groupLabel(selectedGroup)}</span></p>
          <div className="mt-4 max-h-[520px] overflow-auto space-y-2">
            {recipients.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-3 py-2">
                <div>
                  <p className="text-sm font-medium text-[var(--ink)]">{p.name}</p>
                  <p className="text-xs text-[var(--muted)]">{p.phone}{p.gender === "MALE" ? " · Hombre" : p.gender === "FEMALE" ? " · Mujer" : ""}{p.spouseId ? " · Con pareja" : " · Sin pareja"}</p>
                </div>
                <span className={`pill ${p.category === "NEWCOMER" ? "bg-amber-50 text-amber-800" : "bg-[var(--brand-soft)] text-[var(--brand)]"}`}>{p.category === "NEWCOMER" ? "Nueva" : "Servidor"}</span>
              </div>
            ))}
            {recipients.length === 0 && <p className="text-sm text-[var(--muted)]">No hay personas activas en este grupo.</p>}
          </div>
        </div>
      </div>

      <div className="table-wrap">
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
                <td className="px-4 py-4"><span className={`pill ${m.status === "SENT" ? "bg-emerald-50 text-emerald-700" : m.status === "FAILED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{m.status}</span>{m.error && <div className="mt-1 max-w-xs text-xs text-red-600">{m.error}</div>}</td>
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
