"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const STEPS = [
  { title: "Bienvenido", body: "Este sistema te ayuda a organizar los turnos de servicio y enviar recordatorios por WhatsApp.", href: "/" },
  { title: "Planificador", body: "Genera el mes, asigna servidores por celda (se guarda automático), revisa choques y exporta el horario en PDF/PNG o enlace público.", href: "/planner" },
  { title: "Servidores", body: "Registra personas con su WhatsApp. Puedes buscar, filtrar, editar y desactivar sin perder historial.", href: "/members" },
  { title: "Roles", body: "Crea o ajusta puestos de servicio según la necesidad de la iglesia.", href: "/roles" },
  { title: "Recordatorios", body: "Genera recordatorios para asignaciones futuras y envía los pendientes. En modo prueba no se envían mensajes reales.", href: "/reminders" },
  { title: "Configuración", body: "Ajusta tipos de servicio, reglas de recordatorio, usuarios administradores y cambia tu contraseña.", href: "/settings" },
];

export default function GuidedTour({ autoOpen = false, className = "", label = "Guía rápida" }: { autoOpen?: boolean; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const seen = localStorage.getItem("icc_tour_seen");
    if (!seen && autoOpen) setOpen(true);
  }, [autoOpen]);

  function close() {
    localStorage.setItem("icc_tour_seen", "1");
    setOpen(false);
    setStep(0);
  }

  const modal = open ? (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45" onClick={close} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--brand)]">Guía rápida · {step + 1}/{STEPS.length}</p>
        <h3 className="mt-2 text-2xl font-bold text-[var(--ink)]">{STEPS[step].title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{STEPS[step].body}</p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <a href={STEPS[step].href} className="text-sm font-semibold text-[var(--brand)] hover:underline">Ir a esta sección →</a>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={close}>Cerrar</button>
            {step > 0 && <button type="button" className="btn-ghost" onClick={() => setStep((s) => s - 1)}>Atrás</button>}
            {step < STEPS.length - 1 ? (
              <button type="button" className="btn-primary" onClick={() => setStep((s) => s + 1)}>Siguiente</button>
            ) : (
              <button type="button" className="btn-primary" onClick={close}>Listo</button>
            )}
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button type="button" onClick={() => { setStep(0); setOpen(true); }} className={`btn-ghost ${className || "w-full justify-center !py-2"}`}>
        {label}
      </button>
      {mounted && modal ? createPortal(modal, document.body) : null}
    </>
  );
}