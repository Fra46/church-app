import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { makeSessionToken, validateAdminLogin, verifySessionToken, getSessionCookieName } from "@/lib/auth";
import LoginCarousel from "./LoginCarousel";

export const dynamic = "force-dynamic";

async function loginAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const next = String(formData.get("next") || "/");
  const result = await validateAdminLogin(email, password);
  if (!result.ok) {
    redirect(`/login?error=1&next=${encodeURIComponent(next)}`);
  }
  cookies().set(getSessionCookieName(), makeSessionToken(result.userId), {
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
    <div className="fixed inset-0 overflow-auto bg-[linear-gradient(160deg,#5f2f21_0%,#7a3e2c_45%,#a0624d_100%)] p-4 sm:p-8 flex items-center justify-center">
      <div className="absolute inset-0 bg-dots pointer-events-none" />
      <div className="relative grid w-full max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-white shadow-[0_20px_60px_rgba(0,0,0,0.22)] lg:grid-cols-[1.1fr_0.9fr]">
        {/* Carousel card side */}
        <LoginCarousel />

        {/* Form side */}
        <div className="flex items-center p-8 sm:p-10">
          <div className="w-full">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Iglesia Cristiana Cuadrangular</p>

            <div className="mt-3 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-4xl font-extrabold leading-tight text-[var(--ink)] sm:text-5xl">
                  Vino Nuevo <span className="text-[var(--brand)]">Jireh</span>
                </h1>
                <p className="mt-3 text-sm text-[var(--muted)]">Acceso administrativo</p>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/ig-profile.jpg" alt="Logo ICC Vino Nuevo Jireh" className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-[var(--line)] shadow-sm" />
            </div>

            {hasError && (
              <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                Correo o contraseña incorrectos. Verifica tus datos.
              </div>
            )}

            <form action={loginAction} className="mt-8 space-y-5">
              <input type="hidden" name="next" value={next} />
              <label className="block">
                <span className="label">Correo electrónico</span>
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  className="input"
                  placeholder="correo@ejemplo.com"
                />
              </label>
              <label className="block">
                <span className="label">Contraseña</span>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={4}
                  autoComplete="current-password"
                  className="input"
                  placeholder="Ingresa tu contraseña"
                />
              </label>
              <button type="submit" className="btn-primary w-full !py-3">Entrar al sistema</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}