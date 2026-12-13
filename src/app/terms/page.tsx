import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Condiciones del servicio | ICC Vino Nuevo Jireh",
  description: "Condiciones de uso del sistema de horarios y recordatorios de ICC Vino Nuevo Jireh.",
};

const updatedAt = "13 de diciembre de 2026";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="card p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Legal</p>
        <h1 className="page-title mt-2">Condiciones del servicio</h1>
        <p className="page-sub">
          Estas condiciones regulan el uso del sistema interno de horarios y recordatorios de la Iglesia Cristiana
          Cuadrangular Vino Nuevo Jireh.
        </p>
        <p className="mt-3 text-xs text-[var(--muted)]">Última actualización: {updatedAt}</p>
      </div>

      <div className="card space-y-6 p-6 sm:p-8 text-sm leading-7 text-[var(--ink-soft)]">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">1. Uso autorizado</h2>
          <p>
            Este sistema es una herramienta interna de la iglesia. Su acceso y uso están permitidos únicamente para
            administradores y personas autorizadas por la Iglesia Cristiana Cuadrangular Vino Nuevo Jireh.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">2. Responsabilidad del usuario</h2>
          <p>Quien use el sistema se compromete a:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Usar la información solo para fines administrativos y ministeriales de la iglesia.</li>
            <li>No compartir credenciales de acceso con personas no autorizadas.</li>
            <li>Registrar información veraz y necesaria para la organización de servicios.</li>
            <li>No usar el sistema para enviar mensajes indebidos, spam o contenidos ajenos al propósito de la iglesia.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">3. Información y contenido</h2>
          <p>
            La administración de la iglesia es responsable de la información que registra en el sistema (nombres,
            teléfonos, roles, horarios y mensajes). Debe contar con la autorización correspondiente para usar los datos
            de contacto con fines de comunicación y recordatorios.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">4. Disponibilidad del servicio</h2>
          <p>
            El sistema se proporciona “tal cual” y puede estar sujeto a mantenimiento, cambios, interrupciones o fallas
            técnicas. La iglesia procurará mantenerlo disponible y actualizado, sin garantizar disponibilidad ininterrumpida.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">5. Mensajería y recordatorios</h2>
          <p>
            Las funciones de mensajes y recordatorios están diseñadas para apoyar la coordinación de servicios. El envío
            puede depender de servicios externos (por ejemplo WhatsApp o proveedores técnicos), por lo que la entrega no
            puede garantizarse en todos los casos.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">6. Propiedad y licencia</h2>
          <p>
            El software, su código y diseño están protegidos por derechos de autor y por la licencia aplicable del
            proyecto. Salvo autorización expresa, no está permitido copiar, redistribuir o comercializar el sistema.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">7. Suspensión de acceso</h2>
          <p>
            La administración puede limitar o revocar el acceso al sistema cuando haya uso indebido, riesgo de seguridad
            o necesidad operativa.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">8. Cambios en las condiciones</h2>
          <p>
            Estas condiciones pueden actualizarse para reflejar cambios operativos o técnicos del sistema. La versión
            vigente será la publicada en esta página.
          </p>
        </section>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-xs text-[var(--muted)]">
          © {new Date().getFullYear()} Iglesia Cristiana Cuadrangular Vino Nuevo Jireh. Todos los derechos reservados.
        </div>
      </div>
    </div>
  );
}
