"use client";

import { useMemo, useState } from "react";

type Role = { id: string; name: string; slug: string };
type Member = { id: string; name: string; gender?: "MALE" | "FEMALE" | null; spouseId?: string | null };
type Assignment = { roleId: string; memberId: string; memberName: string };
type ServiceRow = {
  id: string;
  dateLabel: string;
  timeLabel: string;
  typeName: string;
  notes: string | null;
  isSunday: boolean;
  applies: Record<string, boolean>; // roleId -> applies
  assignments: Assignment[];
};

type Props = {
  services: ServiceRow[];
  roles: Role[];
  members: Member[];
};

type CellState = "idle" | "saving" | "saved" | "error";

function isCenaSlug(slug: string) {
  return slug === "cena-del-senor" || slug.startsWith("cena-del-senor");
}

export default function PlannerGrid({ services, roles, members }: Props) {
  const cenaRoles = roles.filter((r) => isCenaSlug(r.slug));
  const cenaHombre = cenaRoles.find((r) => r.slug === "cena-del-senor-hombre" || r.name.toLowerCase().includes("hombre")) || cenaRoles[0] || null;
  const cenaMujer = cenaRoles.find((r) => r.slug === "cena-del-senor-mujer" || r.name.toLowerCase().includes("mujer")) || cenaRoles[1] || null;
  const nonCenaRoles = roles.filter((r) => !isCenaSlug(r.slug));
  const displayRoles = [...nonCenaRoles, ...(cenaRoles.length > 0 ? [{ id: "__cena__", name: "Cena del Señor", slug: "cena-del-senor" }] : [])];

  const initial = useMemo(() => {
    const map: Record<string, Record<string, string>> = {};
    for (const s of services) {
      map[s.id] = {};
      for (const a of s.assignments) map[s.id][a.roleId] = a.memberId;
    }
    return map;
  }, [services]);

  const [values, setValues] = useState<Record<string, Record<string, string>>>(initial);
  const [cellState, setCellState] = useState<Record<string, CellState>>({});
  const [conflicts, setConflicts] = useState<Record<string, string[]>>({});
  const [rowMsg, setRowMsg] = useState<Record<string, string>>({});

  function key(serviceId: string, roleId: string) { return `${serviceId}__${roleId}`; }
  function memberName(id: string) { return members.find((m) => m.id === id)?.name || ""; }

  const coupleOptions = useMemo(() => {
    const byId = new Map(members.map((m) => [m.id, m]));
    const opts: Array<{ value: string; label: string }> = [];
    const seen = new Set<string>();
    for (const m of members) {
      if (!m.spouseId) continue;
      const spouse = byId.get(m.spouseId);
      if (!spouse) continue;
      const male = m.gender === "MALE" ? m : spouse.gender === "MALE" ? spouse : null;
      const female = m.gender === "FEMALE" ? m : spouse.gender === "FEMALE" ? spouse : null;
      if (!male || !female) continue;
      const pairKey = `${male.id}|${female.id}`;
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);
      opts.push({ value: pairKey, label: `${male.name}, ${female.name}` });
    }
    opts.sort((a, b) => a.label.localeCompare(b.label, "es"));
    return opts;
  }, [members]);

  function computeConflicts(serviceId: string, next: Record<string, string>) {
    const seen = new Map<string, string[]>();
    for (const role of roles) {
      const memberId = next[role.id]?.trim();
      if (!memberId) continue;
      const arr = seen.get(memberId) || [];
      arr.push(role.name);
      seen.set(memberId, arr);
    }
    const msgs: string[] = [];
    for (const [memberId, roleNames] of Array.from(seen.entries())) {
      if (roleNames.length > 1) {
        const name = members.find((m) => m.id === memberId)?.name || "Servidor";
        msgs.push(`${name} está asignado en: ${roleNames.join(", ")}`);
      }
    }
    return msgs;
  }

  async function saveOne(serviceId: string, roleId: string, memberId: string) {
    const res = await fetch("/api/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serviceId, roleId, memberId }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Error al guardar");
    return data;
  }

  async function saveCell(serviceId: string, roleId: string, memberId: string) {
    const k = key(serviceId, roleId);
    setCellState((p) => ({ ...p, [k]: "saving" }));
    setRowMsg((p) => ({ ...p, [serviceId]: "" }));
    try {
      await saveOne(serviceId, roleId, memberId);
      setCellState((p) => ({ ...p, [k]: "saved" }));
      setValues((prev) => {
        const nextRow = { ...(prev[serviceId] || {}), [roleId]: memberId };
        const local = computeConflicts(serviceId, nextRow);
        setConflicts((p) => ({ ...p, [serviceId]: local }));
        return { ...prev, [serviceId]: nextRow };
      });
      setTimeout(() => setCellState((p) => (p[k] === "saved" ? { ...p, [k]: "idle" } : p)), 1200);
    } catch (e) {
      setCellState((p) => ({ ...p, [k]: "error" }));
      setRowMsg((p) => ({ ...p, [serviceId]: e instanceof Error ? e.message : "Error al guardar" }));
    }
  }

  async function saveCena(serviceId: string, coupleKey: string) {
    if (!cenaHombre || !cenaMujer) return;
    const k = key(serviceId, "__cena__");
    setCellState((p) => ({ ...p, [k]: "saving" }));
    setRowMsg((p) => ({ ...p, [serviceId]: "" }));
    try {
      let hombreId = "";
      let mujerId = "";
      if (coupleKey) [hombreId, mujerId] = coupleKey.split("|");
      await saveOne(serviceId, cenaHombre.id, hombreId);
      await saveOne(serviceId, cenaMujer.id, mujerId);
      setCellState((p) => ({ ...p, [k]: "saved" }));
      setValues((prev) => {
        const nextRow = { ...(prev[serviceId] || {}), [cenaHombre.id]: hombreId, [cenaMujer.id]: mujerId };
        const local = computeConflicts(serviceId, nextRow);
        setConflicts((p) => ({ ...p, [serviceId]: local }));
        return { ...prev, [serviceId]: nextRow };
      });
      setTimeout(() => setCellState((p) => (p[k] === "saved" ? { ...p, [k]: "idle" } : p)), 1200);
    } catch (e) {
      setCellState((p) => ({ ...p, [k]: "error" }));
      setRowMsg((p) => ({ ...p, [serviceId]: e instanceof Error ? e.message : "Error al guardar" }));
      // keep UI in sync by not changing values
    }
  }

  function onChange(serviceId: string, roleId: string, memberId: string) {
    setValues((prev) => {
      const nextRow = { ...(prev[serviceId] || {}), [roleId]: memberId };
      const local = computeConflicts(serviceId, nextRow);
      setConflicts((p) => ({ ...p, [serviceId]: local }));
      return { ...prev, [serviceId]: nextRow };
    });
    void saveCell(serviceId, roleId, memberId);
  }

  function cenaValue(serviceId: string) {
    if (!cenaHombre || !cenaMujer) return "";
    const h = values[serviceId]?.[cenaHombre.id] || "";
    const m = values[serviceId]?.[cenaMujer.id] || "";
    if (!h && !m) return "";
    return `${h}|${m}`;
  }

  function cenaLabel(serviceId: string) {
    if (!cenaHombre || !cenaMujer) return "";
    const h = values[serviceId]?.[cenaHombre.id] || "";
    const m = values[serviceId]?.[cenaMujer.id] || "";
    const names = [memberName(h), memberName(m)].filter(Boolean);
    return names.join(", ");
  }

  return (
    <div className="table-wrap">
      <table className="min-w-full text-sm">
        <thead className="bg-[#fafafa] text-left text-[var(--muted)]">
          <tr>
            <th className="sticky left-0 z-10 bg-[#fafafa] px-4 py-4 font-semibold min-w-[220px]">Servicio</th>
            {displayRoles.map((r) => (
              <th key={r.id} className="px-3 py-4 font-semibold whitespace-nowrap min-w-[170px]">
                <div>{r.name}</div>
                {isCenaSlug(r.slug) && <div className="mt-0.5 text-[10px] font-normal normal-case tracking-normal text-amber-700">Solo 1er domingo · pareja casada</div>}
              </th>
            ))}
            <th className="px-4 py-4 font-semibold min-w-[180px]">Estado</th>
          </tr>
        </thead>
        <tbody>
          {services.map((s) => {
            const rowConflicts = conflicts[s.id] || [];
            return (
              <tr key={s.id} className="border-t border-[var(--line)] align-top hover:bg-[#fcfaf9]">
                <td className="sticky left-0 z-10 bg-white px-4 py-4">
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${s.isSunday ? "bg-[var(--brand-soft)] text-[var(--brand)] ring-1 ring-[#ecdeda]" : "bg-[#f3f4f6] text-[var(--muted)]"}`}>
                      {s.dateLabel.match(/\d+/)?.[0] || "•"}
                    </div>
                    <div>
                      <div className="font-semibold capitalize text-[var(--ink)]">{s.dateLabel}</div>
                      <div className="text-xs text-[var(--muted)]">{s.timeLabel} · {s.typeName}</div>
                      {s.notes && <div className="mt-0.5 text-xs text-[var(--muted)]">{s.notes}</div>}
                    </div>
                  </div>
                </td>
                {displayRoles.map((r) => {
                  const isCena = isCenaSlug(r.slug);
                  const applies = isCena ? (cenaHombre ? s.applies[cenaHombre.id] : false) : s.applies[r.id];
                  const val = isCena ? cenaValue(s.id) : (values[s.id]?.[r.id] || "");
                  const st = cellState[key(s.id, isCena ? "__cena__" : r.id)] || "idle";
                  const currentLabel = isCena ? cenaLabel(s.id) : "";
                  const currentInOptions = !isCena || !val || coupleOptions.some((o) => o.value === val);
                  return (
                    <td key={r.id} className="px-2 py-3">
                      {applies ? (
                        <div>
                          {isCena ? (
                            <select
                              value={val}
                              onChange={(e) => void saveCena(s.id, e.target.value)}
                              className={`input !py-2 ${val ? "bg-[#fffaf8] border-[#eadfd8]" : ""} ${st === "error" ? "border-red-300" : ""}`}
                            >
                              <option value="">— Sin asignar —</option>
                              {!currentInOptions && val && <option value={val}>{currentLabel || "Pareja asignada"}</option>}
                              {coupleOptions.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </select>
                          ) : (
                            <select
                              value={val}
                              onChange={(e) => onChange(s.id, r.id, e.target.value)}
                              className={`input !py-2 ${val ? "bg-[#fffaf8] border-[#eadfd8]" : ""} ${st === "error" ? "border-red-300" : ""}`}
                            >
                              <option value="">— Sin asignar —</option>
                              {members.map((m) => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                              ))}
                            </select>
                          )}
                          <div className="mt-1 h-4 text-[10px]">
                            {st === "saving" && <span className="text-[var(--muted)]">Guardando...</span>}
                            {st === "saved" && <span className="text-emerald-700">Guardado</span>}
                            {st === "error" && <span className="text-red-600">Error</span>}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-[var(--line)] bg-[var(--bg)]/60 px-3 py-2.5 text-center text-xs text-[#b8a99c]">No aplica</div>
                      )}
                    </td>
                  );
                })}
                <td className="px-4 py-3">
                  {rowConflicts.length > 0 ? (
                    <div className="space-y-1">
                      {rowConflicts.map((c, i) => (
                        <div key={i} className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800">⚠ {c}</div>
                      ))}
                    </div>
                  ) : rowMsg[s.id] ? (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] text-red-700">{rowMsg[s.id]}</div>
                  ) : (
                    <span className="text-[11px] text-[var(--muted)]">Auto-guardado</span>
                  )}
                </td>
              </tr>
            );
          })}
          {services.length === 0 && (
            <tr>
              <td colSpan={displayRoles.length + 2} className="px-6 py-14 text-center">
                <p className="text-lg font-bold text-[var(--ink)]">No hay servicios en este mes</p>
                <p className="mt-2 text-sm text-[var(--muted)]">Genera los cultos o agrega un evento especial.</p>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
