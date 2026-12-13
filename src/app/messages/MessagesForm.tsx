"use client";

import { useEffect, useMemo, useState } from "react";

type ServiceOpt = { id: string; label: string; name: string; fecha: string; hora: string };
type GroupOpt = { key: string; label: string; count: number };

export default function MessagesForm({
  action,
  groups,
  services,
  selectedGroup,
  selectedServiceId,
  recipientsCount,
}: Readonly<{
  action: (formData: FormData) => void | Promise<void>;
  groups: GroupOpt[];
  services: ServiceOpt[];
  selectedGroup: string;
  selectedServiceId: string;
  recipientsCount: number;
}>) {
  const [group, setGroup] = useState(selectedGroup);
  const [serviceId, setServiceId] = useState(selectedServiceId);
  const [template, setTemplate] = useState("");

  const service = useMemo(() => services.find((s) => s.id === serviceId) || null, [services, serviceId]);

  useEffect(() => {
    const name = service?.name || "nuestro culto";
    const fecha = service?.fecha || "";
    const hora = service?.hora || "";
    const timePart = hora ? ` a las ${hora}` : "";
    const when = fecha ? ` (${fecha}${timePart})` : "";
    setTemplate(`Hola {nombre}, te saludamos de la Iglesia Cristiana Cuadrangular Vino Nuevo Jireh. Te recordamos que mañana tenemos *${name}*${when}. ¡Nos alegrará verte!`);
  }, [service]);

  return (
    <form action={action} className="mt-5 space-y-4">
      <label className="block">
        <span className="label">Grupo destinatario</span>
        <select name="group" value={group} onChange={(e) => {
          const v = e.target.value;
          setGroup(v);
          const url = new URL(window.location.href);
          url.searchParams.set("group", v);
          if (serviceId) url.searchParams.set("serviceId", serviceId);
          window.location.href = url.toString();
        }} className="input">
          {groups.map((g) => <option key={g.key} value={g.key}>{g.label} ({g.count})</option>)}
        </select>
      </label>

      <label className="block">
        <span className="label">Servicio/culto de referencia</span>
        <select name="serviceId" value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="input">
          <option value="">(Sin servicio específico)</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-[var(--muted)]">Usa esto para recordar el culto/servicio (por ejemplo, el día anterior).</span>
      </label>

      <label className="block">
        <span className="label">Plantilla del mensaje</span>
        <textarea name="template" rows={6} required value={template} onChange={(e) => setTemplate(e.target.value)} className="input" />
        <span className="mt-1 block text-xs text-[var(--muted)]">Variables: {"{nombre} {fecha} {hora} {servicio}"}. (También puedes escribir texto libre.)</span>
      </label>

      <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--muted)]">
        Destinatarios actuales del grupo seleccionado: <span className="font-semibold text-[var(--ink)]">{recipientsCount}</span>
      </div>

      <button type="submit" className="btn-primary">Enviar mensaje al grupo</button>
    </form>
  );
}
