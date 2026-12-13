import type { Metadata } from "next";
import { Open_Sans } from "next/font/google";
import "./globals.css";
import { cookies } from "next/headers";
import { verifySessionToken, getSessionCookieName } from "@/lib/auth";
import GuidedTour from "@/components/GuidedTour";
import ThemeToggle from "@/components/ThemeToggle";

const body = Open_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "ICC Vino Nuevo Jireh | Sistema de Servicio",
  description: "Sistema de horarios y recordatorios por WhatsApp para servidores - Iglesia Cristiana Cuadrangular Vino Nuevo Jireh",
};

const navItems = [
  { href: "/", label: "Inicio", desc: "Resumen general" },
  { href: "/planner", label: "Planificador", desc: "Horario mensual" },
  { href: "/members", label: "Servidores", desc: "Equipo de servicio" },
  { href: "/newcomers", label: "Personas nuevas", desc: "Seguimiento y bienvenida" },
  { href: "/roles", label: "Roles", desc: "Puestos de servicio" },
  { href: "/reminders", label: "Recordatorios", desc: "Envíos WhatsApp" },
  { href: "/messages", label: "Mensajes", desc: "Mensajes por grupo" },
  { href: "/settings", label: "Configuración", desc: "Reglas y tipos" },
];

function NavIcon({ href }: Readonly<{ href: string }>) {
  const common = "h-[18px] w-[18px]";
  if (href === "/") return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>;
  if (href === "/planner") return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 9h18"/></svg>;
  if (href === "/members") return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
  if (href === "/newcomers") return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6"/><path d="M23 11h-6"/></svg>;
  if (href === "/roles") return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>;
  if (href === "/reminders") return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12.81 19.79 19.79 0 0 1 1.08 4.16 2 2 0 0 1 3.06 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L7.09 10a16 16 0 0 0 6.91 6.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 17.92Z"/></svg>;
  if (href === "/messages") return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>;
  return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1 1 0 0 0 .2 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1 1 0 0 0-1.8.2 1 1 0 0 0-.2.6V21a2 2 0 0 1-4 0v-.1a1 1 0 0 0-1.8-.2 1 1 0 0 0-1.8-.2l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1 1 0 0 0-.2-1.8 1 1 0 0 0-.6-.2H3a2 2 0 0 1 0-4h.1a1 1 0 0 0 .2-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1 1 0 0 0 1.8-.2 1 1 0 0 0 .2-.6V3a2 2 0 0 1 4 0v.1a1 1 0 0 0 1.8.2 1 1 0 0 0 1.8.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1 1 0 0 0 .2 1.8 1 1 0 0 0 .6.2H21a2 2 0 0 1 0 4h-.1a1 1 0 0 0-.6.2Z"/></svg>;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const token = cookies().get(getSessionCookieName())?.value;
  const authed = verifySessionToken(token);

  return (
    <html lang="es" className={body.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{__html:`(function(){try{var t=localStorage.getItem('icc_theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.setAttribute('data-theme',d?'dark':'light');}catch(e){}})();`}} />
        {authed ? (
          <div className="min-h-screen lg:grid lg:grid-cols-[280px_1fr] print:block">
            {/* Sidebar */}
            <aside className="hidden border-r border-[var(--line)] bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="border-b border-[var(--line)] px-5 py-5">
                <a href="/" className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/ig-profile.jpg" alt="Logo ICC Vino Nuevo Jireh" className="h-11 w-11 rounded-xl object-cover ring-1 ring-[var(--line)]" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--brand)]">ICC Vino Nuevo</p>
                    <p className="text-lg font-extrabold leading-tight text-[var(--ink)]">Jireh</p>
                  </div>
                </a>
                <p className="mt-3 text-[11px] leading-relaxed text-[var(--muted)]">Sistema de horarios y recordatorios de servicio.</p>
              </div>

              <nav className="px-3 py-4">
                <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">Módulos</p>
                <div className="flex flex-col gap-1">
                  {navItems.map((item) => (
                    <a key={item.href} href={item.href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]">
                      <span className="text-[var(--muted)]"><NavIcon href={item.href} /></span>
                      <span>{item.label}</span>
                    </a>
                  ))}
                </div>
              </nav>

              <div className="mt-auto border-t border-[var(--line)] px-4 py-4 space-y-2">
                <ThemeToggle className="w-full justify-center !py-2 !text-[13px]" />
                <GuidedTour autoOpen className="w-full justify-center !py-2 !text-[13px]" />
                <form action="/logout" method="post">
                  <button className="btn-ghost w-full justify-center !py-2 !text-[13px]" type="submit">Cerrar sesión</button>
                </form>
              </div>
            </aside>

            {/* Main */}
            <div className="min-w-0">
              {/* Mobile top bar */}
              <header className="sticky top-0 z-40 border-b border-[var(--line)] backdrop-blur lg:hidden" style={{ backgroundColor: "color-mix(in srgb, var(--surface) 92%, transparent)" }}>
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <a href="/" className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/ig-profile.jpg" alt="Logo" className="h-10 w-10 rounded-xl object-cover ring-1 ring-[var(--line)]" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--brand)]">ICC Vino Nuevo</p>
                      <p className="text-base font-extrabold leading-tight text-[var(--ink)]">Jireh</p>
                    </div>
                  </a>
                  <div className="flex items-center gap-1.5">
                    <GuidedTour className="!px-2.5 !py-2 !text-xs" label="Guía" />
                    <ThemeToggle className="!px-2.5 !py-2 !text-xs" compact />
                    <form action="/logout" method="post">
                      <button className="btn-ghost !px-2.5 !py-2 !text-xs" type="submit">Salir</button>
                    </form>
                  </div>
                </div>
                <nav className="flex gap-1 overflow-x-auto border-t border-[var(--line)] px-3 py-2">
                  {navItems.map((item) => (
                    <a key={item.href} href={item.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-[var(--muted)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]">
                      {item.label}
                    </a>
                  ))}
                </nav>
              </header>

              <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                <div className="mx-auto max-w-[1500px]">{children}</div>
              </main>
              <footer className="border-t border-[var(--line)] px-4 py-4 text-xs text-[var(--muted)] sm:px-6 lg:px-8">
                <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2">
                  <p>© {new Date().getFullYear()} Iglesia Cristiana Cuadrangular Vino Nuevo Jireh. Todos los derechos reservados.</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <a href="/privacy" className="font-medium text-[var(--brand)] hover:underline">Política de privacidad</a>
                    <a href="/terms" className="font-medium text-[var(--brand)] hover:underline">Condiciones del servicio</a>
                    <a href="/data-deletion" className="font-medium text-[var(--brand)] hover:underline">Eliminación de datos</a>
                  </div>
                </div>
              </footer>
            </div>
          </div>
        ) : (
          <div className="min-h-screen bg-[var(--bg)]">
            <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6">{children}</main>
            <footer className="border-t border-[var(--line)] px-4 py-4 text-xs text-[var(--muted)] sm:px-6">
              <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2">
                <p>© {new Date().getFullYear()} ICC Vino Nuevo Jireh. Todos los derechos reservados.</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <a href="/privacy" className="font-medium text-[var(--brand)] hover:underline">Política de privacidad</a>
                  <a href="/terms" className="font-medium text-[var(--brand)] hover:underline">Condiciones del servicio</a>
                  <a href="/data-deletion" className="font-medium text-[var(--brand)] hover:underline">Eliminación de datos</a>
                </div>
              </div>
            </footer>
          </div>
        )}
      </body>
    </html>
  );
}
