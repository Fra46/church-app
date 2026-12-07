import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { makeSessionToken, validateAdminLogin, verifySessionToken, getSessionCookieName } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function loginAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") || "");
  const password = String(formData.get("password") || "");
  const next = String(formData.get("next") || "/");
  if (!validateAdminLogin(email, password)) {
    redirect(`/login?error=1&next=${encodeURIComponent(next)}`);
  }
  cookies().set(getSessionCookieName(), makeSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect(next.startsWith("/") ? next : "/");
}

export default async function LoginPage({ searchParams }: { searchParams: { error?: string; next?: string } }) {
  const token = cookies().get(getSessionCookieName())?.value;
  if (verifySessionToken(token)) redirect(searchParams.next || "/");
  const hasError = searchParams.error === "1";
  const next = searchParams.next || "/";

  return (
    <div className="mx-auto flex min-h-[85vh] max-w-6xl items-center justify-center">
      <div className="grid w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-white shadow-sm lg:grid-cols-[1.1fr_0.9fr]">
        {/* Brand panel */}
        <div className="relative flex flex-col justify-between bg-[linear-gradient(160deg,#5f2f21_0%,#7a3e2c_45%,#a0624d_100%)] p-8 text-white sm:p-10">
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "24px 24px" }} />
          <div className="relative">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/ig-profile.jpg" alt="Logo ICC Vino Nuevo Jireh" className="h-16 w-16 rounded-2xl object-cover ring-2 ring-white/20" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-cuadrangular.jpg" alt="Logo Iglesia Cuadrangular" className="h-16 w-16 rounded-2xl bg-white object-contain p-1 ring-2 ring-white/20" />
            </div>
            <p className="mt-8 text-xs font-bold uppercase tracking-[0.24em] text-white/75">Iglesia Cristiana Cuadrangular</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">Vino Nuevo <span className="text-[#f1dccb]">Jireh</span></h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-white/85">
              Plataforma interna para la organización de turnos de servicio y el envío de recordatorios por WhatsApp.
            </p>
          </div>
          <div className="relative mt-10 space-y-3 text-sm text-white/85">
            <div className="flex items-center gap-3"><span className="h-1.5 w-1.5 rounded-full bg-[#f1dccb]" />Horarios: Miércoles 7:00 pm · Domingos 8:30 am</div>
            <div className="flex items-center gap-3"><span className="h-1.5 w-1.5 rounded-full bg-[#f1dccb]" />“Id, y haced discípulos a todas las naciones.” — Mateo 28:19</div>
          </div>
        </div>

        {/* Form panel */}
        <div className="flex items-center p-8 sm:p-10">
          <div className="w-full">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Acceso</p>
            <h2 className="mt-2 text-3xl font-extrabold text-[var(--ink)]">Iniciar sesión</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">Ingresa con la cuenta administrativa para gestionar horarios y recordatorios.</p>

            {hasError && (
              <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                Correo o contraseña incorrectos. Verifica tus datos.
              </div>
            )}

            <form action={loginAction} className="mt-8 space-y-5">
              <input type="hidden" name="next" value={next} />
              <label className="block">
                <span className="label">Correo electrónico</span>
                <input name="email" type="email" required defaultValue={process.env.ADMIN_EMAIL || ""} className="input" placeholder="correo@ejemplo.com" />
              </label>
              <label className="block">
                <span className="label">Contraseña</span>
                <input name="password" type="password" required className="input" placeholder="Ingresa tu contraseña" />
              </label>
              <button type="submit" className="btn-primary w-full !py-3">Entrar al sistema</button>
            </form>

            <p className="mt-8 text-xs text-[var(--muted)]">Uso interno · ICC Vino Nuevo Jireh</p>
          </div>
        </div>
      </div>
    </div>
  );
}