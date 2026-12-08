import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import fs from "fs";
import path from "path";
import { makeSessionToken, validateAdminLogin, verifySessionToken, getSessionCookieName, checkLoginRateLimit, resetLoginRateLimit, getRequestIp, logAudit } from "@/lib/auth";
import LoginCarousel from "./LoginCarousel";

export const dynamic = "force-dynamic";

async function loginAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const next = String(formData.get("next") || "/");
  const ip = getRequestIp();
  const limit = checkLoginRateLimit(`${ip}:${email}`);
  if (!limit.ok) {
    await logAudit("login_rate_limited", `email=${email}`, { email });
    redirect(`/login?error=rate&next=${encodeURIComponent(next)}`);
  }
  const result = await validateAdminLogin(email, password);
  if (!result.ok) {
    await logAudit("login_failed", `email=${email}`, { email });
    redirect(`/login?error=1&next=${encodeURIComponent(next)}`);
  }
  resetLoginRateLimit(`${ip}:${email}`);
  await logAudit("login_success", `email=${email}`, { userId: result.userId, email });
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
  const rateLimited = searchParams.error === "rate";
  const next = searchParams.next || "/";
  const imagesDir = path.join(process.cwd(), "public", "images");
  let slides: string[] = [];
  try {
    slides = fs.readdirSync(imagesDir)
      .filter((f) => /\.(jpg|jpeg|png|webp|avif)$/i.test(f))
      .sort((a, b) => a.localeCompare(b, "es", { numeric: true }))
      .map((f) => `/images/${encodeURIComponent(f)}`);
  } catch {}
  if (slides.length === 0) slides = ["/images/slide-01.jpg"];

  return (
    <div className="fixed inset-0 z-[200] overflow-y-auto overflow-x-hidden bg-[linear-gradient(160deg,#5f2f21_0%,#7a3e2c_45%,#a0624d_100%)] px-4 py-5 sm:px-8 sm:py-6">
      <div className="pointer-events-none fixed inset-0 bg-dots" />
      <div className="relative mx-auto flex min-h-full w-full max-w-6xl flex-col items-center justify-center py-2">
        <div className="mb-4 flex flex-col items-center text-center text-white sm:mb-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/ig-profile.jpg" alt="Logo ICC Vino Nuevo Jireh" className="h-20 w-20 rounded-3xl object-cover ring-4 ring-white/20 shadow-[0_12px_30px_rgba(0,0,0,0.25)] sm:h-28 sm:w-28" />
          <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.24em] text-white/75 sm:text-xs">Iglesia Cristiana Cuadrangular</p>
          <h1 className="mt-1 text-3xl font-extrabold leading-tight sm:text-5xl">
            Vino Nuevo <span className="text-[#f1dccb]">Jireh</span>
          </h1>
          <p className="mt-1 text-sm text-white/75">Sistema de horarios y recordatorios</p>
        </div>

        <div className="grid w-full overflow-hidden rounded-2xl border border-white/10 bg-white shadow-[0_20px_60px_rgba(0,0,0,0.22)] lg:grid-cols-[1.1fr_0.9fr]">
          {/* Carousel card side */}
          <div className="min-h-[190px] sm:min-h-[280px] lg:min-h-full">
            <LoginCarousel slides={slides} />
          </div>

          {/* Form side */}
          <div className="flex items-center p-5 sm:p-8 lg:p-9">
            <div className="w-full">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--brand)]">Acceso administrativo</p>
              <h2 className="mt-2 text-2xl font-extrabold text-[var(--ink)]">Iniciar sesión</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">Ingresa tus credenciales para continuar.</p>

              {rateLimited && (
                <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  Demasiados intentos. Espera unos minutos e inténtalo de nuevo.
                </div>
              )}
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
    </div>
  );
}
