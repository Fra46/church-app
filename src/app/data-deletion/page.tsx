import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Eliminación de datos | ICC Vino Nuevo Jireh",
  description: "Instrucciones para solicitar la eliminación de datos personales en el sistema de ICC Vino Nuevo Jireh.",
};

const updatedAt = "13 de diciembre de 2026";

export default function DataDeletionPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="card p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Legal</p>
        <h1 className="page-title mt-2">Solicitud de eliminación de datos</h1>
        <p className="page-sub">
          La Iglesia Cristiana Cuadrangular Vino Nuevo Jireh ofrece este canal para que las personas puedan solicitar
          la eliminación de sus datos personales registrados en este sistema.
        </p>
        <p className="mt-3 text-xs text-[var(--muted)]">Última actualización: {updatedAt}</p>
      </div>

      <div className="card space-y-6 p-6 sm:p-8 text-sm leading-7 text-[var(--ink-soft)]">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">¿Qué datos pueden eliminarse?</h2>
          <p>Según corresponda, se puede solicitar la eliminación de datos como:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Nombre y número de teléfono/WhatsApp.</li>
            <li>Registro como servidor o persona nueva.</li>
            <li>Asignaciones, historial administrativo o mensajes asociados al registro.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">Cómo solicitar la eliminación</h2>
          <p>Para solicitar la eliminación de tus datos, sigue estos pasos:</p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Comunícate con la administración de la <strong>Iglesia Cristiana Cuadrangular Vino Nuevo Jireh</strong>{" "}
              por los canales oficiales de la iglesia (WhatsApp, teléfono o atención administrativa).
            </li>
            <li>
              Indica claramente que deseas <strong>solicitar la eliminación de tus datos</strong>.
            </li>
            <li>
              Incluye la información necesaria para identificar tu registro (por ejemplo: nombre completo y número de
              teléfono usado en el sistema).
            </li>
          </ol>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">Qué ocurre después</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>La administración verificará la solicitud para confirmar la identidad del registro.</li>
            <li>Se eliminarán o anonimizarán los datos solicitados, cuando aplique.</li>
            <li>
              Algunos datos mínimos podrán conservarse temporalmente si es necesario por razones técnicas, de seguridad o
              respaldo, y luego se eliminarán en el ciclo normal de depuración.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[var(--ink)]">Plazo estimado</h2>
          <p>
            Las solicitudes se atenderán en un plazo razonable. Si se requiere información adicional para ubicar el
            registro, la administración se pondrá en contacto por el mismo medio de la solicitud.
          </p>
        </section>

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Esta página cumple la función de informar el proceso para solicitar la eliminación de datos personales del
          sistema, conforme al requisito de plataformas como Meta.
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-xs text-[var(--muted)]">
          © {new Date().getFullYear()} Iglesia Cristiana Cuadrangular Vino Nuevo Jireh. Todos los derechos reservados.
        </div>
      </div>
    </div>
  );
}
