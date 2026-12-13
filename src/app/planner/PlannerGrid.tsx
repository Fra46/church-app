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

async function saveAssignment(serviceId: string, roleId: string, memberId: string) {
  const res = await fetch("/api/assignments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serviceId, roleId, memberId }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.error || "Error al guardar");
  return data;
}

function pickCenaRole(cenaRoles: Role[], keyword: "hombre" | "mujer", fallback: Role | null) {
  const bySlug = cenaRoles.find((r) => r.slug === `cena-del-senor-${keyword}`);
  if (bySlug) return bySlug;
  const byName = cenaRoles.find((r) => r.name.toLowerCase().includes(keyword));
  return byName || fallback;
}

function pickByGender(m: Member, spouse: Member, gender: "MALE" | "FEMALE") {
  if (m.gender === gender) return m;
  if (spouse.gender === gender) return spouse;
  return null;
}

function resolveCouple(m: Member, spouse: Member) {
  const male = pickByGender(m, spouse, "MALE");
  const female = pickByGender(m, spouse, "FEMALE");
  if (!male || !female) return null;
  return { value: `${male.id}|${female.id}`, label: `${male.name}, ${female.name}` };
}

function buildCoupleOptions(members: Member[]) {
  const byId = new Map(members.map((m) => [m.id, m]));
  const opts: Array<{ value: string; label: string }> = [];
  const seen = new Set<string>();
  for (const m of members) {
    if (!m.spouseId) continue;
    const spouse = byId.get(m.spouseId);
    if (!spouse) continue;
    const couple = resolveCouple(m, spouse);
    if (!couple || seen.has(couple.value)) continue;
    seen.add(couple.value);
    opts.push(couple);
  }
  opts.sort((a, b) => a.label.localeCompare(b.label, "es"));
  return opts;
}

export default function PlannerGrid({ services, roles, members }: Readonly<Props>) {
  const cenaRoles = roles.filter((r) => isCenaSlug(r.slug));
  const cenaHombre = pickCenaRole(cenaRoles, "hombre", cenaRoles[0] || null);
  const cenaMujer = pickCenaRole(cenaRoles, "mujer", cenaRoles[1] || null);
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

  const key = (serviceId: string, roleId: string) => `${serviceId}__${roleId}`;
  const memberName = (id: string) => members.find((m) => m.id === id)?.name || "";
  const coupleOptions = useMemo(() => buildCoupleOptions(members), [members]);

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

  function setSavedState(k: string, serviceId: string, nextRow: Record<string, string>) {
    setCellState((p) => ({ ...p, [k]: "saved" }));
    setConflicts((p) => ({ ...p, [serviceId]: computeConflicts(serviceId, nextRow) }));
    setValues((prev) => ({ ...prev, [serviceId]: { ...(prev[serviceId] ?? {}), ...nextRow } }));
    setTimeout(() => setCellState((p) => (p[k] === "saved" ? { ...p, [k]: "idle" } : p)), 1200);
  }

  function setErrorState(k: string, serviceId: string, error: unknown) {
    setCellState((p) => ({ ...p, [k]: "error" }));
    setRowMsg((p) => ({ ...p, [serviceId]: error instanceof Error ? error.message : "Error al guardar" }));
  }

  async function saveCell(serviceId: string, roleId: string, memberId: string) {
    const k = key(serviceId, roleId);
    setCellState((p) => ({ ...p, [k]: "saving" }));
    setRowMsg((p) => ({ ...p, [serviceId]: "" }));
    try {
      await saveAssignment(serviceId, roleId, memberId);
      const nextRow = { ...(values[serviceId] ?? {}), [roleId]: memberId };
      setSavedState(k, serviceId, nextRow);
    } catch (e) {
      setErrorState(k, serviceId, e);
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
      await saveAssignment(serviceId, cenaHombre.id, hombreId);
      await saveAssignment(serviceId, cenaMujer.id, mujerId);
      const nextRow = { ...(values[serviceId] ?? {}), [cenaHombre.id]: hombreId, [cenaMujer.id]: mujerId };
      setSavedState(k, serviceId, nextRow);
    } catch (e) {
      setErrorState(k, serviceId, e);
    }
  }

  function onChange(serviceId: string, roleId: string, memberId: string) {
    const nextRow = { ...(values[serviceId] ?? {}), [roleId]: memberId };
    setValues((prev) => ({ ...prev, [serviceId]: nextRow }));
    setConflicts((p) => ({ ...p, [serviceId]: computeConflicts(serviceId, nextRow) }));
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
    return [memberName(h), memberName(m)].filter(Boolean).join(", ");
  }

  function getCenaApplies(service: ServiceRow) {
    if (!cenaHombre) return false;
    return service.applies[cenaHombre.id];
  }

  function getCellInfo(service: ServiceRow, role: Role) {
    const isCena = isCenaSlug(role.slug);
    const applies = isCena ? getCenaApplies(service) : service.applies[role.id];
    const value = isCena ? cenaValue(service.id) : (values[service.id]?.[role.id] || "");
    const state = cellState[key(service.id, isCena ? "__cena__" : role.id)] || "idle";
    return { isCena, applies, value, state };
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
                      {rowConflicts.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {rowConflicts.map((c) => <div key={`${s.id}-${c}`} className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] text-amber-800">⚠ {c}</div>)}
                        </div>
                      )}
                      {rowMsg[s.id] && <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[10px] text-red-700">{rowMsg[s.id]}</div>}
                    </div>
                  </div>
                </td>
                {displayRoles.map((r) => {
                  const { isCena, applies, value, state } = getCellInfo(s, r);
                  const currentLabel = isCena ? cenaLabel(s.id) : "";
                  const currentInOptions = !isCena || !value || coupleOptions.some((o) => o.value === value);
                  return (
                    <td key={r.id} className="px-2 py-3">
                      {applies ? (
                        <div>
                          {isCena ? (
                            <select
                              value={value}
                              onChange={(e) => void saveCena(s.id, e.target.value)}
                              className={`input !py-2 ${value ? "bg-[#fffaf8] border-[#eadfd8]" : ""} ${state === "error" ? "border-red-300" : ""}`}
                            >
                              <option value="">— Sin asignar —</option>
                              {!currentInOptions && value && <option value={value}>{currentLabel || "Pareja asignada"}</option>}
                              {coupleOptions.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </select>
                          ) : (
                            <select
                              value={value}
                              onChange={(e) => onChange(s.id, r.id, e.target.value)}
                              className={`input !py-2 ${value ? "bg-[#fffaf8] border-[#eadfd8]" : ""} ${state === "error" ? "border-red-300" : ""}`}
                            >
                              <option value="">— Sin asignar —</option>
                              {members.map((m) => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                              ))}
                            </select>
                          )}
                          <div className="mt-1 h-4 text-[10px]">
                            {state === "saving" && <span className="text-[var(--muted)]">Guardando...</span>}
                            {state === "saved" && <span className="text-emerald-700">Guardado</span>}
                            {state === "error" && <span className="text-red-600">Error</span>}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-[var(--line)] bg-[var(--bg)]/60 px-3 py-2.5 text-center text-xs text-[#b8a99c]">No aplica</div>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {services.length === 0 && (
            <tr>
              <td colSpan={displayRoles.length + 1} className="px-6 py-14 text-center">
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
