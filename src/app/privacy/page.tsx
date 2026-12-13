import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de privacidad | ICC Vino Nuevo Jireh",
  description: "Política de privacidad del sistema de horarios y recordatorios de ICC Vino Nuevo Jireh.",
};

const updatedAt = "13 de diciembre de 2026";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="card p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Legal</p>
        <h1 className="page-title mt-2">Política de privacidad</h1>
        <p className="page-sub">
          Esta política describe cómo la Iglesia Cristiana Cuadrangular Vino Nuevo Jireh maneja la información
          dentro de este sistema interno de horarios y recordatorios.
        </p>
        <p className="mt-3 text-xs text-[var(--muted)]">Última actualización: {updatedAt}</p>
      </div>

      <div className="card space-y-6 p-6 sm:p-8 text-sm leading-7 text-[var(--ink-soft)]">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">1. Responsable</h2>
          <p>
            El sistema es operado por la <strong>Iglesia Cristiana Cuadrangular Vino Nuevo Jireh</strong> para fines
            administrativos internos de la iglesia.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">2. Información que se maneja</h2>
          <p>El sistema puede almacenar la siguiente información, según lo registre el administrador autorizado:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Nombres de servidores y personas nuevas.</li>
            <li>Números de teléfono/WhatsApp para envío de recordatorios o mensajes.</li>
            <li>Roles, asignaciones de servicio, fechas y horarios.</li>
            <li>Notas administrativas relacionadas con la organización del servicio.</li>
            <li>Datos de acceso administrativo (correo y credenciales protegidas).</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">3. Finalidad del uso</h2>
          <p>La información se usa únicamente para:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Organizar horarios y asignaciones de servicios/cultos.</li>
            <li>Enviar recordatorios y comunicaciones relacionadas con el servicio.</li>
            <li>Dar seguimiento administrativo interno a personas nuevas cuando corresponda.</li>
            <li>Mantener seguridad, control de acceso y trazabilidad administrativa.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">4. Acceso y confidencialidad</h2>
          <p>
            El acceso al sistema está restringido a personal autorizado. La información no se publica de forma abierta,
            salvo los horarios que la iglesia decida compartir mediante un enlace público de programación.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">5. Compartición de datos</h2>
          <p>
            La información no se vende ni se comercializa. Solo puede ser tratada por servicios tecnológicos necesarios
            para operar la plataforma (por ejemplo, hosting, base de datos o mensajería), bajo la configuración definida
            por la administración de la iglesia.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">6. Conservación y actualización</h2>
          <p>
            Los datos se conservan mientras sean útiles para la operación administrativa de la iglesia. El administrador
            puede actualizar o eliminar registros cuando ya no sean necesarios.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">7. Derechos y solicitudes</h2>
          <p>
            Las personas pueden solicitar al administrador de la iglesia la actualización o eliminación de su información
            de contacto, cuando aplique.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">8. Seguridad</h2>
          <p>
            Se aplican medidas razonables de seguridad técnica y administrativa para proteger la información. Ningún
            sistema es completamente infalible, por lo que también se recomienda usar credenciales seguras y mantener el
            acceso administrativo controlado.
          </p>
        </section>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-xs text-[var(--muted)]">
          © {new Date().getFullYear()} Iglesia Cristiana Cuadrangular Vino Nuevo Jireh. Todos los derechos reservados.
        </div>
      </div>
    </div>
  );
}
