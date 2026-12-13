"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

type Step = { title: string; body: string; href: string; selector?: string };

const STEPS: Step[] = [
  { title: "Inicio", body: "Aquí ves el resumen rápido: servidores, personas nuevas, roles, servicios y recordatorios. Úsalo para entrar a cada módulo.", href: "/", selector: '[data-tour="kpis"]' },
  { title: "Planificador mensual", body: "Genera el mes, navega entre meses y asigna servidores por celda. Cada cambio se guarda automáticamente.", href: "/planner", selector: "main h1" },
  { title: "Asignación aleatoria", body: "Usa “Asignar vacíos al azar” para completar puestos sin cubrir. Para Cena del Señor prioriza parejas casadas enlazadas.", href: "/planner", selector: '[data-tour="auto-assign"]' },
  { title: "Servicios del mes", body: "Abre “Servicios del mes” para editar/eliminar un servicio dentro del modal, sin perder la trazabilidad.", href: "/planner", selector: '[data-tour="services-month"]' },
  { title: "Servidores", body: "Registra servidores con WhatsApp, género y enlace de pareja (cónyuge). Busca por nombre y presiona Enter/Buscar.", href: "/members", selector: "main input[name='q']" },
  { title: "Personas nuevas", body: "Registra personas nuevas que llegan a la iglesia para seguimiento y mensajes de bienvenida/recordatorio.", href: "/newcomers", selector: "main h1" },
  { title: "Roles", body: "Crea o ajusta puestos de servicio. Puedes activar/desactivar y ordenar.", href: "/roles", selector: "main table" },
  { title: "Recordatorios", body: "Genera recordatorios para asignaciones futuras y envía pendientes. El modo prueba (dry-run) no envía WhatsApp real.", href: "/reminders", selector: "main h2" },
  { title: "Mensajes por grupo", body: "Envía mensajes manuales por grupo (personas nuevas, mujeres solas, hombres solos) con plantilla y servicio de referencia.", href: "/messages", selector: "main h1" },
  { title: "Configuración", body: "Configura tipos de servicio, reglas de recordatorio y usuarios. Solo el super admin puede restablecer contraseñas de otros.", href: "/settings", selector: "#seguridad" },
];

const KEY = "icc_tour_step";

export default function GuidedTour({ autoOpen = false, className = "", label = "Guía rápida" }: Readonly<{ autoOpen?: boolean; className?: string; label?: string }>) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const pending = localStorage.getItem(KEY);
    if (pending !== null) {
      const n = Number(pending);
      if (!Number.isNaN(n) && n >= 0 && n < STEPS.length) { setStep(n); setOpen(true); return; }
    }
    const seen = localStorage.getItem("icc_tour_seen");
    if (!seen && autoOpen) setOpen(true);
  }, [autoOpen]);

  const current = STEPS[step];

  useEffect(() => {
    if (!open || !mounted) return;
    const update = () => {
      if (!current.selector) { setRect(null); return; }
      const el = document.querySelector(current.selector);
      if (el) {
        const r = (el as HTMLElement).getBoundingClientRect();
        setRect(r);
        (el as HTMLElement).scrollIntoView({ block: "center", behavior: "smooth" });
      } else {
        setRect(null);
      }
    };
    update();
    const t = setTimeout(update, 250);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => { clearTimeout(t); window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); };
  }, [open, mounted, step, current.selector]);

  function close() {
    localStorage.removeItem(KEY);
    localStorage.setItem("icc_tour_seen", "1");
    setOpen(false);
    setStep(0);
  }

  function goTo(next: number) {
    const target = STEPS[next];
    setStep(next);
    if (window.location.pathname !== target.href) {
      localStorage.setItem(KEY, String(next));
      window.location.href = target.href;
    } else {
      localStorage.setItem(KEY, String(next));
    }
  }

  const tooltipStyle = useMemo(() => {
    if (!rect) return { top: "50%", left: "50%", transform: "translate(-50%, -50%)" } as React.CSSProperties;
    const width = 360;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow > 220 ? rect.bottom + 12 : Math.max(12, rect.top - 210);
    const left = Math.min(window.innerWidth - width - 12, Math.max(12, rect.left));
    return { top, left, width: Math.min(width, window.innerWidth - 24) } as React.CSSProperties;
  }, [rect]);

  const modal = open ? (
    <div className="fixed inset-0 z-[400]">
      <div
        className="absolute inset-0 bg-black/35"
        role="button"
        tabIndex={0}
        aria-label="Cerrar guía"
        onClick={close}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") close(); }}
      />
      {rect && (
        <div className="pointer-events-none fixed rounded-xl border-2 border-[var(--gold)] shadow-[0_0_0_9999px_rgba(0,0,0,0.20)]" style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }} />
      )}
      <div className="fixed rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl" style={tooltipStyle}>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--brand)]">Guía guiada · {step + 1}/{STEPS.length}</p>
        <h3 className="mt-2 text-xl font-bold text-[var(--ink)]">{current.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{current.body}</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <a href={current.href} className="text-sm font-semibold text-[var(--brand)] hover:underline">Ir al módulo →</a>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost !px-3 !py-2" onClick={close}>Cerrar</button>
            {step > 0 && <button type="button" className="btn-ghost !px-3 !py-2" onClick={() => goTo(step - 1)}>Atrás</button>}
            {step < STEPS.length - 1 ? (
              <button type="button" className="btn-primary !px-3 !py-2" onClick={() => goTo(step + 1)}>Siguiente</button>
            ) : (
              <button type="button" className="btn-primary !px-3 !py-2" onClick={close}>Listo</button>
            )}
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button type="button" onClick={() => { setStep(0); localStorage.setItem(KEY, "0"); setOpen(true); }} className={`btn-ghost ${className || "w-full justify-center !py-2"}`}>
        {label}
      </button>
      {mounted && modal ? createPortal(modal, document.body) : null}
    </>
  );
}
